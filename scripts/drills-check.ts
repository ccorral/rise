// Checks that every drill still tells the truth about the calibrated model: the lesson's
// words match its simulated roasts, and every Try can be won without being trivial.
// Run: npm run drills:check (also part of calibrate:check, so a refit can't silently break a lesson).

import { DRILLS, drillById, drillsByConcept, levelFor, runsFor, CRACK_TARGET, DEVELOPMENT_TARGET, ROAST_LEVELS, lockedDrumFor, lowestRorAfterCrack, type CrackWindowTry, type QuizTry, type StallTry } from '../lib/drills/catalog';
import { DRY_END_TEMP, advance, charge, isCrack, landmarks, preheatFor, rateOfRise, simulate, type RoastPoint } from '../lib/drills/sim';
import { LOGGED_MAX_DEVELOPMENT, NOTES, noteFor, situation, type Attempt } from '../lib/drills/notes';
import { readFileSync } from 'node:fs';
import { AIR_LOGS, stepAt } from '../lib/drills/airLogs';
import { MULTIPLES, STARTS, question } from '../lib/drills/probe';
import { LAST_POP_SECOND, PEAK_SECOND, popRate, popTimes } from '../lib/drills/crack';

let failures = 0;
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
  if (!ok) failures++;
};
const clock = (m: number | null) => (m === null ? 'never' : `${Math.floor(m)}:${String(Math.round((m % 1) * 60)).padStart(2, '0')}`);
const inWindow = (m: number | null, w = CRACK_TARGET) => m !== null && m >= w.from && m <= w.to;

function crackLesson(id: string, expect: ('on' | 'late' | 'early')[], compareExpect: (null | 'on' | 'late' | 'early')[]) {
  const drill = drillById(id)!;
  const { main, compare } = runsFor(drill);
  const state = (m: number | null) => (m === null || m > CRACK_TARGET.to ? 'late' : m < CRACK_TARGET.from ? 'early' : 'on');
  expect.forEach((e, i) => check(state(main[i].crack) === e, `${id} step ${i + 1} cracks ${e} (${clock(main[i].crack)}): "${drill.beats[i].title}"`));
  compareExpect.forEach((e, i) => {
    if (e === null) return;
    check(state(compare[i]?.crack ?? null) === e, `${id} step ${i + 1} faint line cracks ${e} (${clock(compare[i]?.crack ?? null)})`);
  });
}

crackLesson('running-late', ['on', 'late', 'late', 'on', 'on'], [null, 'on', 'on', 'late', 'late']);
crackLesson('racing-ahead', ['on', 'early', 'early', 'on'], [null, 'on', 'on', 'early']);

{
  const { main } = runsFor(drillById('running-late')!);
  check(main[2].turning.temp < runsFor(drillById('running-late')!).compare[2]!.turning.temp, 'running-late: the bigger batch dips lower');
  const ahead = runsFor(drillById('racing-ahead')!);
  check(ahead.main[2].turning.temp > ahead.compare[2]!.turning.temp, 'racing-ahead: the smaller batch dips less');
  const early = ((ahead.compare[1]!.crack ?? 0) - (ahead.main[1].crack ?? 0)) * 60;
  check(early >= 90 && early < 120, `racing-ahead: "almost two minutes early" (${Math.round(early)} s before the 500 g roast)`);
}

{
  const drop = drillById('when-to-drop')!;
  const { main } = runsFor(drop);
  const dev = main.map((r) => r.points[r.points.length - 1].minute - (r.crack ?? 0));
  check(dev[1] < DEVELOPMENT_TARGET.from, `when-to-drop step 2 is too short (${clock(dev[1])})`);
  check(dev[2] > DEVELOPMENT_TARGET.to, `when-to-drop step 3 is too long (${clock(dev[2])})`);
  check(inWindow(dev[3], DEVELOPMENT_TARGET), `when-to-drop step 4 is on target (${clock(dev[3])})`);
  check(main.every((r) => inWindow(r.crack)), 'when-to-drop: the lesson roast cracks on target');

  // "Or about a fifth of the roast ... most roasts spent 18 to 24%": the logs' middle half, and the
  // lesson roast shown with it lands inside.
  const logs = JSON.parse(readFileSync('data/calibration/stratto-roasts.json', 'utf8')).roasts as { events: { firstCrack: number; drop: number } }[];
  const shares = logs.map((r) => ((r.events.drop - r.events.firstCrack) / r.events.drop) * 100).sort((a, b) => a - b);
  const q = (p: number) => shares[Math.round(p * (shares.length - 1))];
  check(Math.abs(q(0.25) - 18) < 1 && Math.abs(q(0.75) - 24) < 1, `when-to-drop: the logs' middle half is 18 to 24% (${q(0.25).toFixed(1)} to ${q(0.75).toFixed(1)}%)`);
  const fifth = main[4];
  const fifthShare = (dev[4] / fifth.points[fifth.points.length - 1].minute) * 100;
  check(fifthShare >= 18 && fifthShare <= 24, `when-to-drop: the "fifth of the roast" step is 18 to 24% (${fifthShare.toFixed(1)}%)`);
  // The Try's window, at an on-target crack, falls in the same range.
  const atNine = [DEVELOPMENT_TARGET.from, DEVELOPMENT_TARGET.to].map((d) => (d / (9 + d)) * 100);
  check(atNine[0] >= 12 && atNine[1] <= 26, `when-to-drop: the Try's window is ${atNine[0].toFixed(0)} to ${atNine[1].toFixed(0)}% of a 9:00 roast`);
}

