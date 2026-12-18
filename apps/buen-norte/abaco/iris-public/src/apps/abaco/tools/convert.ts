import { convert, factor, symbols, units, type Magnitude, type UnitId } from '../core/units';
import { eq, row, type Field, type Tool } from './types';

const start: Record<Magnitude, [string, string, number]> = {
  length: ['km', 'mi', 10], mass: ['kg', 'lb', 70], temperature: ['C', 'F', 25], surface: ['m2', 'ft2', 100], capacity: ['l', 'gal', 10], pressure: ['bar', 'psi', 2], energy: ['kWh', 'MJ', 1], speed: ['kmh', 'mph', 100],
};
// How each pair of temperatures is worked out, with x as the starting figure.
const heat: Record<string, string> = {
  CF: 'x * frac{9}{5} + 32', FC: '( x - 32 ) * frac{5}{9}', CK: 'x + «273.15»', KC: 'x - «273.15»', FK: '( x + «459.67» ) * frac{5}{9}', KF: 'x * frac{9}{5} - «459.67»',
  CR: '( x + «273.15» ) * frac{9}{5}', RC: 'x * frac{5}{9} - «273.15»', FR: 'x + «459.67»', RF: 'x - «459.67»', KR: 'x * frac{9}{5}', RK: 'x * frac{5}{9}',
};

const make = (kind: Magnitude): Tool => {
  const ids = Object.keys(units[kind]) as UnitId[], [from, to, value] = start[kind];
  const pick = (id: string, label: Field['label'], v: string): Field => ({ id, kind: 'select', label, value: v, options: ids.map((u) => ({ id: u, unit: u })) });
  return {
    id: `${{ surface: 'area', capacity: 'volume' }[kind as string] ?? kind}-converter`, category: 'convert',
    fields: [{ id: 'value', kind: 'number', label: 'value', sym: 'x', value, rule: kind === 'temperature' ? 'any' : 'nonneg' }, pick('from', 'from', from), pick('to', 'to', to)],
    formula: { '': kind === 'temperature' ? ['F = C * frac{9}{5} + 32', 'K = C + «273.15»'] : ['y = x * k'] },
    compute(c) {
      const x = c.num('value'), a = c.str('from') as UnitId, b = c.str('to') as UnitId, y = convert(kind, x, a, b), { q, n } = c.f;
      const step = a === b ? `«${n(x)}» " ${symbols[a]}" = «${n(y)}» " ${symbols[b]}"`
        : kind === 'temperature' ? `${heat[a + b]!.replace(/«([\d.]+)»/g, (_, k: string) => `«${n(Number(k))}»`).replace('x', q(x))} ${eq(c, y, symbols[b])}`
        : '';
      const k = kind === 'temperature' ? 0 : factor(kind, a, b);
      return {
        main: { ...row(c, 'result', y, symbols[b]) },
        steps: step ? [step] : [`1 " ${symbols[a]}" ${eq(c, k, symbols[b])}`, `${q(x)} * «${n(k)}» ${eq(c, y, symbols[b])}`],
        table: { caption: 'allUnits', head: [c.l('unit'), c.l('value')], rows: ids.map((u) => [c.u(u), `${n(convert(kind, x, a, u))} ${symbols[u]}`]) },
      };
    },
  };
};
export const converters = (Object.keys(units) as Magnitude[]).map(make);
