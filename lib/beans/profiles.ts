export interface BeanProfile {
  id: string;
  name: string;
  region: string;
  processing: 'Washed' | 'Natural' | 'Honey' | 'Wet-Hulled';
  description: string;

  characteristics: {
    density: number;       // g/cm³
    moisture: number;      // % initial
    heatCapacity: number;  // J/kg·K (higher = slower to heat)
  };

  roastMetrics: {
    dryEnd: { mean: number; stdDev: number };         // minutes
    firstCrack: {
      time: { mean: number; stdDev: number };          // minutes
      temp: { mean: number; stdDev: number };          // °F
    };
    ror: {
      atDryEnd: { mean: number; stdDev: number };      // °F/min
      atFirstCrack: { mean: number; stdDev: number };
    };
  };

  flavorProfile: {
    light: string[];
    medium: string[];
  };
}

export const BEAN_PROFILES: BeanProfile[] = [
  {
    id: 'eth_yirgacheffe_washed',
    name: 'Ethiopia Yirgacheffe',
    region: 'Africa',
    processing: 'Washed',
    description: 'Delicate and tea-like with bright floral aromas. Requires gentle heat to preserve complexity.',
    characteristics: { density: 0.82, moisture: 12.0, heatCapacity: 1210 },
    roastMetrics: {
      dryEnd: { mean: 3.5, stdDev: 0.3 },
      firstCrack: { time: { mean: 11.3, stdDev: 0.5 }, temp: { mean: 388, stdDev: 5 } },
      ror: { atDryEnd: { mean: 8.2, stdDev: 1.1 }, atFirstCrack: { mean: 12.5, stdDev: 2.0 } },
    },
    flavorProfile: {
      light: ['floral', 'jasmine', 'bright citrus'],
      medium: ['stone fruit', 'tea-like', 'bergamot'],
    },
  },
  {
    id: 'ken_natural',
    name: 'Kenya Natural',
    region: 'Africa',
    processing: 'Natural',
    description: 'Bold and fruit-forward. Higher moisture content demands careful drying phase management.',
    characteristics: { density: 0.79, moisture: 13.5, heatCapacity: 1240 },
    roastMetrics: {
      dryEnd: { mean: 3.8, stdDev: 0.4 },
      firstCrack: { time: { mean: 11.8, stdDev: 0.6 }, temp: { mean: 390, stdDev: 6 } },
      ror: { atDryEnd: { mean: 7.8, stdDev: 1.2 }, atFirstCrack: { mean: 11.8, stdDev: 1.8 } },
    },
    flavorProfile: {
      light: ['blueberry', 'tropical fruit', 'wine-like'],
      medium: ['dark cherry', 'chocolate', 'full body'],
    },
  },
  {
    id: 'col_washed',
    name: 'Colombia Huila',
    region: 'Latin America',
    processing: 'Washed',
    description: 'Well-balanced and forgiving. Great bean for learning — responds predictably to control changes.',
    characteristics: { density: 0.84, moisture: 11.5, heatCapacity: 1195 },
    roastMetrics: {
      dryEnd: { mean: 3.4, stdDev: 0.25 },
      firstCrack: { time: { mean: 11.0, stdDev: 0.4 }, temp: { mean: 386, stdDev: 4 } },
      ror: { atDryEnd: { mean: 8.5, stdDev: 1.0 }, atFirstCrack: { mean: 12.8, stdDev: 1.5 } },
    },
    flavorProfile: {
      light: ['red apple', 'caramel', 'mild citrus'],
      medium: ['chocolate', 'nutty', 'balanced'],
    },
  },
  {
    id: 'bra_natural',
    name: 'Brazil Cerrado',
    region: 'Latin America',
    processing: 'Natural',
    description: 'Low-grown, dense, and forgiving. Naturally low acidity — suited for medium to full city roasts.',
    characteristics: { density: 0.86, moisture: 11.0, heatCapacity: 1180 },
    roastMetrics: {
      dryEnd: { mean: 3.2, stdDev: 0.2 },
      firstCrack: { time: { mean: 10.5, stdDev: 0.4 }, temp: { mean: 384, stdDev: 4 } },
      ror: { atDryEnd: { mean: 9.0, stdDev: 0.9 }, atFirstCrack: { mean: 13.2, stdDev: 1.4 } },
    },
    flavorProfile: {
      light: ['peanut', 'sweet grain', 'milk chocolate'],
      medium: ['dark chocolate', 'walnut', 'low acidity'],
    },
  },
  {
    id: 'cri_honey',
    name: 'Costa Rica Honey',
    region: 'Latin America',
    processing: 'Honey',
    description: 'Honey-processed with residual mucilage — sweeter than washed, less fruit-forward than natural.',
    characteristics: { density: 0.81, moisture: 12.5, heatCapacity: 1220 },
    roastMetrics: {
      dryEnd: { mean: 3.6, stdDev: 0.3 },
      firstCrack: { time: { mean: 11.5, stdDev: 0.5 }, temp: { mean: 389, stdDev: 5 } },
      ror: { atDryEnd: { mean: 8.0, stdDev: 1.1 }, atFirstCrack: { mean: 12.2, stdDev: 1.7 } },
    },
    flavorProfile: {
      light: ['peach', 'honey', 'apricot'],
      medium: ['caramel', 'brown sugar', 'mild fruit'],
    },
  },
  {
    id: 'sum_wet_hulled',
    name: 'Sumatra Mandheling',
    region: 'Asia-Pacific',
    processing: 'Wet-Hulled',
    description: 'Wet-hulled processing creates high moisture and earthy complexity. Needs aggressive early heat.',
    characteristics: { density: 0.77, moisture: 14.0, heatCapacity: 1260 },
    roastMetrics: {
      dryEnd: { mean: 4.1, stdDev: 0.5 },
      firstCrack: { time: { mean: 12.2, stdDev: 0.7 }, temp: { mean: 392, stdDev: 7 } },
      ror: { atDryEnd: { mean: 7.2, stdDev: 1.3 }, atFirstCrack: { mean: 11.0, stdDev: 2.0 } },
    },
    flavorProfile: {
      light: ['cedar', 'herb', 'earthy'],
      medium: ['dark chocolate', 'tobacco', 'full body'],
    },
  },
];

export function getBeanById(id: string): BeanProfile | undefined {
  return BEAN_PROFILES.find((b) => b.id === id);
}