// Every crack-window Try: the default settings miss, a drum setting inside the slider hits.
// With a rate-of-rise goal, "hits" also means arriving at first crack fast enough.
for (const drill of DRILLS) {
  if (drill.try.kind !== 'crack-window') continue;
  const t: CrackWindowTry = drill.try;
  const heat = t.referenceHeat ?? 0.75;
  const passes = (run: ReturnType<typeof simulate>) =>
    inWindow(run.crack, t.target) && (t.rorTarget === undefined || (run.crack !== null && rateOfRise(run.points, run.crack) >= t.rorTarget));
  const describe = (run: ReturnType<typeof simulate>) =>
    `${clock(run.crack)}${t.rorTarget !== undefined && run.crack !== null ? `, ${rateOfRise(run.points, run.crack).toFixed(1)}°F/min` : ''}`;
  for (const batch of [t.batch.min, t.batch.first, t.batch.max]) {
    if (t.lockedDrum) {
      // Heat only: leaving it at 75% is late, full heat from the start is early, 90% from the start lands.
      const drum = lockedDrumFor(batch, t.lockedDrum);
      const at = (heat: number) => simulate({ batch, preheat: drum, heat: () => heat });
      const asIs = at(0.75), full = at(1), ninety = at(0.9);
      check(asIs.crack !== null && asIs.crack > t.target.to, `${drill.id} ${batch} g: left at 75% it's late (${describe(asIs)}, drum locked at ${drum}°F)`);
      check(full.crack !== null && full.crack < t.target.from, `${drill.id} ${batch} g: full heat from the start is early (${describe(full)})`);
      check(passes(ninety), `${drill.id} ${batch} g: 90% from the start lands (${describe(ninety)})`);
      continue;
    }
    const asIs = simulate({ batch, preheat: 390, heat: () => 0.75 });
    check(!passes(asIs), `${drill.id} ${batch} g: default settings miss the target (${describe(asIs)})`);
    const drum = preheatFor(batch, heat, (t.target.from + t.target.to) / 2);
    check(drum >= 350 && drum <= 450, `${drill.id} ${batch} g: the drum slider can reach on-pace (${Math.round(drum)}°F at ${Math.round(heat * 100)}% heat)`);
    const fixed = simulate({ batch, preheat: Math.round(drum / 5) * 5, heat: () => heat });
    check(passes(fixed), `${drill.id} ${batch} g: nearest slider step hits the target (${describe(fixed)})`);
  }
}

