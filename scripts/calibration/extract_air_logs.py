"""Copy the two logged roasts the Airflow drill shows into a small file the app can load.

From data/calibration/stratto-roasts.json (see its README for the source and licence). Times in
minutes from charge, temperatures in °F, air and burner in %. The drills check compares this file
with the source, so rerun it if the source changes.

Run from the project root:  python3 -I scripts/calibration/extract_air_logs.py
"""

import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / "data/calibration/stratto-roasts.json"
OUT = ROOT / "lib/drills/air-logs.json"

# The lesson roast: steady burner, air up at drying end and at first crack, 50% at the drop.
# The quiz roast: a different batch that also went to 60% near the end.
PICK = {"lesson": "CDANF 36 13-02-26", "quiz": "CDANF 12 - 12-02-25"}


def steps(controls, column):
    out = []
    for c in controls:
        value = c[column]
        if not out or out[-1][1] != value:
            out.append([round(c[0] / 60, 3), value])
    return out


def main():
    roasts = {r["id"]: r for r in json.loads(SOURCE.read_text())["roasts"]}
    out = {}
    for key, rid in PICK.items():
        r = roasts[rid]
        e = r["events"]
        drop = e["drop"]
        out[key] = {
            "id": rid,
            "batch": int(r["batchGrams"] + 0.5),  # round half up, as JavaScript does
            "events": {k: round(e[k] / 60, 3) for k in ("dryEnd", "firstCrack", "drop")},
            "probe": [[round(t / 60, 3), round(bt, 1)] for t, bt, _ in r["samples"] if t <= drop],
            "air": steps(r["controls"], 1),
            "power": steps(r["controls"], 2),
        }
    OUT.write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
