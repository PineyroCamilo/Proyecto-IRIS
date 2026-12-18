import type { en } from './en';

type Same<T> = { readonly [K in keyof T]: T[K] extends string ? string : Same<T[K]> };
/** English sets the shape; a missing text in another language is a type error. */
export type CalcText = Same<typeof en>;
export type LabelKey = keyof (typeof en)['l'];
