import { CalcError } from './errors';
import { clean, finite } from './number';

// Exact by definition wherever the unit has an exact definition (inch, pound,
// gallon…). kPa, kWh and similar follow from them.
const inch = 0.0254, foot = 0.3048, mile = 1609.344, pound = 0.45359237, g = 9.80665;
const usGal = 231 * inch ** 3 * 1000, ukGal = 4.54609;

export const units = {
  length: { nm: 1e-9, um: 1e-6, mm: 1e-3, cm: 1e-2, m: 1, km: 1e3, in: inch, ft: foot, yd: 0.9144, mi: mile, nmi: 1852 },
  mass: { mg: 1e-6, g: 1e-3, kg: 1, t: 1e3, oz: pound / 16, lb: pound, st: pound * 14, ust: pound * 2000, ukt: pound * 2240 },
  temperature: { C: 1, F: 1, K: 1, R: 1 },
  surface: { mm2: 1e-6, cm2: 1e-4, m2: 1, ha: 1e4, km2: 1e6, in2: 0.00064516, ft2: 0.09290304, yd2: 0.83612736, ac: 4046.8564224, mi2: 2589988.110336 },
  capacity: { ml: 1e-3, cl: 1e-2, l: 1, m3: 1e3, cm3: 1e-3, tsp: usGal / 768, tbsp: usGal / 256, floz: usGal / 128, cup: usGal / 16, pt: usGal / 8, qt: usGal / 4, gal: usGal, ukfloz: ukGal / 160, ukpt: ukGal / 8, ukgal: ukGal, in3: 0.016387064, ft3: 28.316846592 },
  pressure: { Pa: 1, hPa: 100, kPa: 1e3, MPa: 1e6, mbar: 100, bar: 1e5, atm: 101325, mmHg: 133.322387415, inHg: 3386.389, psi: (pound * g) / inch ** 2 },
  energy: { J: 1, kJ: 1e3, MJ: 1e6, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3.6e6, BTU: 1055.05585262, ftlb: pound * g * foot, eV: 1.602176634e-19 },
  speed: { mps: 1, kmh: 1 / 3.6, mph: mile / 3600, fps: foot, kn: 1852 / 3600 },
} as const;

export type Magnitude = keyof typeof units;
export type UnitId = { [M in Magnitude]: keyof (typeof units)[M] }[Magnitude];

/** International symbols: the same in every language. */
export const symbols: Record<UnitId, string> = {
  nm: 'nm', um: 'µm', mm: 'mm', cm: 'cm', m: 'm', km: 'km', in: 'in', ft: 'ft', yd: 'yd', mi: 'mi', nmi: 'nmi',
  mg: 'mg', g: 'g', kg: 'kg', t: 't', oz: 'oz', lb: 'lb', st: 'st', ust: 'sh tn', ukt: 'long tn',
  C: '°C', F: '°F', K: 'K', R: '°R',
  mm2: 'mm²', cm2: 'cm²', m2: 'm²', ha: 'ha', km2: 'km²', in2: 'in²', ft2: 'ft²', yd2: 'yd²', ac: 'ac', mi2: 'mi²',
  ml: 'ml', cl: 'cl', l: 'l', m3: 'm³', cm3: 'cm³', tsp: 'tsp', tbsp: 'tbsp', floz: 'fl oz', cup: 'cup', pt: 'pt', qt: 'qt', gal: 'gal', ukfloz: 'imp fl oz', ukpt: 'imp pt', ukgal: 'imp gal', in3: 'in³', ft3: 'ft³',
  Pa: 'Pa', hPa: 'hPa', kPa: 'kPa', MPa: 'MPa', mbar: 'mbar', bar: 'bar', atm: 'atm', mmHg: 'mmHg', inHg: 'inHg', psi: 'psi',
  J: 'J', kJ: 'kJ', MJ: 'MJ', cal: 'cal', kcal: 'kcal', Wh: 'Wh', kWh: 'kWh', BTU: 'BTU', ftlb: 'ft·lbf', eV: 'eV',
  mps: 'm/s', kmh: 'km/h', mph: 'mph', fps: 'ft/s', kn: 'kn',
};

const toKelvin: Record<string, (x: number) => number> = { K: (x) => x, C: (x) => x + 273.15, F: (x) => ((x + 459.67) * 5) / 9, R: (x) => (x * 5) / 9 };
const direct: Record<string, (x: number) => number> = {
  CF: (x) => (x * 9) / 5 + 32, FC: (x) => ((x - 32) * 5) / 9, CK: (x) => x + 273.15, KC: (x) => x - 273.15,
  FK: (x) => ((x + 459.67) * 5) / 9, KF: (x) => (x * 9) / 5 - 459.67, CR: (x) => ((x + 273.15) * 9) / 5, RC: (x) => (x * 5) / 9 - 273.15,
  FR: (x) => x + 459.67, RF: (x) => x - 459.67, KR: (x) => (x * 9) / 5, RK: (x) => (x * 5) / 9,
};

/** How many `to` make one `from`. */
export const factor = (kind: Exclude<Magnitude, 'temperature'>, from: string, to: string): number => {
  const table = units[kind] as Record<string, number>;
  return clean(table[from]! / table[to]!);
};

export function convert(kind: Magnitude, x: number, from: string, to: string): number {
  if (kind === 'temperature') {
    if (toKelvin[from]!(x) < -1e-9) throw new CalcError('absolute', 'value');
    return from === to ? x : finite(clean(direct[from + to]!(x)));
  }
  if (x < 0) throw new CalcError('negative', 'value');
  if (from === to) return x;
  const table = units[kind] as Record<string, number>;
  return finite(clean((x * table[from]!) / table[to]!));
}
