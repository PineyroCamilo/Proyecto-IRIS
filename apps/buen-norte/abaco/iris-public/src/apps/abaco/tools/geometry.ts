import { CalcError } from '../core/errors';
import { areas, hypotenuse, leg, volumes } from '../core/geometry';
import { convert } from '../core/units';
import { areaFigure, rightTriangle, volumeFigure } from './figures';
import { eq, row, type Context, type Field, type Tool } from './types';

const lengths = ['mm', 'cm', 'm', 'km', 'in', 'ft', 'yd'].map((id) => ({ id, unit: id }));
const unit: Field = { id: 'unit', kind: 'select', label: 'unit', value: 'cm', options: lengths };
const side = (id: string, label: Field['label'], value: number, modes: string[], sym = id): Field => ({ id, kind: 'number', label, sym, value, modes, rule: 'positive', length: true });

/** Reads the fields of the chosen figure: values to compute, captions to draw. */
function read(c: Context, fields: readonly Field[]) {
  const v: Record<string, number> = {}, t: Record<string, string> = {}, u = c.str('unit');
  for (const f of fields) {
    if (f.kind !== 'number' || !f.modes!.includes(c.mode)) continue;
    const key = f.sym!.replace('theta', 'angle');
    const x = (v[key] = c.num(f.id));
    if (key === 'n' && (x < 3 || x > 1000)) throw new CalcError('sides', f.id);
    if (key === 'angle' && x > 360) throw new CalcError('angle', f.id);
    t[key] = key === 'angle' ? `θ = ${c.f.n(x)}°` : key === 'n' ? `n = ${c.f.n(x)}` : `${key} = ${c.f.n(x)} ${u}`;
  }
  return { v, t, u };
}
/** Puts the figures in place of the letters. */
const fillIn = (c: Context, source: string, v: Record<string, number>) => source.replace(/[a-zA-Z]+/g, (k) => (k === 'theta' ? c.f.q(v.angle!) : k in v && k.length === 1 ? c.f.q(v[k]!) : k));

type Fn = (v: never) => { area?: number; volume?: number; perimeter?: number; surface?: number };
const areaFields: Field[] = [
  side('side', 'side', 6, ['square', 'polygon'], 'a'), side('base', 'base', 8, ['rectangle', 'triangle', 'parallelogram'], 'b'), side('height', 'height', 5, ['rectangle', 'triangle', 'parallelogram', 'trapezoid'], 'h'),
  side('s1', 'sideA', 5, ['triangle3'], 'a'), side('s2', 'sideB', 6, ['triangle3'], 'b'), side('s3', 'sideC', 7, ['triangle3'], 'c'),
  side('b1', 'longBase', 9, ['trapezoid'], 'a'), side('b2', 'shortBase', 5, ['trapezoid'], 'b'),
  side('d1', 'longDiagonal', 10, ['rhombus'], 'D'), side('d2', 'shortDiagonal', 6, ['rhombus'], 'd'),
  side('radius', 'radius', 5, ['circle', 'sector'], 'r'), side('x1', 'semiMajor', 7, ['ellipse'], 'a'), side('x2', 'semiMinor', 4, ['ellipse'], 'b'),
  { id: 'sides', kind: 'number', label: 'sidesCount', sym: 'n', value: 6, modes: ['polygon'], rule: 'positive', int: true },
  { id: 'angle', kind: 'number', label: 'angle', sym: 'theta', suffix: '°', value: 90, modes: ['sector'], rule: 'positive' },
  unit,
];
const areaFormula: Record<string, string[]> = {
  square: ['A = a^2', 'P = 4 * a'], rectangle: ['A = b * h', 'P = 2 * ( b + h )'], triangle: ['A = frac{b * h}{2}'],
  triangle3: ['A = sqrt{m * ( m - a ) * ( m - b ) * ( m - c )}', 'm = frac{a + b + c}{2}'], parallelogram: ['A = b * h'], trapezoid: ['A = frac{( a + b ) * h}{2}'],
  rhombus: ['A = frac{D * d}{2}'], polygon: ['A = frac{n * a^2}{4 * tan ( 180 ° / n )}', 'P = n * a'], circle: ['A = pi * r^2', 'P = 2 * pi * r'], sector: ['A = pi * r^2 * frac{theta}{360}'], ellipse: ['A = pi * a * b'],
};
export const area: Tool = {
  id: 'area', category: 'geometry', modesAs: 'menu', modesLabel: 'figure',
  modes: [{ id: 'rectangle', label: 'rectangle' }, { id: 'square', label: 'square' }, { id: 'triangle', label: 'triangle' }, { id: 'triangle3', label: 'triangle3' }, { id: 'circle', label: 'circle' }, { id: 'sector', label: 'sector' }, { id: 'trapezoid', label: 'trapezoid' }, { id: 'parallelogram', label: 'parallelogram' }, { id: 'rhombus', label: 'rhombus' }, { id: 'ellipse', label: 'ellipse' }, { id: 'polygon', label: 'polygon' }],
  fields: areaFields, formula: areaFormula,
  compute(c) {
    const { v, t, u } = read(c, areaFields), r = (areas[c.mode as keyof typeof areas] as Fn)(v as never), m = c.mode;
    const steps = m === 'triangle3'
      ? [fillIn(c, 'm = frac{a + b + c}{2}', v) + eq(c, r.perimeter! / 2), `A = ${fillIn(c, 'sqrt{m * ( m - a ) * ( m - b ) * ( m - c )}', { ...v, m: r.perimeter! / 2 })} ${eq(c, r.area!, `${u}²`)}`]
      : [`${fillIn(c, areaFormula[m]![0]!, v)} ${eq(c, r.area!, `${u}²`)}`];
    const P = areaFormula[m]![1];
    if (P?.startsWith('P')) steps.push(`${fillIn(c, P, v)} ${eq(c, r.perimeter!, u)}`);
    return { main: row(c, 'area', r.area!, `${u}²`), rows: r.perimeter === undefined ? [] : [row(c, 'perimeter', r.perimeter, u)], steps, figure: areaFigure(m, v, t, `${c.l(m as never)}: ${Object.values(t).join(', ')}`) };
  },
};