{
  // The rate of rise lesson quotes the logs (55 roasts, rate over 30 s): a peak of about 45°F/min
  // around 1:35, then about 20 when drying ends, 10 at first crack and 5 at the drop.
  const drill = drillById('rate-of-rise')!;
  const { main, compare } = runsFor(drill);
  const run = main[0], m = landmarks(run);
  const r = (minute: number) => rateOfRise(run.points, minute);
  // At the turning point the reading stops falling: over a short window centred on it, the rate is
  // about zero. (A trailing 30 s window still reads the fall after charge there, so it isn't used.)
  const instant = rateOfRise(run.points, m.turning.minute + 2.5 / 60, 5 / 60);
  check(Math.abs(instant) < 3, `rate-of-rise: "starts from zero at the turning point" (${instant.toFixed(1)} over 5 s)`);
  check(r(m.rorPeak.minute) >= 40 && r(m.rorPeak.minute) <= 52, `rate-of-rise: peaks "about 45" (${r(m.rorPeak.minute).toFixed(1)} at ${clock(m.rorPeak.minute)})`);
  check(m.rorPeak.minute >= 1.3 && m.rorPeak.minute <= 2.1, `rate-of-rise: peaks "soon after" the turning point (${clock(m.rorPeak.minute)})`);
  check(r(m.dryEnd.minute) >= 15 && r(m.dryEnd.minute) <= 20, `rate-of-rise: "about 15 to 20 when drying ends" (${r(m.dryEnd.minute).toFixed(1)})`);
  check(r(m.crack.minute) >= 8 && r(m.crack.minute) <= 13.4, `rate-of-rise: "about 10 at first crack" (${r(m.crack.minute).toFixed(1)})`);
  check(r(m.drop.minute) >= 2.4 && r(m.drop.minute) <= 9.4, `rate-of-rise: "about 5 at the drop" (${r(m.drop.minute).toFixed(1)})`);
  let falls = true;
  for (let t = m.rorPeak.minute + 0.5; t < m.drop.minute; t += 1 / 12) if (r(t) > r(t - 0.5) + 0.2) falls = false;
  check(falls, 'rate-of-rise: the lesson roast falls steadily after its peak');
  // "Both crack near 9:00": the hot-drum roast limps in, the cooler-drum roast keeps its momentum.
  const i = drill.beats.findIndex((b) => b.compare);
  const hot = compare[i]!, cool = main[i];
  check(inWindow(hot.crack) && inWindow(cool.crack), `rate-of-rise: both comparison roasts crack near 9:00 (${clock(hot.crack)}, ${clock(cool.crack)})`);
  const hotRor = rateOfRise(hot.points, hot.crack!), coolRor = rateOfRise(cool.points, cool.crack!);
  check(coolRor >= 8 && hotRor < 8, `rate-of-rise: cooler drum arrives with momentum (${coolRor.toFixed(1)} vs ${hotRor.toFixed(1)}°F/min)`);
}

// Every drop Try's roast cracks near 9:00 for every batch.
for (const drill of DRILLS) {
  const t = drill.try;
  if (t.kind !== 'drop') continue;
  for (const batch of [t.batch.min, t.batch.max]) {
    const crack = simulate({ batch, preheat: preheatFor(batch, 0.75, 9), heat: () => 0.75 }).crack;
    check(inWindow(crack), `${drill.id} ${batch} g: roast cracks near 9:00 (${clock(crack)})`);
  }
}

{
  // Roast levels split the When to drop window, so the two drills never disagree, and they stay
  // inside the calibration logs (development 1:00 to 3:24; none reached second crack).
  const first = ROAST_LEVELS[0].development, last = ROAST_LEVELS[ROAST_LEVELS.length - 1].development;
  check(first.from === DEVELOPMENT_TARGET.from && last.to === DEVELOPMENT_TARGET.to, 'roast levels exactly cover the When to drop window');
  check(ROAST_LEVELS.every((l, i) => i === 0 || l.development.from === ROAST_LEVELS[i - 1].development.to), 'roast levels follow on with no gaps');
  check(first.from >= 1 && last.to <= 3.4, 'roast levels stay inside the calibration logs');
  const drill = drillById('roast-levels')!;
  const { main } = runsFor(drill);
  const dev = main.map((r) => r.points[r.points.length - 1].minute - (r.crack ?? 0));
  check(levelFor(dev[1], ROAST_LEVELS) === 'City', `roast-levels step 2 drops at City (${clock(dev[1])})`);
  check(levelFor(dev[2], ROAST_LEVELS) === 'City+', `roast-levels step 3 drops at City+ (${clock(dev[2])})`);
  check(levelFor(dev[3], ROAST_LEVELS) === 'lighter than City', `roast-levels step 4 ("Lighter is a style too") drops before City (${clock(dev[3])})`);
  check(main.every((r) => inWindow(r.crack)), 'roast-levels: the lesson roast cracks on target');
  // "Our roast data ... has few lighter roasts": under a tenth of the logs dropped before City.
  const logged = (JSON.parse(readFileSync('data/calibration/stratto-roasts.json', 'utf8')).roasts as { events: { firstCrack: number; drop: number } }[])
    .map((r) => (r.events.drop - r.events.firstCrack) / 60);
  const lighter = logged.filter((d) => d < ROAST_LEVELS[0].development.from).length;
  check(lighter > 0 && lighter / logged.length < 0.1, `roast-levels: "few lighter roasts" in the logs (${lighter} of ${logged.length} before City)`);
}

