// Coach's notes: short, written-ahead notes shown after a Try, picked by what happened in it.
// Written with AI from simulated runs of each situation, then reviewed. Blanks in braces are
// filled from the attempt: {dev} time after first crack, {rise} °F gained since first crack,
// {ror} rate of rise at the drop in °F a minute. The rubric they're graded against is in
// docs/notes-rubric.md; `npm run drills:check` checks every attempt gets a note.

import { clock } from '@/components/drills/chart';
import { DEVELOPMENT_TARGET, ROAST_LEVELS } from './catalog';

export type Note = { text: string; next: string };
export type Attempt = { development: number; rise: number; ror: number; level?: string };

// Longest development in the calibration logs (3:24): notes past it say no logged roast went this far.
export const LOGGED_MAX_DEVELOPMENT = 3.4;

export const NOTES: Record<string, Note> = {
  'when-to-drop/way-early': {
    text: 'The beans were only {rise}°F past first crack, so first crack had barely begun. They’d still be underdone in the middle.',
    next: 'let first crack get going, and wait for at least 1:30 on the clock.',
  },
  'when-to-drop/early': {
    text: 'Close. The roast was still climbing {ror}°F a minute when you dropped, so it had a little more sweetness to gain.',
    next: 'hold on until the clock passes 1:30 since first crack.',
  },
  'when-to-drop/on': {
    text: 'The beans gained {rise}°F after first crack, and the rise had eased to {ror}°F a minute. A roast slowing down on its own is a good sign it’s ready.',
    next: 'press New batch. Bigger batches hold more heat, so they’re still rising faster at the same point.',
  },
  'when-to-drop/late': {
    text: 'By {dev}, the roast was only rising {ror}°F a minute. The extra time added little heat, but it was enough to dull the bright flavors.',
    next: 'get ready at 2:00 so you can drop before 2:30, not react after it.',
  },
  'when-to-drop/way-late': {
    text: 'This roast ran {dev} past first crack, longer than any roast in our logs. Real beans this far along taste roasty and bitter.',
    next: 'watch the clock once first crack starts, and be ready by 2:00.',
  },

  'roast-levels/City/lighter': {
    text: 'That’s lighter than City, after only {rise}°F past first crack. Some roasters like it, but City waits until first crack winds down.',
    next: 'City starts as first crack winds down, about 1:30 after it begins.',
  },
  'roast-levels/City/City': {
    text: 'The beans gained {rise}°F after first crack: enough to lose the grassy edge, while the origin flavors stay up front.',
    next: 'now aim for City+ and see how little extra time it takes.',
  },
  'roast-levels/City/City+': {
    text: 'You went a little past City, into City+. The two are only 30 seconds apart, so the end of a roast rewards being ready early.',
    next: 'have your finger on Drop by 1:45 after first crack.',
  },
  'roast-levels/City/past': {
    text: 'The beans gained {rise}°F after first crack, which takes them past City+, the darkest level this drill simulates. City stops a few degrees sooner.',
    next: 'City is 1:30 to 2:00 after first crack. Be ready from 1:30.',
  },
  'roast-levels/City+/lighter': {
    text: 'That’s lighter than City, two steps short of City+. The roast was still rising {ror}°F a minute.',
    next: 'City+ comes after City: wait for 2:00 on the clock.',
  },
  'roast-levels/City+/City': {
    text: 'You stopped at City, one step short. The roast was still rising {ror}°F a minute, so another 30 seconds would have carried it into City+.',
    next: 'wait for 2:00 on the clock, then drop.',
  },
  'roast-levels/City+/City+': {
    text: 'The beans gained {rise}°F after first crack: a bit more body and caramel than City, with the brightness still there.',
    next: 'aim for City, and notice how close the two drops are.',
  },
  'roast-levels/City+/past': {
    text: 'At {dev} after first crack, that’s past City+. Darker levels like Full City come next in real roasts, but this drill doesn’t simulate them.',
    next: 'be ready from 2:00, and drop before 2:30.',
  },
};

// Which situation an attempt falls into, as a key of NOTES.
export function situation(drillId: string, a: Attempt): string {
  const d = a.development;
  if (a.level) {
    const city = ROAST_LEVELS[0].development, plus = ROAST_LEVELS[1].development;
    const reached = d < city.from ? 'lighter' : d < city.to ? 'City' : d <= plus.to ? 'City+' : 'past';
    return `${drillId}/${a.level}/${reached}`;
  }
  const { from, to } = DEVELOPMENT_TARGET;
  const bucket = d < 0.75 ? 'way-early' : d < from ? 'early' : d <= to ? 'on' : d < LOGGED_MAX_DEVELOPMENT ? 'late' : 'way-late';
  return `${drillId}/${bucket}`;
}

export const fill = (s: string, a: Attempt) => s
  .replaceAll('{dev}', clock(a.development))
  .replaceAll('{rise}', String(Math.round(a.rise)))
  .replaceAll('{ror}', a.ror.toFixed(1));

export function noteFor(drillId: string, a: Attempt): (Note & { id: string }) | null {
  const id = situation(drillId, a);
  const note = NOTES[id];
  return note ? { id, text: fill(note.text, a), next: fill(note.next, a) } : null;
}
