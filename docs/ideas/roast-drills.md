# Rise: Roast Drills

## Problem Statement

How might we let newcomers practice the decisive moments of a coffee roast, and see what a different choice would have done, without needing beans or a roaster?

**Who it's for:** people curious about roasting who don't own a roaster yet. Experienced home roasters are the second audience: newcomers win design conflicts, but the physics must hold up to a veteran.

**Success, in order:** people come back, then practice improves real roasts, then an audience or revenue follows.

## Recommended Direction

Each drill is one short loop:

1. **Watch (about 30 seconds, 4-5 swipes).** Each swipe moves a simulated roast forward: all is well, the curve starts to sag, why, the fix, the recovery.
2. **Try (about 90 seconds).** The same kind of problem, starting mid-roast, with the user at the controls.
3. **Rewind.** Return to the moment of the decision, choose differently, and compare both curves overlaid.

The demonstration is a scripted roast on the same engine and screen as the drill, so users learn the interface along with the concept. Each attempt varies the bean, timing and severity, and eventually which problem appears, because recognizing a problem unprompted is the real skill.

Usability is the product. Prof. Steven Abbott's free simulator already lets people explore crashes and flicks; Rise wins by being guided, focused and intuitive. Drills are phone-first, reversing the desktop-first decision in the original requirements, and show only what the lesson needs.

## Key Assumptions to Validate

- [x] **The engine can be made believable.** Done 2026-12-22: on unseen roasts, first crack is within ±1 minute for 82%, against 56% for a typical-time guess. See Evidence.
- [ ] **The lesson is true.** Partly: more air slows the roast, but modestly. A large air jump causes a dip, not a stall, and recovery is untested. See Evidence.
- [ ] **It's intuitive.** 4 of 5 newcomers finish the loop with no help.
- [ ] **Watching helps.** Newcomers can explain the fix in their own words before trying it.
- [ ] **Rewinding teaches.** They can explain what changed between two attempts, and why.
- [ ] **Variation brings people back.** Testers retry unasked, and return another day without a reminder.

## MVP Scope

**In**

1. Calibrate the engine, including the temperature dip after charging, which it lacks today.
2. Let the engine start mid-roast, save and restore its state, and play scripted control changes.
3. Build one complete Watch → Try → Rewind loop, provisionally The Stall, with varied attempts.

Alongside calibration, prototype the swipe interaction with a hand-drawn curve to test the feel without waiting for the physics.

**Out:** everything under Not Doing.

## Not Doing (and Why)

- **The other three scenarios** — prove one loop first.
- **Video or a separate lesson library** — the engine is the teacher.
- **Every control and reading on screen** — a drill shows only what its lesson needs.
- **Machine-specific models** — the dataset doesn't cover the target home roasters.
- **A 0-100 score in drills** — the curve comparison is the feedback. The current score also counts development time twice and never awards its bonus.
- **Accounts, daily challenge, payments** — only worthwhile once people retry.
- **Artisan log import** — a likely next step for veterans, not newcomers.

## Open Questions

- Which 5 newcomers can we watch use it?
- What would make us stop? Proposed: calibration misses its bar, or most testers don't retry.
- If the data doesn't support The Stall's lesson, which drill goes first?

## Later: Full Roasts

Drills are the practice and a full roast is the match. Each drill teaches one phase's skill, and a full roast asks for all of them at once, with problems appearing unannounced. Phases to cover: charge and turning point, drying, browning, first crack, development, drop.

A full roast needs believable physics across every phase, so it comes after calibration. A drill can use a hand-drawn model.

## Evidence So Far

**Prototype** (`/prototype/swipe`, hand-drawn model, first try by the builder, 2026-12-22)

- Swiping through the lesson felt good.
- "Your turn" felt like an invitation, not an interruption.
- After the result, the builder wanted to try again.
- The "Air down" dot on the result chart was mistaken for the hint. Make the result marks clearly different from guidance.


**Current engine** (headless runs, 2026-12-21, 350°F preheat)

- At 40% airflow and 70% drum, first crack was never reached at 50-90% heat. The app's defaults (70% heat, 40% airflow, 75% drum) were not run exactly, but 65% and 75% heat both levelled off below 350°F.
- In the runs that did crack, it came at about 2-3.5 minutes. The bean profiles expect 10.5-12.2.

**Calibration data:** [Open Dataset of Coffee Roasting Profiles and Physical Variables](https://doi.org/10.5281/zenodo.21383047), Almeida Teodoro et al., Zenodo, 2026. CC BY 4.0, so credit is required.

- 141 unique roasts; 111 have charge and first crack marked, and at least 57 of those also log air and heat changes.
- Median first crack: 8.5 minutes at 388°F (10th-90th percentile: 6.7-10.1 minutes).
- Limits: Carmomaq and Caparaó roasters, and the origins seen in the metadata are Brazilian. Suitable for teaching principles, not for claims about a specific home machine.

**Calibration** (2026-12-22, `npm run calibrate:check`)

- The engine now uses a small physical model fitted to 45 of the 55 usable roasts and tested on the other 10-11. Batch size was the missing input: weights ranged from 275 g to 1,033 g, while the logs all said 1000 g.
- First crack, 5-fold cross-validation: within ±60 s for 45 of 55 roasts (82%), with median errors of 19-32 s per fold. Always guessing the typical time manages 31 of 55 (56%).
- At the new default settings (heat 75%, air 30%, drum 85%, preheat 390°F), the six beans reach dry end at 4:06-4:43 and first crack at 7:46-9:34. The logs' medians are 4:15 and 8:42. The bean profiles still say 10.5-12.2 min, which no data supports.
- Drum speed doesn't affect heating in the model, because the logs barely vary it.

**The Stall lesson** (`python3 -I scripts/calibration/analyze_controls.py`)

- Raising air does slow the roast: 33 of 43 times, by a median of 0.8°F/min of rate of rise per +10% air, compared with the same moment in other roasts. A naive comparison overstated this by 15 times, because operators raise air when the roast is slowing anyway.
- In the calibrated model, jumping air from 30% to 85% causes a dip (about 15 → 9°F/min) that partly recovers on its own, not the collapse to about 1°F/min that the prototype shows. First crack comes 27 s later.
- The logs never go above 73% air and never turn air down, so a big air jump and its recovery are outside the data.
- So "too much air causes a stall" overstates what the data supports. Decide the first drill with this in mind.

**Prior art:** [Prof. Abbott's virtual roaster](https://www.baristahustle.com/?p=422004)