{
  // The roast curve lesson quotes the calibration logs (55 roasts): the turning point in under a
  // minute, drying ending near 4:15 at ~338°F, and phases of about 40% / 40% / 20%.
  const drill = drillById('roast-curve')!;
  const run = runsFor(drill).main[0];
  const m = landmarks(run);
  const share = (a: number, b: number) => (b - a) / m.drop.minute;
  check(m.turning.minute < 1, `roast-curve: turning point in under a minute (${clock(m.turning.minute)})`);
  check(m.dryEnd.minute >= 3.5 && m.dryEnd.minute <= 5.2, `roast-curve: drying ends inside the logs' range (${clock(m.dryEnd.minute)}, ${DRY_END_TEMP}°F)`);
  check(Math.abs(share(0, m.dryEnd.minute) - 0.4) <= 0.05, `roast-curve: drying is "about 40%" (${Math.round(share(0, m.dryEnd.minute) * 100)}%)`);
  check(Math.abs(share(m.dryEnd.minute, m.crack.minute) - 0.4) <= 0.05, `roast-curve: browning is "about 40%" (${Math.round(share(m.dryEnd.minute, m.crack.minute) * 100)}%)`);
  check(Math.abs(share(m.crack.minute, m.drop.minute) - 0.2) <= 0.03, `roast-curve: development is "the last 20%" (${Math.round(share(m.crack.minute, m.drop.minute) * 100)}%)`);
  check(Math.abs(m.crack.temp - 390) <= 5, `roast-curve: first crack "near 390°F" (${Math.round(m.crack.temp)}°F)`);
  // Every batch the exercise can pick has room for a clear pause in each phase.
  const t = drill.try;
  if (t.kind === 'phases') {
    for (const batch of [t.batch.min, t.batch.max]) {
      const b = landmarks(simulate({ batch, preheat: preheatFor(batch, 0.75, 9), heat: () => 0.75 }, 2.2));
      const room = Math.min(b.dryEnd.minute - b.turning.minute - 0.5 - 1 / 3, b.crack.minute - b.dryEnd.minute - 2 / 3, b.drop.minute - b.crack.minute - 1 / 3 - 0.2);
      check(room >= 1, `roast-curve ${batch} g: every phase has room for a pause (${clock(room)} at least)`);
    }
  }
}

{
  // Hear first crack: the pops tell the same story as the lesson and agree with Roast levels.
  const seconds = Array.from({ length: LAST_POP_SECOND + 1 }, (_, s) => s);
  const peak = seconds.reduce((best, s) => (popRate(s) > popRate(best) ? s : best), 0);
  check(peak >= 30 && peak <= 50, `hear-first-crack: the pops peak about half a minute in (${peak} s)`);
  check(popRate(5) < popRate(PEAK_SECOND) / 4, `hear-first-crack: it starts with scattered pops (${popRate(5).toFixed(1)}/s at 5 s)`);
  const city = ROAST_LEVELS[0].development.from * 60;
  check(popRate(city) < popRate(PEAK_SECOND) / 8, `hear-first-crack: nearly stopped by City at ${clock(city / 60)} (${popRate(city).toFixed(2)}/s)`);
  check(popRate(LAST_POP_SECOND + 1) === 0, 'hear-first-crack: first crack ends');
  check(popRate(30, 650) > popRate(30, 400), 'hear-first-crack: a bigger batch pops more');
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const times = popTimes(0, LAST_POP_SECOND, 500, random);
  check(times[0] === 0, 'hear-first-crack: the first pop is the moment first crack starts');
  const first10 = times.filter((s) => s < 10).length, peak10 = times.filter((s) => s >= 35 && s < 45).length;
  check(first10 >= 2 && first10 < peak10, `hear-first-crack: a few pops at first (${first10} in 10 s), many at the peak (${peak10} in 10 s)`);
  // The lesson plays each stage where it says it is.
  const beats = drillById('hear-first-crack')!.beats;
  check(beats[1].sound!.from + beats[1].sound!.seconds / 2 >= 30 && beats[1].sound!.from <= 45, 'hear-first-crack: "Then it rolls" plays the peak');
  check(beats[3].sound!.from >= city, '"Nearly stopped: that’s City" plays from City on');
}

