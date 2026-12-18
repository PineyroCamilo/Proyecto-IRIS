import type { en } from './en';

type PluralKey = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
export type PluralForms = Partial<Record<PluralKey, string>> & { other: string };

// Widens literals to string; `count` objects become plural maps so each
// language can declare the categories Intl.PluralRules asks for.
type Widen<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? Widen<U>[]
    : { [K in keyof T]: K extends 'count' ? PluralForms : Widen<T[K]> };

export type Dictionary = Widen<typeof en>;
