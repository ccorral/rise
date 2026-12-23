// The drills, in the order they're meant to be taken. Every curve comes from the
// calibrated model, so changing a setup here changes what the lesson shows.

import { simulate, type Run, type Setup } from './sim';

export type Window = { from: number; to: number }; // minutes

// One lesson step: a whole roast. Swiping morphs the line from one step's roast to the next.
// A number shown under the chart. Numbers glide between steps as you swipe.
export type Setting = { label: string; value: number | string; unit?: string; clock?: boolean };

export type Beat = {
  setup: Setup;
  dropAfter?: number; // minutes after first crack the roast ends; default: just after crack
  settings: Setting[] | ((run: Run) => Setting[]); // a function reads them off the simulated roast
  compare?: { setup: Setup; dropAfter?: number; label: string; mainLabel: string };
  showDip?: boolean;
  title: string;
  body: string;
};

export type CrackWindowTry = {
  kind: 'crack-window';
  target: Window;
  batch: { first: number; min: number; max: number };
  intro: string; // what the try asks, with {batch} replaced
};

export type DropTry = {
  kind: 'drop';
  development: Window; // minutes after first crack
  batch: { first: number; min: number; max: number };
};

// What a drill teaches. The home screen groups drills under these, in this order.
export type Concept = { id: string; title: string; summary: string };

export const CONCEPTS = [
  { id: 'pacing', title: 'Pacing to first crack', summary: 'Batch size changes how fast a roast runs. Set the drum and the heat so first crack lands on time.' },
  { id: 'finishing', title: 'Finishing the roast', summary: 'What happens after first crack, and when to end the roast.' },
] as const satisfies readonly Concept[];

export type ConceptId = (typeof CONCEPTS)[number]['id'];

export type Drill = {
  id: string;
  concept: ConceptId;
  title: string;
  summary: string;
  headline: 'crack' | 'development';
  target: (first: Run) => Window; // the band drawn in the lesson
  beats: Beat[];
  try: CrackWindowTry | DropTry;
};

const steady = (heat: number) => () => heat;

// For the drop lesson: when it cracked, how long since, and how hot the beans got.
const dropSettings = (run: Run): Setting[] => {
  const end = run.points[run.points.length - 1];
  return [
    { label: 'First crack', value: run.crack ?? 0, clock: true },
    { label: 'Since crack', value: end.minute - (run.crack ?? end.minute), clock: true },
    { label: 'Beans at', value: Math.round(end.temp), unit: '°F' },
  ];
};
export const CRACK_TARGET: Window = { from: 8.5, to: 9.5 };
export const DEVELOPMENT_TARGET: Window = { from: 1.5, to: 2.5 };

export const DRILLS: Drill[] = [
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
        title: 'Drop too soon and it tastes raw',
        body: 'Cut it short and the coffee can taste grassy and sour.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 3.5,
        settings: dropSettings,
        title: 'Wait too long and it turns flat',
        body: 'Keep going and the sweetness fades. The coffee tastes roasty and dull.',
      },
      {
        setup: { batch: 500, preheat: 390, heat: steady(0.75) }, dropAfter: 2,
        settings: dropSettings,
        title: 'Aim for 1½ to 2½ minutes',
        body: 'That’s where most roasters in our data dropped: about 2¼ minutes after first crack.',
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
      main: drill.beats.map((b) => simulate(b.setup, b.dropAfter ?? 0.25)),
      compare: drill.beats.map((b) => (b.compare ? simulate(b.compare.setup, b.compare.dropAfter ?? 0.25) : null)),
    };
    lessonRuns.set(drill.id, runs);
  }
  return runs;
}