{
  // Heat takes time: the crack times the lesson quotes, and how slowly the rate responds.
  const drill = drillById('heat-takes-time')!;
  const { main, compare } = runsFor(drill);
  const c = (i: number) => clock(main[i].crack);
  check(c(0) === '10:45', `heat-takes-time: left at 75%, "first crack comes at 10:45" (${c(0)})`);
  check(inWindow(main[1].crack), `heat-takes-time: up to 100% at 2:00 lands on time (${c(1)})`);
  check(c(2) === '9:34' && !inWindow(main[2].crack), `heat-takes-time: at 6:00, "first crack at 9:34", late (${c(2)})`);
  check(c(3) === '8:09' && !inWindow(main[3].crack), `heat-takes-time: full heat from the start, "first crack at 8:09", early (${c(3)})`);
  check(inWindow(main[4].crack), `heat-takes-time: 90% from the start lands on time (${c(4)})`);
  // "Thirty seconds later the rate has barely moved. It takes about two minutes to rise 2°F a minute,
  // and keeps building after that."
  const d = (minutes: number) => rateOfRise(main[1].points, 2 + minutes) - rateOfRise(compare[1]!.points, 2 + minutes);
  check(d(0.5) < 0.5 && Math.abs(d(2) - 2) <= 0.5 && d(3) > d(2) + 0.3, `heat-takes-time: the rate responds slowly (+${d(0.5).toFixed(1)} after 30 s, +${d(2).toFixed(1)} after 2 min, +${d(3).toFixed(1)} after 3 min)`);
  // "The drum started about 20°F too cool": against the drum that cracks this batch at 9:00 at 75%.
  const right = preheatFor(500, 0.75, 9);
  check(Math.abs(right - main[0].points[0].temp - 20) <= 3, `heat-takes-time: drum "about 20°F too cool" (${Math.round(main[0].points[0].temp)} vs ${Math.round(right)}°F)`);
}

{
  // Probe lag: the lesson's numbers, and the "probe + half the rate" rule the exercise asks for.
  const drill = drillById('probe-lag')!;
  const run = runsFor(drill).main[0], m = landmarks(run);
  const gap = (p: { temp: number; bean: number }) => p.bean - p.temp;
  check(Math.round(m.charge.bean) <= 80 && m.charge.temp > 300, `probe-lag: at charge the beans are at room temperature and the probe reads the drum (${Math.round(m.charge.bean)}°F, ${Math.round(m.charge.temp)}°F)`);
  check(Math.abs(gap(m.turning)) < 1.5, `probe-lag: "the turning point is where they meet" (gap ${gap(m.turning).toFixed(1)}°F)`);
  check(gap(m.rorPeak) > 25 && gap(m.rorPeak) < 30, `probe-lag: at the peak "over 25°F" (${gap(m.rorPeak).toFixed(1)})`);
  check(Math.abs(gap(m.crack) - 5) <= 1 && Math.round(m.crack.bean) >= 392 && Math.round(m.crack.bean) <= 394, `probe-lag: at first crack "about 5°F", beans "near 393" (${gap(m.crack).toFixed(1)}, ${Math.round(m.crack.bean)})`);
  check(Math.round(m.dryEnd.temp) === 338 && Math.round(rateOfRise(run.points, m.dryEnd.minute)) === 16 && Math.abs(m.dryEnd.bean - 347) < 1, `probe-lag: "338 + 16 ÷ 2 ≈ 347" when drying ends (${m.dryEnd.temp.toFixed(1)}, ${rateOfRise(run.points, m.dryEnd.minute).toFixed(1)}, ${m.dryEnd.bean.toFixed(1)})`);
  // "About 40 seconds" behind: how long the probe takes to reach where the beans are now.
  const behind = (minute: number) => {
    const b = run.points[Math.round(minute * 60)].bean;
    return (run.points.find((p) => p.minute > minute && p.temp >= b)!.minute - minute) * 60;
  };
  const lags = [m.rorPeak, m.dryEnd, m.crack].map((p) => behind(p.minute));
  check(lags.every((s) => s >= 33 && s <= 47), `probe-lag: the probe is "about 40 seconds" behind (${lags.map((s) => s.toFixed(0)).join(', ')} s)`);

  // Every possible pause in the exercise: the rule's answer is the nearest to the beans, by a clear
  // margin, at every batch size.
  const t = drill.try;
  // Every run of four choices holds the rule, and the right answer lands in every position.
  check(STARTS.every((st) => MULTIPLES.slice(st, st + 4).includes(0.5)) && new Set(STARTS.map((st) => MULTIPLES.slice(st, st + 4).indexOf(0.5))).size === 4, 'probe-lag: the right answer can be in any of the four positions');
  if (t.kind === 'probe') {
    for (const batch of [t.batch.min, t.batch.first, t.batch.max]) {
      const r = simulate({ batch, preheat: preheatFor(batch, t.heat, 9), heat: () => t.heat }, 2.2);
      const marks = landmarks(r);
      let ok = true, worst = 0, pauses = 0, closest = Infinity;
      for (let minute = marks.rorPeak.minute + 0.4; minute <= marks.crack.minute; minute += 1 / 60) {
        if (rateOfRise(r.points, minute) < 8) continue;
        pauses++;
        for (const start of STARTS) {
          const q = question(r, minute, start);
          const rule = q.multiples.indexOf(0.5);
          if (rule < 0 || q.right !== rule) ok = false;
          worst = Math.max(worst, Math.abs(q.options[rule] - q.bean));
          closest = Math.min(closest, ...q.options.filter((_, i) => i !== rule).map((o) => Math.abs(o - q.bean)));
        }
      }
      check(ok && pauses > 4 * 60 && worst <= 2 && closest >= 3, `probe-lag ${batch} g: "probe + half the rate" is the answer at every pause (${(pauses / 60).toFixed(1)} min of pauses, off by ≤ ${worst}°F, others ≥ ${closest}°F away)`);
    }
  }
}

