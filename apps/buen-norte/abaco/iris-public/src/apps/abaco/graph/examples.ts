import type { Saved } from './model';

const at = (lines: Saved['lines'], x: [number, number] = [-10, 10], rest: Partial<Saved> = {}): Saved => ({ lines, x, y: [-10, 10], ...rest });
export const examples = {
  parabola: at([{ t: 'y=x^2-4' }, { t: 'y=x+2' }]),
  wave: at([{ t: 'y=a sin(b x+c)' }, { t: 'a=2', lo: -5, hi: 5, st: 0.1 }, { t: 'b=1', lo: 0, hi: 5, st: 0.1 }, { t: 'c=0', lo: -3.2, hi: 3.2, st: 0.1 }], [-10, 10], { pi: 1 }),
  pieces: at([{ t: 'f(x)={x<-1: -x-1; -1<=x<2: x^2-1; x>=2: 1}' }, { t: 'y=f(x-4)', off: 1 }]),
  breaks: at([{ t: 'y=(x^2-1)/(x-1)' }, { t: 'y=1/(x+2)' }]),
  growth: at([{ t: 'y=e^x' }, { t: 'y=ln(x)' }, { t: 'y=x' }]),
} satisfies Record<string, Saved>;
export type ExampleId = keyof typeof examples;
