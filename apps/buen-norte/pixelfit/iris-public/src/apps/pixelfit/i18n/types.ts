import type { en } from './en';
type Widen<T> = T extends string ? string : T extends readonly (infer U)[] ? Widen<U>[] : { [K in keyof T]: Widen<T[K]> };
export type PixelFitText = Widen<typeof en>;