{
  // Don't let it stall: each lesson step does what its words say.
  const drill = drillById('dont-stall')!;
  const { main, compare } = runsFor(drill);
  const ror = (run: ReturnType<typeof simulate>, m: number) => rateOfRise(run.points, m);
  const end = (run: ReturnType<typeof simulate>) => run.points[run.points.length - 1];
  const steady = main[0];
  check(Math.abs(ror(steady, steady.crack!) - 9) <= 1.5 && Math.abs(ror(steady, end(steady).minute) - 5) <= 1, `dont-stall: steady heat "about 9 at first crack and 5 by the drop" (${ror(steady, steady.crack!).toFixed(1)}, ${ror(steady, end(steady).minute).toFixed(1)})`);
  const cut = main[1];
  let zero = Infinity;
  for (let m = cut.crack!; m <= end(cut).minute; m += 1 / 60) if (ror(cut, m) <= 0) { zero = m - cut.crack!; break; }
  check(zero >= 1.6 && zero <= 2.4, `dont-stall: cut to 30% at crack, "two minutes later, the rate is down to zero" (${clock(zero)})`);
  const off = main[2], offPeak = Math.max(...off.points.filter((p) => p.minute >= off.crack!).map((p) => p.temp));
  check(lowestRorAfterCrack(off) < -1.5 && end(off).temp < offPeak - 2, `dont-stall: heat off at crack, "the temperature falls back" (${Math.round(offPeak)} → ${Math.round(end(off).temp)}°F)`);
  check(lowestRorAfterCrack(main[3]) >= 3.5 && Math.abs(lowestRorAfterCrack(compare[3]!) - 1) <= 0.6, `dont-stall: back to 90% at crack holds, a minute later "sinks to about 1" (${lowestRorAfterCrack(main[3]).toFixed(1)}, ${lowestRorAfterCrack(compare[3]!).toFixed(1)})`);
  check(lowestRorAfterCrack(main[4]) >= 2, `dont-stall: easing to 75% keeps the rate above 2 (${lowestRorAfterCrack(main[4]).toFixed(1)})`);

  // "The logged roasts kept the burner at 70% or more, and none stalled. Nearly all still rose 2°F a minute or more at the drop."
  type Logged = { samples: number[][]; events: { firstCrack: number; drop: number }; controls: number[][] };
  const roasts: Logged[] = JSON.parse(readFileSync('data/calibration/stratto-roasts.json', 'utf8')).roasts;
  const logRor = (r: Logged, second: number) => rateOfRise(r.samples.map(([t, temp]) => ({ minute: t / 60, temp })), second / 60);
  const lowestPower = Math.min(...roasts.flatMap((r) => r.controls.filter((c) => c[0] <= r.events.drop).map((c) => c[2])));
  let stalled = 0, rising = 0;
  for (const r of roasts) {
    let low = Infinity;
    for (let t = r.events.firstCrack; t <= r.events.drop; t += 3) low = Math.min(low, logRor(r, t));
    if (low <= 0) stalled++;
    if (logRor(r, r.events.drop) >= 2) rising++;
  }
  check(lowestPower >= 70 && stalled === 0 && rising / roasts.length >= 0.9, `dont-stall: the logs' claim (burner ≥ ${lowestPower}%, ${stalled} stalled, "nearly all": ${rising} of ${roasts.length} at 2°F/min or more at the drop)`);

  // The exercise: leaving the heat cut stalls; turning it back up at first crack passes; a minute late misses.
  const t: StallTry = drill.try as StallTry;
  for (const batch of [t.batch.min, t.batch.first, t.batch.max]) {
    const preheat = preheatFor(batch, t.heat, 9);
    const crack = simulate({ batch, preheat, heat: () => t.heat }).crack!;
    const play = (upAt: number | null) => {
      const run = simulate({ batch, preheat, heat: (m) => (m < crack - t.cutBefore ? t.heat : upAt !== null && m >= crack + upAt ? t.heat : t.cutTo) }, t.dropAfter);
      return lowestRorAfterCrack(run);
    };
    const left = play(null), atCrack = play(0), late = play(1);
    check(left < 0, `dont-stall ${batch} g: leaving the heat at ${t.cutTo * 100}% stalls (${left.toFixed(1)})`);
    check(atCrack >= t.floor, `dont-stall ${batch} g: back to ${t.heat * 100}% at first crack passes (${atCrack.toFixed(1)})`);
    check(late < t.floor, `dont-stall ${batch} g: back to ${t.heat * 100}% a minute after crack misses (${late.toFixed(1)})`);
  }
}