const volumeFields: Field[] = [
  side('edge', 'side', 4, ['cube'], 'a'), side('long', 'length', 8, ['box'], 'a'), side('wide', 'width', 5, ['box'], 'b'), side('baseSide', 'baseSide', 6, ['pyramid'], 'a'),
  side('tb', 'triangleBase', 4, ['prism'], 'b'), side('tt', 'triangleHeight', 3, ['prism'], 't'), side('pl', 'length', 10, ['prism'], 'l'),
  side('radius', 'radius', 3, ['cylinder', 'cone', 'sphere'], 'r'), side('height', 'height', 7, ['box', 'pyramid', 'cylinder', 'cone'], 'h'), unit,
];
const volumeFormula: Record<string, string[]> = {
  cube: ['V = a^3', 'S = 6 * a^2'], box: ['V = a * b * h', 'S = 2 * ( a * b + a * h + b * h )'], prism: ['V = frac{b * t}{2} * l'], pyramid: ['V = frac{a^2 * h}{3}', 'S = a^2 + 2 * a * sqrt{{( frac{a}{2} )}^2 + h^2}'],
  cylinder: ['V = pi * r^2 * h', 'S = 2 * pi * r * ( r + h )'], cone: ['V = frac{pi * r^2 * h}{3}', 'S = pi * r * ( r + sqrt{r^2 + h^2} )'], sphere: ['V = frac{4}{3} * pi * r^3', 'S = 4 * pi * r^2'],
};
export const volume: Tool = {
  id: 'volume', category: 'geometry', modesAs: 'menu', modesLabel: 'figure',
  modes: [{ id: 'box', label: 'box' }, { id: 'cube', label: 'cube' }, { id: 'cylinder', label: 'cylinder' }, { id: 'sphere', label: 'sphere' }, { id: 'cone', label: 'cone' }, { id: 'pyramid', label: 'pyramid' }, { id: 'prism', label: 'prism' }],
  fields: volumeFields, formula: volumeFormula,
  compute(c) {
    const { v, t, u } = read(c, volumeFields), r = (volumes[c.mode as keyof typeof volumes] as Fn)(v as never);
    const k = convert('length', 1, u, 'm'), litres = r.volume! * k ** 3 * 1000, [V, S] = volumeFormula[c.mode]!;
    return {
      main: row(c, 'volume', r.volume!, `${u}³`),
      rows: [row(c, 'litres', litres, 'l'), ...(r.surface === undefined ? [] : [row(c, 'surface', r.surface, `${u}²`)])],
      steps: [`${fillIn(c, V!, v)} ${eq(c, r.volume!, `${u}³`)}`, ...(S ? [`${fillIn(c, S, v)} ${eq(c, r.surface!, `${u}²`)}`] : [])],
      figure: volumeFigure(c.mode, t, `${c.l(c.mode as never)}: ${Object.values(t).join(', ')}`),
    };
  },
};

export const pythagoras: Tool = {
  id: 'pythagorean-theorem', category: 'geometry',
  modes: [{ id: 'hypotenuse', label: 'mHypotenuse' }, { id: 'leg', label: 'mLeg' }],
  fields: [side('c', 'hypotenuse', 13, ['leg']), side('a', 'legA', 5, ['hypotenuse', 'leg']), side('b', 'legB', 12, ['hypotenuse']), unit],
  formula: { hypotenuse: ['c^2 = a^2 + b^2', 'c = sqrt{a^2 + b^2}'], leg: ['c^2 = a^2 + b^2', 'b = sqrt{c^2 - a^2}'] },
  compute(c) {
    const { q, n } = c.f, u = c.str('unit'), a = c.num('a'), long = c.mode === 'hypotenuse';
    const r = long ? hypotenuse(a, c.num('b')) : leg(c.num('c'), a);
    const step = long ? `c = sqrt{${q(a)}^2 + ${q(r.b)}^2} = sqrt{${q(a * a + r.b * r.b)}} ${eq(c, r.c, u)}` : `b = sqrt{${q(r.c)}^2 - ${q(a)}^2} = sqrt{${q((r.c - a) * (r.c + a))}} ${eq(c, r.b, u)}`;
    const t = { a: `a = ${n(r.a)} ${u}`, b: `b = ${n(r.b)} ${u}`, c: `c = ${n(r.c)} ${u}` };
    return {
      main: long ? row(c, 'hypotenuse', r.c, u) : row(c, 'legB', r.b, u),
      rows: [row(c, 'angleA', r.alpha, '°'), row(c, 'angleB', r.beta, '°'), row(c, 'area', r.area, `${u}²`), row(c, 'perimeter', r.perimeter, u)],
      steps: [step], figure: rightTriangle(r.a, r.b, t, Object.values(t).join(', ')),
    };
  },
};
