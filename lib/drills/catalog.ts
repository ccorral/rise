// The drills, in the order they're meant to be taken. Every curve comes from the
// calibrated model, so changing a setup here changes what the lesson shows.

import { AIR_LOGS, logRun, probeAt, stepAt, type AirLog } from './airLogs';
import { landmarks, preheatFor, rateOfRise, simulate, type Landmark, type Phase, type Run, type Setup } from './sim';

export type Window = { from: number; to: number }; // minutes

// One lesson step: a whole roast. Swiping morphs the line from one step's roast to the next.
// A number shown under the chart. Numbers glide between steps as you swipe.
export type Setting = { label: string; value: number | string; unit?: string; clock?: boolean };

export type Beat = {
  setup: Setup;
  log?: AirLog; // draw this logged roast instead of simulating `setup` (an 'air' drill)
  at?: number;  // for an 'air' drill: the minute this step is about
  dropAfter?: number; // minutes after first crack the roast ends; default: just after crack
  settings: Setting[] | ((run: Run) => Setting[]); // a function reads them off the simulated roast
  compare?: { setup: Setup; dropAfter?: number; label: string; mainLabel: string };
  showDip?: boolean;
  focus?: Landmark; // for a 'landmark' drill: the point this step is about
  phase?: Phase;    // for a 'landmark' drill: the stretch of the roast to shade
  sound?: { from: number; seconds: number }; // first-crack pops to play on this step, in seconds after crack
  band?: Window | null; // replaces the drill's band on this step, in minutes after first crack; null hides it
  title: string;
  body: string;
};

export type CrackWindowTry = {
  kind: 'crack-window';
  target: Window;
  batch: { first: number; min: number; max: number };
  intro: string; // what the try asks, with {batch} replaced
  rorTarget?: number;     // when set, the rate of rise at first crack must be at least this (°F/min)
  referenceHeat?: number; // heat for the dotted on-pace line; default 0.75
  // When set, the drum is locked: set so this batch cracks at `crackAt` at steady 75% heat.
  // Only the heat can fix the roast.
  lockedDrum?: { crackAt: number };
};

// The locked drum temperature for a batch, rounded to the slider's 1°F display.
export function lockedDrumFor(batch: number, lock: { crackAt: number }): number {
  return Math.round(preheatFor(batch, 0.75, lock.crackAt));
}

export type DropTry = {
  kind: 'drop';
  development: Window; // minutes after first crack
  batch: { first: number; min: number; max: number };
  levels?: RoastLevel[]; // when set, each try asks for one of these instead of the development window
};

// Roast levels, by how long after first crack the roast is dropped. They split the
// When to drop window in two. The calibration logs stop short of second crack, so
// Full City and darker are taught in words only, never simulated.
export type RoastLevel = { name: string; development: Window };

// What a drill teaches. The home screen groups drills under these, in this order.
export type Concept = { id: string; title: string; summary: string };

export const CONCEPTS = [
  { id: 'reading', title: 'Reading the roast', summary: 'What the roast curve shows, from charge to drop, and the landmarks roasters watch for.' },
  { id: 'pacing', title: 'Pacing to first crack', summary: 'Batch size changes how fast a roast runs. Set the drum and the heat so first crack lands on time.' },
  { id: 'finishing', title: 'Finishing the roast', summary: 'What happens after first crack, and when to end the roast.' },
] as const satisfies readonly Concept[];

export type ConceptId = (typeof CONCEPTS)[number]['id'];

// Watch a roast and name the phase it's in at each pause.
export type PhasesTry = {
  kind: 'phases';
  stops: number;
  batch: { first: number; min: number; max: number };
};

// A roast whose heat is cut hard just before first crack. Turn it back up in time to keep the
// rate of rise above a floor until the drop.
export type StallTry = {
  kind: 'stall';
  heat: number;      // steady heat until the cut, 0-1
  cutTo: number;     // the heat it's cut to
  cutBefore: number; // minutes before first crack the cut comes
  dropAfter: number; // minutes after first crack the roast is dropped
  floor: number;     // °F/min the rate must stay at or above, from first crack to the drop
  batch: { first: number; min: number; max: number };
};

// Watch a roast that pauses a few times; at each pause, estimate how hot the beans really are
// from the probe reading and the rate of rise.
export type ProbeTry = {
  kind: 'probe';
  stops: number;
  heat: number; // steady heat; the drum is set so the batch cracks near 9:00
  batch: { first: number; min: number; max: number };
};

// Questions with one right answer each, about a logged roast shown above them. The options are
// shuffled on each attempt; `options[0]` is the right one.
export type QuizQuestion = { prompt: string; options: string[]; right: string; wrong: string };
export type QuizTry = {
  kind: 'quiz';
  log: AirLog;
  intro: string;
  questions: QuizQuestion[];
};

