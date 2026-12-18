import { CalcError } from './errors';
import { clean, finite } from './number';

const c = (n: number) => finite(clean(n));
const pi = Math.PI;

/** Area, and the perimeter where the data is enough to know it. */
export const areas = {
  square: ({ a }: { a: number }) => ({ area: c(a * a), perimeter: c(4 * a) }),
  rectangle: ({ b, h }: { b: number; h: number }) => ({ area: c(b * h), perimeter: c(2 * (b + h)) }),
  triangle: ({ b, h }: { b: number; h: number }) => ({ area: c((b * h) / 2) }),
  triangle3: ({ a, b, c: s }: { a: number; b: number; c: number }) => {
    const [z, y, x] = [a, b, s].sort((p, q) => p - q) as [number, number, number];
    if (z + y <= x) throw new CalcError('triangle');
    // Kahan's order keeps very thin triangles accurate.
    return { area: c(Math.sqrt((x + (y + z)) * (z - (x - y)) * (z + (x - y)) * (x + (y - z))) / 4), perimeter: c(a + b + s) };
  },
  parallelogram: ({ b, h }: { b: number; h: number }) => ({ area: c(b * h) }),
  trapezoid: ({ a, b, h }: { a: number; b: number; h: number }) => ({ area: c(((a + b) * h) / 2) }),
  rhombus: ({ D, d }: { D: number; d: number }) => ({ area: c((D * d) / 2), perimeter: c(2 * Math.hypot(D, d)) }),
  polygon: ({ n, a }: { n: number; a: number }) => ({ area: c((n * a * a) / (4 * Math.tan(pi / n))), perimeter: c(n * a) }),
  circle: ({ r }: { r: number }) => ({ area: c(pi * r * r), perimeter: c(2 * pi * r) }),
  sector: ({ r, angle }: { r: number; angle: number }) => ({ area: c((pi * r * r * angle) / 360), perimeter: c(angle === 360 ? 2 * pi * r : 2 * r + (pi * r * angle) / 180) }),
  ellipse: ({ a, b }: { a: number; b: number }) => ({ area: c(pi * a * b) }),
} as const;

export const volumes = {
  cube: ({ a }: { a: number }) => ({ volume: c(a ** 3), surface: c(6 * a * a) }),
  box: ({ a, b, h }: { a: number; b: number; h: number }) => ({ volume: c(a * b * h), surface: c(2 * (a * b + a * h + b * h)) }),
  prism: ({ b, t, l }: { b: number; t: number; l: number }) => ({ volume: c((b * t * l) / 2) }),
  pyramid: ({ a, h }: { a: number; h: number }) => ({ volume: c((a * a * h) / 3), surface: c(a * a + 2 * a * Math.hypot(a / 2, h)) }),
  cylinder: ({ r, h }: { r: number; h: number }) => ({ volume: c(pi * r * r * h), surface: c(2 * pi * r * (r + h)) }),
  cone: ({ r, h }: { r: number; h: number }) => ({ volume: c((pi * r * r * h) / 3), surface: c(pi * r * (r + Math.hypot(r, h))) }),
  sphere: ({ r }: { r: number }) => ({ volume: c((4 / 3) * pi * r ** 3), surface: c(4 * pi * r * r) }),
} as const;

export interface RightTriangle { a: number; b: number; c: number; alpha: number; beta: number; area: number; perimeter: number }
const solve = (a: number, b: number, h: number): RightTriangle => {
  const alpha = (Math.atan2(a, b) * 180) / pi;
  return { a, b, c: c(h), alpha: clean(alpha), beta: clean(90 - alpha), area: c((a * b) / 2), perimeter: c(a + b + h) };
};
export const hypotenuse = (a: number, b: number) => solve(a, b, Math.hypot(a, b));
export function leg(h: number, a: number): RightTriangle {
  if (h <= a) throw new CalcError('hypotenuse', 'c');
  return solve(a, c(Math.sqrt((h - a) * (h + a))), h);
}