{
  // Airflow: the lesson and quiz draw two real roasts, and quote the logs. The roasts in
  // lib/drills/air-logs.json must match the source; rerun extract_air_logs.py if not.
  type Source = { id: string; batchGrams: number; events: { dryEnd: number | null; firstCrack: number; drop: number }; samples: number[][]; controls: number[][] };
  const source: Source[] = JSON.parse(readFileSync('data/calibration/stratto-roasts.json', 'utf8')).roasts;
  const byId = new Map(source.map((r) => [r.id, r]));
  for (const [name, log] of Object.entries(AIR_LOGS)) {
    const r = byId.get(log.id);
    const same = !!r && Math.round(r.batchGrams) === log.batch && Math.abs(r.events.firstCrack / 60 - log.events.firstCrack) < 0.01
      && log.air.every(([m, v]) => stepAt(r.controls.map((c) => [c[0] / 60, c[1]] as [number, number]), m + 0.001) === v)
      && log.probe.every(([m, t]) => r.samples.some((p) => Math.abs(p[0] / 60 - m) < 0.001 && Math.abs(p[1] - t) < 0.06));
    check(same, `airflow: the ${name} roast matches the logs (${log.id})`);
  }
  const L = AIR_LOGS.lesson, Q = AIR_LOGS.quiz;
  check(L.power.length === 1 && Q.power.length === 1, `airflow: both roasts hold the burner steady (${L.power[0][1]}%, ${Q.power[0][1]}%)`);
  check(stepAt(L.air, 1) === 30 && Math.abs(L.air[1][0] - L.events.dryEnd) <= 0.1 && L.air[1][1] === 40, `airflow lesson: "went to 40% as drying ended" (${clock(L.air[1][0])} vs ${clock(L.events.dryEnd)})`);
  check(Math.abs(L.air[2][0] - L.events.firstCrack) <= 0.1 && stepAt(L.air, L.events.drop) === 50, `airflow lesson: another step at first crack, 50% at the drop`);
  check(Math.abs(Q.air[1][0] - Q.events.dryEnd) <= 0.15 && Math.abs(Q.air[2][0] - Q.events.firstCrack) <= 0.1 && stepAt(Q.air, Q.events.drop) === 60 && Q.events.drop - Q.air[3][0] < 0.5,
    `airflow quiz: first step as drying ended, second at first crack, 60% "just before the drop"`);

  // The logs' claims.
  let marked = 0, nearDry = 0, nearCrack = 0, at50 = 0, at60 = 0;
  for (const r of source) {
    const ups = r.controls.filter((c, i) => i > 0 && c[1] > r.controls[i - 1][1] && c[0] > 30).map((c) => c[0]);
    if (r.events.dryEnd && ups.length) { marked++; if (Math.abs(ups[0] - r.events.dryEnd) <= 30) nearDry++; }
    if (ups.some((u) => Math.abs(u - r.events.firstCrack) <= 60)) nearCrack++;
    const final = r.controls[r.controls.length - 1][1];
    if (final === 50) at50++;
    if (final === 60) at60++;
  }
  check(nearDry / marked > 0.5, `airflow: "most" first stepped up within 30 s of drying end (${nearDry} of ${marked} that marked it)`);
  check(nearCrack / source.length > 0.5, `airflow: "most" raised air within a minute of first crack (${nearCrack} of ${source.length})`);
  check(at50 / source.length > 0.5 && at60 / source.length >= 0.1 && at60 / source.length <= 0.5, `airflow: "most" ended at 50%, "some" at 60% (${at50} and ${at60} of ${source.length})`);

  // The quiz: every question has four different options, and its right one is first in the catalog.
  const t = drillById('airflow')!.try as QuizTry;
  check(t.questions.every((q) => q.options.length === 4 && new Set(q.options).size === 4), `airflow quiz: ${t.questions.length} questions, each with four different options`);
}

