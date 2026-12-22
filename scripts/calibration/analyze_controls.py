"""How does the rate of rise respond to air and power changes in the Stratto logs?

Compares the change in rate of rise (°F/min) from the 30 s before a control change
to 45-90 s after it, against windows with no change at all (the roast's natural
slowdown). Only changes between the turning point + 60 s and first crack count.

Run from the project root:  python3 -I scripts/calibration/analyze_controls.py
"""

import json
import pathlib
import statistics as st

ROOT = pathlib.Path(__file__).resolve().parents[2]
roasts = json.loads((ROOT / "data/calibration/stratto-roasts.json").read_text())["roasts"]

BEFORE, AFTER = (-30, 0), (45, 90)
QUIET = (-30, 90)  # no other change of the other control within this window


def ror_series(samples, window=30):
    out = []
    for i, (t, bt, _) in enumerate(samples):
        j = i
        while j > 0 and t - samples[j - 1][0] <= window:
            j -= 1
        if t - samples[j][0] >= window * 0.8:
            out.append((t, (bt - samples[j][1]) / (t - samples[j][0]) * 60))
    return out


def mean_between(series, t0, t1):
    vals = [r for t, r in series if t0 <= t <= t1]
    return st.mean(vals) if vals else None


def delta_at(series, t):
    a = mean_between(series, t + BEFORE[0], t + BEFORE[1])
    b = mean_between(series, t + AFTER[0], t + AFTER[1])
    return None if a is None or b is None else b - a


def summary(label, xs):
    if len(xs) < 3:
        return f"{label:28} n={len(xs):3}  too few"
    se = st.stdev(xs) / len(xs) ** 0.5
    return f"{label:28} n={len(xs):3}  mean ΔRoR {st.mean(xs):+5.1f} °F/min  (±{1.96 * se:.1f})"


# Raw means are shown for counts only: they mix in the roast's natural slowdown, which is
# steepest exactly where operators tend to raise the air. Use the matched comparison below.
groups = {k: [] for k in ["air up", "air down", "power up", "power down", "no change"]}
events = []  # (control, step in 10% units, seconds since charge, ΔRoR)
quiet = []   # (seconds since charge, ΔRoR) with no change nearby

for r in roasts:
    series = ror_series(r["samples"])
    bts = r["samples"]
    tp = min(bts[: len(bts) // 2], key=lambda s: s[1])[0]
    start, end = tp + 60, r["events"]["firstCrack"] - AFTER[1]
    changes = r["controls"]
    for prev, cur in zip(changes, changes[1:]):
        t = cur[0]
        if not (start <= t <= end):
            continue
        d_air, d_power = cur[1] - prev[1], cur[2] - prev[2]
        others = [c for c in changes if c is not cur and QUIET[0] <= c[0] - t <= QUIET[1]]
        if others:
            continue
        d = delta_at(series, t)
        if d is None:
            continue
        if d_air and not d_power:
            groups["air up" if d_air > 0 else "air down"].append(d)
            events.append(("air", d_air / 10, t, d))
        if d_power and not d_air:
            groups["power up" if d_power > 0 else "power down"].append(d)
            events.append(("power", d_power / 10, t, d))
    times = [c[0] for c in changes]
    t = start
    while t <= end:
        if all(not (QUIET[0] <= c - t <= QUIET[1]) for c in times):
            d = delta_at(series, t)
            if d is not None:
                groups["no change"].append(d)
                quiet.append((t, d))
        t += 30

for k, v in groups.items():
    print(summary(k, v))

# Operators change controls at similar moments in every roast, where the rate of rise
# may already be falling faster. Compare each change with quiet windows at the same time.
print("\ncompared with quiet windows at the same time (±20 s) in the other roasts:")
for control in ("air", "power"):
    excess = []
    for c, step, t, d in events:
        if c != control:
            continue
        near = [q for qt, q in quiet if abs(qt - t) <= 20]
        if len(near) >= 5:
            excess.append((d - st.median(near)) / step)
    if len(excess) >= 3:
        q1, med, q3 = st.quantiles(excess, n=4)
        worse = sum(e < 0 for e in excess)
        print(f"  each +10% {control:5}: median {med:+.2f} °F/min (middle half {q1:+.1f} to {q3:+.1f}), "
              f"slower than matched in {worse}/{len(excess)}")
when = [t for c, _, t, _ in events if c == "air"]
if when:
    print(f"\nair increases happen at {st.median(when) / 60:.1f} min (middle half "
          f"{st.quantiles(when, n=4)[0] / 60:.1f}-{st.quantiles(when, n=4)[2] / 60:.1f} min)")
