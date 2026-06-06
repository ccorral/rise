export interface BrowningState {
  index: number;
  agtron: number;
  label: string;
  hex: string;
  lightHex: string;  // lighter edge for split-bean unevenness display
  darkHex: string;   // darker edge for split-bean unevenness display
}

const LEVELS = [
  { maxIndex: 0.03, agtron: 0,   label: 'Green',      hex: '#4a5c3a' },
  { maxIndex: 0.10, agtron: 0,   label: 'Yellow',     hex: '#d4b896' },
  { maxIndex: 0.20, agtron: 95,  label: 'Cinnamon',   hex: '#c8824e' },
  { maxIndex: 0.35, agtron: 75,  label: 'Light City', hex: '#a05530' },
  { maxIndex: 0.50, agtron: 60,  label: 'City',       hex: '#7b3f1e' },
  { maxIndex: 0.65, agtron: 48,  label: 'Full City',  hex: '#5c2a0e' },
  { maxIndex: Infinity, agtron: 35, label: 'Dark',    hex: '#3a1a07' },
] as const;

export function browningRate(beanTempF: number): number {
  const T = (beanTempF - 32) * (5 / 9);
  if (T < 150) return 0;
  return Math.pow((T - 150) / 100, 2.5) * 0.001;
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

function shiftColor(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + amount, g + amount, b + amount);
}

export function getBrowningState(index: number, variance: number): BrowningState {
  const level = LEVELS.find((l) => index <= l.maxIndex) ?? LEVELS[LEVELS.length - 1];

  // variance 0-1 → shift ±lightness by up to 40 RGB points
  const shift = Math.round(variance * 40);

  return {
    index,
    agtron: level.agtron,
    label: level.label,
    hex: level.hex,
    lightHex: shiftColor(level.hex, shift),
    darkHex: shiftColor(level.hex, -shift),
  };
}