{
  // The home screen lists drills by concept. Grouping must not reorder the course.
  const grouped = drillsByConcept().flatMap((g) => g.drills.map((d) => d.id)).join(', ');
  check(grouped === DRILLS.map((d) => d.id).join(', '), `drills grouped by concept keep course order (${grouped})`);
}

{
  // Coach's notes (lib/drills/notes.ts). Every possible drop gets a note with its blanks filled,
  // every note is reachable, and the claims the notes make hold for every attempt they're shown on.
  const used = new Set<string>();
  const ids = new Map<string, Attempt[]>();
  const rorAt2 = new Map<number, number>();
  for (const drill of DRILLS) {
    const t = drill.try;
    if (t.kind !== 'drop') continue;
    for (const batch of [t.batch.min, t.batch.first, t.batch.max]) {
      for (const level of t.levels?.map((l) => l.name) ?? [undefined]) {
        // Step the roast second by second, as the Try screen does, and drop at every second after crack.
        let s = charge(batch, preheatFor(batch, 0.75, 9));
        const trail: RoastPoint[] = [{ minute: 0, temp: s.probe, bean: s.bean }];
        let crackAt: number | null = null, crackTemp = 0, crackRor = 0;
        for (let i = 1; i <= 60 * 14; i++) {
          s = advance(s, 0.75, 1);
          const minute = i / 60;
          trail.push({ minute, temp: s.probe, bean: s.bean });
          if (crackAt === null) {
            if (isCrack(trail, s.probe)) { crackAt = minute; crackTemp = s.probe; crackRor = rateOfRise(trail, minute); }
            continue;
          }
          const a: Attempt = { development: minute - crackAt, rise: s.probe - crackTemp, ror: rateOfRise(trail, minute), level };
          if (a.development > 4) break;
          if (!level && Math.abs(a.development - 2) < 0.5 / 60) rorAt2.set(batch, a.ror);
          const note = noteFor(drill.id, a);
          if (!note) { check(false, `notes: ${drill.id} ${batch} g ${level ?? ''} drop at ${clock(a.development)} has a note (${situation(drill.id, a)})`); continue; }
          used.add(note.id);
          ids.set(note.id, [...(ids.get(note.id) ?? []), { ...a, ror: a.ror - crackRor }]);
          if (/[{}]/.test(note.text + note.next)) check(false, `notes: ${note.id} has no unfilled blanks`);
        }
      }
    }
  }
  check(Object.keys(NOTES).every((id) => used.has(id)), `notes: every note is reachable (unused: ${Object.keys(NOTES).filter((id) => !used.has(id)).join(', ') || 'none'})`);
  const long = Object.entries(NOTES).filter(([, n]) => n.text.length + n.next.length > 260).map(([id]) => id);
  check(long.length === 0, `notes: every note is short, 260 characters or less (${long.join(', ') || 'all'})`);
  // "longer than any roast in our logs"
  const loggedMax = Math.max(...(JSON.parse(readFileSync('data/calibration/stratto-roasts.json', 'utf8')).roasts as { events: { firstCrack: number; drop: number } }[])
    .map((r) => (r.events.drop - r.events.firstCrack) / 60));
  check(loggedMax <= LOGGED_MAX_DEVELOPMENT, `notes: "longer than any roast in our logs" starts past the longest logged development (${clock(loggedMax)})`);
  // "the rise had eased"
  check((ids.get('when-to-drop/on') ?? []).every((a) => a.ror < 0), 'notes: when-to-drop/on: the rise has eased since first crack');
  // "another 30 seconds would have carried it into City+"
  const plus = ROAST_LEVELS[1].development;
  check((ids.get('roast-levels/City+/City') ?? []).every((a) => a.development + 0.5 >= plus.from && a.development + 0.5 <= plus.to), 'notes: roast-levels/City+/City: 30 more seconds lands in City+');
  // "Bigger batches ... still rising faster at the same point"
  const sizes = [...rorAt2.keys()].sort((a, b) => a - b);
  check(sizes.every((b, i) => i === 0 || rorAt2.get(b)! > rorAt2.get(sizes[i - 1])!), `notes: bigger batches rise faster 2:00 after crack (${sizes.map((b) => `${b} g ${rorAt2.get(b)!.toFixed(1)}`).join(', ')})`);
}

console.log(failures ? `\n${failures} check(s) failed` : '\nAll drill checks pass');
process.exit(failures ? 1 : 0);
