import { cap } from './economy';
import type { State } from './state';

export function earn(s: State, n: number): void {
  s.money = cap(s.money + n);
  s.earned = cap(s.earned + n);
  s.total = cap(s.total + n);
}