// Listen to a roast with the numbers hidden, and press at the first pop of first crack.
export type ListenTry = {
  kind: 'listen';
  window: Window; // seconds after the first pop that count as on time
  batch: { first: number; min: number; max: number };
};

export type Drill = {
  id: string;
  concept: ConceptId;
  title: string;
  summary: string;
  headline: 'crack' | 'development' | 'landmark' | 'ror' | 'probe' | 'air';
  rorCurves?: boolean; // draw the rate of rise under the curves, for a drill whose headline isn't 'ror'
  target: (first: Run) => Window; // the band drawn in the lesson
  beats: Beat[];
  try: CrackWindowTry | DropTry | PhasesTry | ListenTry | StallTry | ProbeTry | QuizTry;
};

const steady = (heat: number) => () => heat;
const clock = (minute: number) => { const s = Math.round(minute * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// For the Airflow lesson: a step about one minute of the logged roast. The setup is only a
// placeholder: a step with a log draws the log.
const LESSON_LOG = AIR_LOGS.lesson;
const QUIZ_LOG = AIR_LOGS.quiz;
const logStep = (log: AirLog, at: number, title: string, body: string): Beat => ({
  setup: { batch: log.batch, preheat: 380, heat: steady(stepAt(log.power, at) / 100) },
  log, at, band: null, title, body,
  settings: [
    { label: 'Burner', value: `${stepAt(log.power, at)}%` },
    { label: 'Batch', value: `${log.batch} g` },
    { label: 'Probe', value: Math.round(probeAt(log, at)), unit: '°F' },
  ],
});

// For the drop lesson: when it cracked, how long since, and how hot the beans got.
const dropSettings = (run: Run): Setting[] => {
  const end = run.points[run.points.length - 1];
  return [
    { label: 'First crack', value: run.crack ?? 0, clock: true },
    { label: 'Since crack', value: end.minute - (run.crack ?? end.minute), clock: true },
    { label: 'Beans at', value: Math.round(end.temp), unit: '°F' },
  ];
};
// For the curve lesson: how long each phase ran, and its share of the roast.
const phaseSettings = (run: Run): Setting[] => {
  const m = landmarks(run);
  const total = m.drop.minute;
  const share = (a: number, b: number) => `${Math.round(((b - a) / total) * 100)}%`;
  return [
    { label: 'Drying', value: share(0, m.dryEnd.minute) },
    { label: 'Browning', value: share(m.dryEnd.minute, m.crack.minute) },
    { label: 'Development', value: share(m.crack.minute, total) },
  ];
};

export const CRACK_TARGET: Window = { from: 8.5, to: 9.5 };
export const DEVELOPMENT_TARGET: Window = { from: 1.5, to: 2.5 };
export const ROAST_LEVELS: RoastLevel[] = [
  { name: 'City', development: { from: 1.5, to: 2 } },
  { name: 'City+', development: { from: 2, to: 2.5 } },
];

// The level a roast dropped this long after first crack reached, in words.
export function levelFor(development: number, levels: RoastLevel[]): string {
  const hit = levels.find((l) => development >= l.development.from && development <= l.development.to);
  if (hit) return hit.name;
  if (development < levels[0].development.from) return `lighter than ${levels[0].name}`;
  return `past ${levels[levels.length - 1].name}`;
}

const CURVE_ROAST: Setup = { batch: 500, preheat: 390, heat: steady(0.75) };
// The rate of rise lesson roasts at 90% heat (the logs' burner ran 70-100%, median 85%), which puts
// its rates near the logs' medians: about 45 at the peak, 10 at first crack.
const ROR_ROAST: Setup = { batch: 500, preheat: 365, heat: steady(0.9) };

// For the rate of rise lesson: the rate at each landmark.
const rorSettings = (run: Run): Setting[] => {
  const m = landmarks(run);
  const at = (p: { minute: number }) => Math.round(rateOfRise(run.points, p.minute));
  return [
    { label: 'Drying ends', value: at(m.dryEnd), unit: '°F/min' },
    { label: 'First crack', value: at(m.crack), unit: '°F/min' },
    { label: 'Drop', value: at(m.drop), unit: '°F/min' },
  ];
};

// The heat lesson's roast: 500 g with the drum about 20°F too cool, so at 75% it cracks at 10:45.
const SLOW_DRUM = 366;
const slow = (heat: (m: number) => number): Setup => ({ batch: 500, preheat: SLOW_DRUM, heat });
const heatSettings = (heat: string, at: string): Setting[] => [
  { label: 'Drum at start', value: SLOW_DRUM, unit: '°F' }, { label: 'Heat', value: heat }, { label: 'Changed at', value: at },
];

// For the probe lag lesson: what the probe reads, where the beans are, and the rate, at a landmark.
const probeSettings = (focus: Landmark) => (run: Run): Setting[] => {
  const p = landmarks(run)[focus];
  return [
    { label: 'Probe', value: Math.round(p.temp), unit: '°F' },
    { label: 'Beans', value: Math.round(p.bean), unit: '°F' },
    { label: 'Rising', value: focus === 'charge' || focus === 'turning' ? '–' : Math.round(rateOfRise(run.points, p.minute)), unit: focus === 'charge' || focus === 'turning' ? undefined : '°F/min' },
  ];
};

// For the stall lesson: the heat, and how low the rate sank between first crack and the drop.
export function lowestRorAfterCrack(run: Run): number {
  const end = run.points[run.points.length - 1].minute;
  let low = Infinity;
  for (let m = run.crack ?? end; m <= end + 1e-9; m += 1 / 60) low = Math.min(low, rateOfRise(run.points, m));
  return low;
}
const stallSettings = (heat: string) => (run: Run): Setting[] => [
  { label: 'Heat', value: heat },
  { label: 'Lowest rate', value: Math.round(lowestRorAfterCrack(run)), unit: '°F/min' },
  { label: 'At drop', value: Math.round(rateOfRise(run.points, run.points[run.points.length - 1].minute)), unit: '°F/min' },
];
// The stall lesson's roasts: the rate of rise lesson's roast (90% heat, cracks near 9:00), with
// the heat changed around first crack. The crack time is fixed so the changes line up with it.
const STALL_CRACK = 9;
const heatAround = (changes: [number, number][]) => (m: number) => {
  let heat = 0.9;
  for (const [at, to] of changes) if (m >= STALL_CRACK + at) heat = to;
  return heat;
};
const STALL_DROP = 2.25;

export const DRILLS: Drill[] = [
  {
    id: 'roast-curve',
    concept: 'reading',
    title: 'The roast curve',
    summary: 'From charge to drop: the turning point, drying, browning and first crack.',
    headline: 'landmark',
    target: () => ({ from: 0, to: 0 }),
    beats: [
      {
        setup: CURVE_ROAST, dropAfter: 2.2, settings: phaseSettings, band: null, focus: 'charge',
        title: 'Charge: the beans go in',
        body: 'The probe starts out reading the hot, empty drum. Room-temperature beans pull it down fast.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 2.2, settings: phaseSettings, band: null, focus: 'turning',
        title: 'The turning point',
        body: 'It bottoms out in under a minute, then climbs. That’s normal: the probe now reads the beans.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 2.2, settings: phaseSettings, band: null, focus: 'dryEnd', phase: 'drying',
        title: 'Drying: about 40% of the roast',
        body: 'Water leaves the beans. Around 340°F on this probe they turn from green to yellow.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 2.2, settings: phaseSettings, band: null, focus: 'crack', phase: 'browning',
        title: 'Browning: about 40% more',
        body: 'From yellow to first crack. Sugars brown and most of the coffee’s aroma forms.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 2.2, settings: phaseSettings, band: null, focus: 'crack',
        title: 'First crack: you can hear it',
        body: 'Steam and gas build up inside each bean until it pops open, near 390°F on this probe.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 2.2, settings: phaseSettings, band: null, focus: 'drop', phase: 'development',
        title: 'Development: the last 20%',
        body: 'From first crack to the drop. It’s short, and it’s where you choose the roast level.',
      },
    ],
    try: { kind: 'phases', stops: 5, batch: { first: 500, min: 400, max: 650 } },
  },
  {
    id: 'hear-first-crack',
    concept: 'reading',
    title: 'Hear first crack',
    summary: 'Roasters hear first crack before the probe shows it. Learn the sound, then call it by ear.',
    headline: 'development',
    target: () => ({ from: 0, to: 0 }),
    beats: [
      {
        setup: CURVE_ROAST, dropAfter: 0.1, settings: [], band: null, sound: { from: 0, seconds: 8 },
        title: 'It starts with a few pops',
        body: 'Roasters often hear first crack before the probe shows it. The first pops are scattered.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 0.67, settings: [], band: null, sound: { from: 34, seconds: 8 },
        title: 'Then it rolls',
        body: 'Within about half a minute the pops come thick and fast.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 1.33, settings: [], band: null, sound: { from: 76, seconds: 8 },
        title: 'Then it fades',
        body: 'The pops thin out as most of the beans have cracked.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 1.75, settings: [], band: null, sound: { from: 100, seconds: 8 },
        title: 'Nearly stopped: that’s City',
        body: 'An odd pop now and then. This is where Roast levels puts City.',
      },
      {
        setup: CURVE_ROAST, dropAfter: 0.1, settings: [], band: null,
        title: 'Your turn: call it by ear',
        body: 'The temperature and clock will be hidden. Press Crack! at the very first pop.',
      },
    ],
    try: { kind: 'listen', window: { from: 0, to: 6 }, batch: { first: 500, min: 400, max: 650 } },
  },
  {
    id: 'rate-of-rise',
    concept: 'reading',
    title: 'Rate of rise',
    summary: 'How fast the temperature is climbing, and why it should fall steadily into first crack.',
    headline: 'ror',
    target: () => CRACK_TARGET,
    beats: [
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: rorSettings, band: null, focus: 'turning',
        title: 'How fast it’s climbing',
        body: 'Degrees gained per minute, averaged over 30 seconds. It starts from zero at the turning point.',
      },
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: rorSettings, band: null, focus: 'rorPeak',
        title: 'It peaks soon after',
        body: 'The cold beans soak up heat fast, so the rate jumps to about 45°F a minute.',
      },
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: rorSettings, band: null, focus: 'dryEnd',
        title: 'Then it should fall steadily',
        body: 'About 15 to 20 when drying ends, 10 at first crack and 5 at the drop, in the roasts we learned from.',
      },
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: rorSettings, band: null, focus: 'crack',
        compare: { setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 2.2, label: 'Hot drum, 75% heat', mainLabel: 'Cooler drum, 90% heat' },
        title: 'Arrive at first crack with momentum',
        body: 'Both crack near 9:00, but the one with more burner heat still has a strong rate at crack. Heat kept on late keeps the roast moving.',
      },
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: rorSettings, band: null, focus: 'drop',
        title: 'A rising rate is a warning',
        body: 'A late climb means the roast is speeding up when it should ease off. It happens in real roasts too.',
      },
    ],
    try: {
      kind: 'crack-window',
      target: CRACK_TARGET,
      batch: { first: 500, min: 500, max: 650 },
      intro: 'This batch is {batch} g. Land first crack between 8:30 and 9:30 with the rate still at 8°F a minute or more.',
      rorTarget: 8,
      referenceHeat: 0.9,
    },
  },
  {
    id: 'probe-lag',
    concept: 'reading',
    title: 'Probe lag',
    summary: 'The probe reads behind the beans. Learn how far, and how to read through it.',
    headline: 'probe',
    target: () => CRACK_TARGET,
    beats: [
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: probeSettings('charge'), band: null, focus: 'charge',
        title: 'At charge, the probe reads the drum',
        body: 'The beans go in at room temperature. The probe is still hot from the drum, so it starts high and falls toward them.',
      },
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: probeSettings('turning'), band: null, focus: 'turning',
        title: 'The turning point is where they meet',
        body: 'The beans heat up from the moment they go in. The probe falls until it reaches them, then climbs with them.',
      },
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: probeSettings('rorPeak'), band: null, focus: 'rorPeak',
        title: 'Then it runs behind',
        body: 'The probe takes about 40 seconds to catch up. While the beans climb fast, that’s over 25°F.',
      },
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: probeSettings('crack'), band: null, focus: 'crack',
        title: 'Closer by first crack',
        body: 'Still 40 seconds behind, but the climb has slowed, so it’s only about 5°F. At 388°F on the probe, the beans are near 393.',
      },
      {
        setup: ROR_ROAST, dropAfter: 2.2, settings: probeSettings('dryEnd'), band: null, focus: 'dryEnd',
        title: 'Add half the rate',
        body: 'Beans ≈ probe + half the rate of rise. When drying ends: 338 + 16 ÷ 2 ≈ 347°F. Real probes vary, so treat it as a guide.',
      },
    ],
    try: { kind: 'probe', stops: 5, heat: 0.9, batch: { first: 500, min: 400, max: 650 } },
  },
  {
    id: 'running-late',
    concept: 'pacing',
    title: 'Running late',
    summary: 'A big batch slows everything down. Learn to plan for it.',
    headline: 'crack',
    target: () => CRACK_TARGET,
    beats: [
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) },
        settings: [{ label: 'Batch', value: 500, unit: ' g' }, { label: 'Drum at start', value: 390, unit: '°F' }, { label: 'Heat', value: '75%' }],
        title: 'A typical batch cracks near 9 minutes',
        body: 'First crack is when the beans start to pop. Its timing shapes how the coffee tastes.',
      },
      {
        setup: { batch: 650, preheat: 390, heat: steady(0.75) },
        settings: [{ label: 'Batch', value: 650, unit: ' g' }, { label: 'Drum at start', value: 390, unit: '°F' }, { label: 'Heat', value: '75%' }],
        compare: { setup: { batch: 500, preheat: 390, heat: steady(0.75) }, label: '500 g', mainLabel: '650 g' },
        title: 'Add more beans and it runs late',
        body: 'Same settings, a bigger batch. First crack slips past the target.',
      },
      {
        setup: { batch: 650, preheat: 390, heat: steady(0.75) },
        settings: [{ label: 'Batch', value: 650, unit: ' g' }, { label: 'Drum at start', value: 390, unit: '°F' }, { label: 'Heat', value: '75%' }],
        compare: { setup: { batch: 500, preheat: 390, heat: steady(0.75) }, label: '500 g', mainLabel: '650 g' },
        showDip: true,
        title: 'More beans soak up more heat',
        body: 'Look at the dip after the beans go in. The bigger batch cools the drum further and climbs back slower.',
      },
      {
        setup: { batch: 650, preheat: 410, heat: steady(0.75) },
        settings: [{ label: 'Batch', value: 650, unit: ' g' }, { label: 'Drum at start', value: 410, unit: '°F' }, { label: 'Heat', value: '75%' }],
        compare: { setup: { batch: 650, preheat: 390, heat: steady(0.75) }, label: 'drum at 390°F', mainLabel: 'drum at 410°F' },
        title: 'Start the drum hotter',
        body: 'Preheat 20°F more and the big batch cracks on time again.',
      },
      {
        setup: { batch: 650, preheat: 390, heat: (m) => (m >= 2 ? 0.85 : 0.75) },
        settings: [{ label: 'Batch', value: 650, unit: ' g' }, { label: 'Drum at start', value: 390, unit: '°F' }, { label: 'Heat', value: '75% → 85% at 2:00' }],
        compare: { setup: { batch: 650, preheat: 390, heat: (m) => (m >= 6 ? 0.85 : 0.75) }, label: 'same change at 6:00', mainLabel: 'turned up at 2:00' },
        title: 'Or add heat early',
        body: 'Turning the heat up to 85% at 2:00 puts it back on target. The same change at 6:00 leaves it late.',
      },
    ],
    try: {
      kind: 'crack-window',
      target: CRACK_TARGET,
      batch: { first: 700, min: 600, max: 800 },
      intro: 'This batch is {batch} g. Set the drum and the heat so first crack lands between 8:30 and 9:30.',
    },
  },
  {
    id: 'racing-ahead',
    concept: 'pacing',
    title: 'Racing ahead',
    summary: 'A small batch in a hot drum cracks too soon. Learn to slow it down.',
    headline: 'crack',
    target: () => CRACK_TARGET,
    beats: [
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) },
        settings: [{ label: 'Batch', value: 500, unit: ' g' }, { label: 'Drum at start', value: 390, unit: '°F' }, { label: 'Heat', value: '75%' }],
        title: 'The usual settings, the usual timing',
        body: 'With 500 g, these settings bring first crack inside the target.',
      },
      {
        setup: { batch: 300, preheat: 390, heat: steady(0.75) },
        settings: [{ label: 'Batch', value: 300, unit: ' g' }, { label: 'Drum at start', value: 390, unit: '°F' }, { label: 'Heat', value: '75%' }],
        compare: { setup: { batch: 500, preheat: 390, heat: steady(0.75) }, label: '500 g', mainLabel: '300 g' },
        title: 'Fewer beans race ahead',
        body: 'Same settings, a small batch. First crack arrives almost two minutes early.',
      },
      {
        setup: { batch: 300, preheat: 390, heat: steady(0.75) },
        settings: [{ label: 'Batch', value: 300, unit: ' g' }, { label: 'Drum at start', value: 390, unit: '°F' }, { label: 'Heat', value: '75%' }],
        compare: { setup: { batch: 500, preheat: 390, heat: steady(0.75) }, label: '500 g', mainLabel: '300 g' },
        showDip: true,
        title: 'There’s less to soak up the heat',
        body: 'The dip after the beans go in is shallow, so the roast climbs fast from the start.',
      },
      {
        setup: { batch: 300, preheat: 370, heat: steady(0.75) },
        settings: [{ label: 'Batch', value: 300, unit: ' g' }, { label: 'Drum at start', value: 370, unit: '°F' }, { label: 'Heat', value: '75%' }],
        compare: { setup: { batch: 300, preheat: 390, heat: steady(0.75) }, label: 'drum at 390°F', mainLabel: 'drum at 370°F' },
        title: 'Start the drum cooler',
        body: 'Preheat 20°F less and the small batch cracks on time.',
      },
    ],
    try: {
      kind: 'crack-window',
      target: CRACK_TARGET,
      batch: { first: 300, min: 250, max: 380 },
      intro: 'This batch is only {batch} g. Set the drum and the heat so first crack lands between 8:30 and 9:30.',
    },
  },
  {
    id: 'heat-takes-time',
    concept: 'pacing',
    title: 'Heat takes time',
    summary: 'A heat change takes minutes to show. Learn to change it early, and by less.',
    headline: 'crack',
    rorCurves: true,
    target: () => CRACK_TARGET,
    beats: [
      {
        setup: slow(steady(0.75)), settings: heatSettings('75%', '–'),
        title: 'This roast is running late',
        body: 'The drum started about 20°F too cool. Left at 75% heat, first crack comes at 10:45.',
      },
      {
        setup: slow((m) => (m >= 2 ? 1 : 0.75)), settings: heatSettings('75 → 100%', '2:00'),
        compare: { setup: slow(steady(0.75)), label: 'left at 75%', mainLabel: 'up to 100% at 2:00' },
        title: 'Turn it up, and wait',
        body: 'Thirty seconds later the rate has barely moved. It takes about two minutes to rise 2°F a minute, and keeps building after that.',
      },
      {
        setup: slow((m) => (m >= 6 ? 1 : 0.75)), settings: heatSettings('75 → 100%', '6:00'),
        compare: { setup: slow((m) => (m >= 2 ? 1 : 0.75)), label: 'at 2:00', mainLabel: 'at 6:00' },
        title: 'Wait to see it, and it’s too late',
        body: 'The same change at 6:00 still leaves it late: first crack at 9:34, even at full heat.',
      },
      {
        setup: slow(steady(1)), settings: heatSettings('100%', '0:00'),
        compare: { setup: slow(steady(0.75)), label: 'left at 75%', mainLabel: '100% from the start' },
        title: 'All the way up, and it races',
        body: 'Full heat from the start overshoots: first crack at 8:09. By the time it shows, it’s too late to undo.',
      },
      {
        setup: slow(steady(0.9)), settings: heatSettings('90%', '0:00'),
        compare: { setup: slow(steady(1)), label: '100%', mainLabel: '90%' },
        title: 'Small and early',
        body: 'A smaller change, made early, lands on time. Then give it two minutes before you judge it.',
      },
    ],
    try: {
      kind: 'crack-window',
      target: CRACK_TARGET,
      batch: { first: 500, min: 450, max: 600 },
      intro: 'This {batch} g batch’s drum started too cool, and it’s locked. Use the heat to land first crack between 8:30 and 9:30.',
      lockedDrum: { crackAt: 10.75 },
    },
  },
  {
    id: 'airflow',
    concept: 'pacing',
    title: 'Airflow',
    summary: 'Roasters raise the air in steps. Learn when and why, and why to test it on your roaster.',
    headline: 'air',
    target: () => ({ from: 0, to: 0 }),
    beats: [
      logStep(LESSON_LOG, 0.75, 'Air runs through the whole roast',
        'A fan pulls hot air through the drum. It carries heat to the beans and smoke out. This logged roast started at 30%.'),
      logStep(LESSON_LOG, LESSON_LOG.air[1][0] + 0.1, 'Up a step as drying ends',
        'Here it went to 40% as drying ended, with the burner left alone. In most of the logged roasts, the first step came right around then.'),
      logStep(LESSON_LOG, LESSON_LOG.events.firstCrack + 0.15, 'And again at first crack',
        'Cracking beans give off smoke and chaff, and more air clears them out. Most of the logged roasts raised the air within a minute of first crack.'),
      logStep(LESSON_LOG, LESSON_LOG.events.drop, 'Most finished at 50%',
        'This one did, like most roasts in the logs. Some went on to 60% near the end.'),
      logStep(LESSON_LOG, LESSON_LOG.events.drop, 'What it does to the pace depends on the roaster',
        'More air cools some drums and carries more heat in others. Change only the air, then watch the rate of rise.'),
    ],
    try: {
      kind: 'quiz',
      log: QUIZ_LOG,
      intro: `Another roast from the same logs: ${QUIZ_LOG.batch} g at a steady ${QUIZ_LOG.power[0][1]}% burner. Five questions, about this roast and air in general.`,
      questions: [
        {
          prompt: 'When did this roaster first raise the air?',
          options: [`${clock(QUIZ_LOG.air[1][0])}, as drying ended`, 'At charge', `${clock(QUIZ_LOG.air[2][0])}, at first crack`, 'Never'],
          right: `The first step up is at ${clock(QUIZ_LOG.air[1][0])}, as drying ended, like most roasts in the logs.`,
          wrong: `The first step up is at ${clock(QUIZ_LOG.air[1][0])}, as drying ended. The one at ${clock(QUIZ_LOG.air[2][0])} is the second.`,
        },
        {
          prompt: 'What was the air at the drop?',
          options: [`${stepAt(QUIZ_LOG.air, QUIZ_LOG.events.drop)}%`, '50%', '40%', '30%'],
          right: `It went to ${stepAt(QUIZ_LOG.air, QUIZ_LOG.events.drop)}% at ${clock(QUIZ_LOG.air[3][0])}, just before the drop. Some roasts in the logs ended at 60% too.`,
          wrong: `It went to ${stepAt(QUIZ_LOG.air, QUIZ_LOG.events.drop)}% at ${clock(QUIZ_LOG.air[3][0])}, just before the drop at ${clock(QUIZ_LOG.events.drop)}.`,
        },
        {
          prompt: 'Why do roasters add air around first crack?',
          options: ['To clear the smoke and chaff', 'To make the cracks easier to hear', 'To finish drying the beans', 'To push the probe reading up'],
          right: 'Cracking beans give off smoke and chaff. More air carries them out of the drum.',
          wrong: 'It’s to clear the smoke and chaff the cracking beans give off. More air carries them out of the drum.',
        },
        {
          prompt: 'You add 10% air on your own roaster. What happens to the pace?',
          options: ['It depends on the roaster', 'It always slows down', 'It always speeds up', 'Nothing changes'],
          right: 'More air cools some drums and carries more heat in others. Try it on yours and watch the rate of rise.',
          wrong: 'It depends on the roaster: more air cools some drums and carries more heat in others. Try it on yours and watch the rate of rise.',
        },
        {
          prompt: 'You raise the air and the burner together, and the rate of rise jumps. What did it?',
          options: ['Can’t tell from this', 'The air', 'The burner', 'Both, equally'],
          right: 'Two changes at once can’t be pulled apart. Change one thing, wait, and watch.',
          wrong: 'You can’t tell: two changes at once can’t be pulled apart. Change one thing, wait, and watch.',
        },
      ],
    },
  },
  {
    id: 'when-to-drop',
    concept: 'finishing',
    title: 'When to drop',
    summary: 'First crack starts the clock. Learn when to end the roast.',
    headline: 'development',
    target: (first) => ({ from: (first.crack ?? 9) + DEVELOPMENT_TARGET.from, to: (first.crack ?? 9) + DEVELOPMENT_TARGET.to }),
    beats: [
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 0.1,
        settings: dropSettings,
        title: 'First crack starts the clock',
        body: 'After the first pops, the beans keep changing. How long you wait before dropping them shapes the flavor.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 0.75,
        settings: dropSettings,
        title: 'Too soon for this roast',
        body: 'Stop this one this early and it can taste grassy and sour. Light-roast specialists drop sooner on purpose, but build the whole roast around it.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 3.5,
        settings: dropSettings,
        title: 'Wait too long and it goes darker',
        body: 'Keep going and the bright, fruity flavors fade into roasty ones. For this roast, that’s too far.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 2,
        settings: dropSettings,
        title: 'Here, aim for 1½ to 2½ minutes',
        body: 'That’s where most roasts in the logs dropped: about 2¼ minutes after first crack.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 2,
        settings: dropSettings,
        title: 'Or about a fifth of the roast',
        body: 'Some roasters count this time as a share of the whole roast instead. In our data, most roasts spent 18 to 24% of their time after first crack.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 2,
        settings: dropSettings,
        title: 'The clock is only a guide',
        body: 'Roasters also listen as the pops slow, smell for sweetness, and watch the beans darken.',
      },
    ],
    try: {
      kind: 'drop',
      development: DEVELOPMENT_TARGET,
      batch: { first: 500, min: 400, max: 650 },
    },
  },
  {
    id: 'roast-levels',
    concept: 'finishing',
    title: 'Roast levels',
    summary: 'City, City+, Full City: the same beans, stopped at different points.',
    headline: 'development',
    target: (first) => ({ from: (first.crack ?? 9) + ROAST_LEVELS[0].development.from, to: (first.crack ?? 9) + ROAST_LEVELS[ROAST_LEVELS.length - 1].development.to }),
    beats: [
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 0.1,
        settings: dropSettings, band: null,
        title: 'The level is where you stop',
        body: 'The same beans can end light or dark. Roasters name the levels by how far past first crack they go.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 1.75,
        settings: dropSettings, band: ROAST_LEVELS[0].development,
        title: 'City: as first crack winds down',
        body: 'About 1½ to 2 minutes after it starts. Bright, with the bean’s origin up front.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 2.25,
        settings: dropSettings, band: ROAST_LEVELS[1].development,
        title: 'City+: a little past it',
        body: 'About 2 to 2½ minutes after. Sweeter and rounder, still bright.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 1,
        settings: dropSettings, band: null,
        title: 'Lighter is a style too',
        body: 'Many modern roasters stop sooner than City, for clarity and bright acidity. Done well, the whole roast is built for it, not just an early drop.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 2.25,
        settings: dropSettings, band: null,
        title: 'Darker is a style',
        body: 'Full City stops just before second crack. Darker roasts go into it, trading brightness for body and chocolate.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 2.25,
        settings: dropSettings, band: null,
        title: 'You’ll practice City and City+',
        body: 'Our roast data covers these two. It has few lighter roasts and none into second crack, so those stay off the chart.',
      },
    ],
    try: {
      kind: 'drop',
      development: DEVELOPMENT_TARGET,
      batch: { first: 500, min: 400, max: 650 },
      levels: ROAST_LEVELS,
    },
  },
  {
    id: 'dont-stall',
    concept: 'finishing',
    title: 'Don’t let it stall',
    summary: 'Cut the heat too far after first crack and the roast stops climbing. Learn to keep it moving.',
    headline: 'ror',
    target: () => CRACK_TARGET,
    beats: [
      {
        setup: ROR_ROAST, dropAfter: STALL_DROP, settings: stallSettings('90%'), band: null, focus: 'crack',
        title: 'After first crack, the rate keeps easing',
        body: 'At steady heat it’s about 9°F a minute at first crack and 5 by the drop. The beans keep climbing.',
      },
      {
        setup: { ...ROR_ROAST, heat: heatAround([[0, 0.3]]) }, dropAfter: STALL_DROP, settings: stallSettings('90% → 30%'), band: null, focus: 'drop',
        compare: { setup: ROR_ROAST, dropAfter: STALL_DROP, label: 'Steady 90%', mainLabel: 'Cut to 30% at crack' },
        title: 'Cut too far and it stalls',
        body: 'Drop the heat to 30% at first crack and, two minutes later, the rate is down to zero. The beans stop climbing.',
      },
      {
        setup: { ...ROR_ROAST, heat: heatAround([[0, 0]]) }, dropAfter: STALL_DROP, settings: stallSettings('90% → off'), band: null, focus: 'drop',
        compare: { setup: ROR_ROAST, dropAfter: STALL_DROP, label: 'Steady 90%', mainLabel: 'Heat off at crack' },
        title: 'Below zero, it crashes',
        body: 'Turn the heat off and the temperature falls back. Roasters blame stalls and crashes for flat, baked-tasting coffee.',
      },
      {
        setup: { ...ROR_ROAST, heat: heatAround([[-0.5, 0.3], [0, 0.9]]) }, dropAfter: STALL_DROP, settings: stallSettings('30% → 90%'), band: null, focus: 'drop',
        compare: { setup: { ...ROR_ROAST, heat: heatAround([[-0.5, 0.3], [1, 0.9]]) }, dropAfter: STALL_DROP, label: 'A minute later', mainLabel: 'Right at crack' },
        title: 'Heat takes a minute to act',
        body: 'Both cut to 30% just before crack, then go back to 90%. At crack, the rate holds. A minute later, it sinks to about 1 first.',
      },
      {
        setup: { ...ROR_ROAST, heat: heatAround([[0, 0.75]]) }, dropAfter: STALL_DROP, settings: stallSettings('90% → 75%'), band: null, focus: 'drop',
        title: 'Ease off, don’t cut',
        body: 'The logged roasts kept the burner at 70% or more, and none stalled. Nearly all still rose 2°F a minute or more at the drop.',
      },
    ],
    try: { kind: 'stall', heat: 0.9, cutTo: 0.3, cutBefore: 0.5, dropAfter: STALL_DROP, floor: 2, batch: { first: 500, min: 450, max: 550 } },
  },
];

export const drillById = (id: string) => DRILLS.find((d) => d.id === id);

// The drills under each concept, in course order. Concepts with no drills yet are left out.
export const drillsByConcept = () =>
  CONCEPTS.map((concept) => ({ concept, drills: DRILLS.filter((d) => d.concept === concept.id) }))
    .filter((group) => group.drills.length > 0);

// Lesson roasts, computed once per drill.
const lessonRuns = new Map<string, { main: Run[]; compare: (Run | null)[] }>();
export function runsFor(drill: Drill) {
  let runs = lessonRuns.get(drill.id);
  if (!runs) {
    runs = {
      main: drill.beats.map((b) => (b.log ? logRun(b.log) : simulate(b.setup, b.dropAfter ?? 0.25))),
      compare: drill.beats.map((b) => (b.compare ? simulate(b.compare.setup, b.compare.dropAfter ?? 0.25) : null)),
    };
    lessonRuns.set(drill.id, runs);
  }
  return runs;
}
