# Calibration data

`stratto-roasts.json` holds 55 roasts on a Carmomaq Stratto drum roaster, extracted from:

> J. V. Almeida Teodoro, G. Ximenes Verdan Pontes, L. Moretz-Sohn David Vieira and H. Lopes Galvao,
> "Open Dataset of Coffee Roasting Profiles and Physical Variables", Zenodo, 2026.
> doi:[10.5281/zenodo.21383047](https://doi.org/10.5281/zenodo.21383047). Licence: CC BY 4.0.

Changes from the source: Stratto roasts only, one copy of each, temperatures converted to °F, time measured from charge, control events converted to percentages, and batch weights taken from the sample sheet (the logs all say 1000 g).

Regenerate with `python3 -I scripts/calibration/extract_roasts.py`. The raw archive downloads to `raw/`, which git ignores.

Limits: Brazilian coffees on one commercial roaster, with very similar settings in every roast. Air never goes above 73% and is never turned down during a roast, and burner power rarely changes.
