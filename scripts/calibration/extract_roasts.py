"""Extract Carmomaq Stratto roasts from the open roast-log dataset into compact JSON.

Source: J. V. Almeida Teodoro, G. Ximenes Verdan Pontes, L. Moretz-Sohn David Vieira,
H. Lopes Galvao, "Open Dataset of Coffee Roasting Profiles and Physical Variables",
Zenodo, 2026. doi:10.5281/zenodo.21383047. Licence: CC BY 4.0.

Run from the project root:  python3 -I scripts/calibration/extract_roasts.py
The raw archive is downloaded to data/calibration/raw/ (git-ignored) if missing.
"""

import ast
import csv
import io
import json
import pathlib
import re
import subprocess
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/calibration/raw/dataset.zip"
OUT = ROOT / "data/calibration/stratto-roasts.json"
URL = "https://zenodo.org/api/records/21383047/files/DADOS-TORRACAF%C3%89_COMPLETO.zip/content"

# Artisan event types (Portuguese labels) -> our control names.
CONTROL_NAMES = {"Ar": "air", "Potencia": "power", "Potência": "power", "Tambor": "drum"}
# Artisan timeindex slots.
CHARGE, DRY_END, FC_START, DROP = 0, 1, 2, 6


def to_f(celsius):
    return round(celsius * 9 / 5 + 32, 1)


def event_percent(value):
    # Artisan stores an event value v as (percent / 10) + 1.
    return round((value - 1) * 10)


def load_batch_weights(archive):
    # The .alog files all say 1000 g (a default); the sample sheet has the real weights.
    weights = {}
    with zipfile.ZipFile(archive) as z:
        for name in z.namelist():
            if name.endswith("Dados_Torra_Nova_Friburgo - Página1.csv"):
                for row in csv.DictReader(io.StringIO(z.read(name).decode("utf-8", "replace"))):
                    code, grams = row["CDANF"].strip(), row["Peso (g)"].strip().replace(",", ".")
                    if code.isdigit() and grams:
                        weights[int(code)] = float(grams)
    return weights


def load_unique_logs(archive):
    seen = {}
    with zipfile.ZipFile(archive) as z:
        for name in sorted(z.namelist()):
            if not name.lower().endswith(".alog") or "__MACOSX" in name:
                continue
            log = ast.literal_eval(z.read(name).decode("utf-8", "replace"))
            key = (tuple(log.get("timex") or []), tuple(log.get("temp2") or []))
            seen.setdefault(key, (name, log))  # the archive holds raw and filtered copies
    return list(seen.values())


def extract(name, log, weights):
    ti = log["timeindex"]
    if log.get("roastertype") != "Carmomaq Stratto" or ti[CHARGE] < 0 or ti[FC_START] <= 0 or ti[DROP] <= 0:
        return None
    grams = weights.get(int(re.search(r"CDANF\s*(\d+)", name).group(1)))
    if grams is None:
        return None
    t = log["timex"]
    t0 = t[ti[CHARGE]]
    since = lambda i: round(t[i] - t0, 1)

    samples = [[since(i), to_f(log["temp2"][i]), to_f(log["temp1"][i])] for i in range(ti[CHARGE], ti[DROP] + 1)]

    state = {}
    changes = []
    for idx, kind, value in zip(log["specialevents"], log["specialeventstype"], log["specialeventsvalue"]):
        label = log["etypes"][kind] if kind < len(log["etypes"]) else None
        control = CONTROL_NAMES.get(label)
        # Values over 100% are Artisan "Q" codes, not settings.
        if control is None or idx > ti[DROP] or event_percent(value) > 100:
            continue
        at = max(0.0, since(idx))  # settings made before charge apply from charge
        if changes and changes[-1]["t"] == at:
            changes[-1][control] = event_percent(value)
        else:
            changes.append({"t": at, control: event_percent(value)})

    controls = []
    for change in changes:
        state.update({k: v for k, v in change.items() if k != "t"})
        controls.append([change["t"], state.get("air"), state.get("power"), state.get("drum")])
    if not controls or None in controls[0][1:]:
        return None  # need all three controls known from charge

    return {
        "id": pathlib.Path(name).stem,
        "batchGrams": grams,
        "events": {
            "dryEnd": since(ti[DRY_END]) if ti[DRY_END] > 0 else None,
            "firstCrack": since(ti[FC_START]),
            "drop": since(ti[DROP]),
        },
        # [seconds since charge, bean temp °F, environment temp °F]
        "samples": samples,
        # [seconds since charge, air %, power %, drum %], state after each change
        "controls": controls,
    }


def main():
    if not RAW.exists():
        RAW.parent.mkdir(parents=True, exist_ok=True)
        # curl uses the system certificate store, which some Python installs lack.
        subprocess.run(["curl", "-fsSL", "-o", str(RAW), URL], check=True)
    weights = load_batch_weights(RAW)
    roasts = [r for r in (extract(n, log, weights) for n, log in load_unique_logs(RAW)) if r]
    roasts.sort(key=lambda r: r["id"])
    OUT.write_text(json.dumps({
        "source": "Almeida Teodoro et al., Open Dataset of Coffee Roasting Profiles and Physical Variables, Zenodo 2026, doi:10.5281/zenodo.21383047, CC BY 4.0. Extracted and converted to °F; see scripts/calibration/extract_roasts.py.",
        "roasts": roasts,
    }, separators=(",", ":")))
    print(f"wrote {len(roasts)} roasts to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
