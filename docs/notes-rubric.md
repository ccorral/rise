# Coach's notes: rubric

Coach's notes (`lib/drills/notes.ts`) are written ahead of time, one per situation a Try can end
in, and filled in with the attempt's own numbers. Each note is graded pass/fail on these six
criteria before it ships. A note ships only if it passes all six.

| # | Criterion | Passes when | How it's checked |
|---|---|---|---|
| 1 | **Accurate** | Every claim is true for every attempt that can get this note. Numbers come from blanks, not typed in. | Code where possible (`npm run drills:check`), otherwise a reviewer |
| 2 | **Adds something** | It teaches something the verdict above it doesn't: a new signal (temperature gained, rate of rise), a reason, or a flavor. | Reviewer |
| 3 | **Actionable** | "Next try" gives one thing to do, using what the screen shows: the clock, the curve, the buttons. | Reviewer |
| 4 | **Matches the lesson** | Same windows, level names and wording as the drill's lesson. | Code for the numbers, reviewer for the wording |
| 5 | **Plain and kind** | Short (260 characters or less, checked in code), everyday words, reads on from "Next try:", encouraging, never scolding. | Code and reviewer |
| 6 | **Stays in the simulation** | About this simulated roast. No instructions for a real roaster. | Reviewer |

## Automatic checks (`npm run drills:check`)

- **Coverage:** every drop at every second, for small, usual and large batches and each level, gets a note.
- **No leftovers:** every blank is filled, and every note can be reached.
- **Claims:** each factual claim a note makes is tested against the simulator or the roast logs
  (for example, "another 30 seconds would have carried it into City+").

## Reviewing a new note

1. Run the drill and land in the situation, or read the note with a sample attempt's numbers.
2. Grade it on the six criteria. Fix or rewrite any that fail.
3. If the note makes a new factual claim, add a check for it.
4. After launch, read the 👍/👎 ratings (`note_rated` in PostHog) by note, and look again at any
   note that's rated down more often than the others.
