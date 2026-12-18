export type Problem =
  | 'required' | 'number' | 'integer' | 'positive' | 'negative' | 'divZero' | 'domain' | 'big' | 'absolute' | 'triangle' | 'hypotenuse'
  | 'percent' | 'discount' | 'angle' | 'sides' | 'date' | 'time' | 'breakLong' | 'periods' | 'term' | 'sample' | 'syntax' | 'minutes' | 'shape' | 'square' | 'singular' | 'letters' | 'relation' | 'infinite' | 'order';

/** Every refusal has a reason the interface can explain, next to its field. */
export class CalcError extends Error {
  constructor(readonly problem: Problem, readonly field?: string, readonly detail?: string) { super(problem); }
}
