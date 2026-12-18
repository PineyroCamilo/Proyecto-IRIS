// First steps. Each lesson asks for one thing, shows where, and pays for it the
// moment it is done. Lessons about walking wait for the person to be on foot;
// the rest also count when done from the map or the panels.
import type { BuildingId } from './data';
import { cap } from './economy';
import { earn } from './earn';
import type { State } from './state';

export type TutorCue = 'look' | 'walk' | 'work' | 'strike' | 'streak' | 'sell' | 'drive' | 'pet';
export interface Lesson { id: string; foot: boolean; need: number; on?: TutorCue; done?: (s: State) => boolean; at: BuildingId | 'rig' | 'cat' | null; pay: number; ideas: number }
const L = (id: string, at: Lesson['at'], pay: number, o: Partial<Lesson> = {}): Lesson => ({ id, at, pay, ideas: 0, foot: false, need: 1, ...o });
export const lessons: readonly Lesson[] = [
  L('look', null, 2, { foot: true, on: 'look' }),
  L('walk', 'sawmill', 3, { foot: true, on: 'walk' }),
  L('work', 'sawmill', 4, { on: 'work', need: 3 }),
  L('strike', 'sawmill', 6, { foot: true, on: 'strike' }),
  L('streak', 'sawmill', 10, { foot: true, on: 'streak', need: 3 }),
  L('sell', null, 5, { on: 'sell' }),
  L('hire', 'sawmill', 12, { done: (s) => s.stats.hired > 0 }),
  L('dock', 'dock', 25, { done: (s) => s.plants.dock.level > 0 }),
  L('kiln', 'kiln', 50, { done: (s) => s.plants.kiln.level > 0 }),
  L('belt', 'sawmill', 80, { done: (s) => s.plants.sawmill.belt }),
  L('drive', 'rig', 0, { foot: true, on: 'drive', ideas: 25 }),
  L('pet', 'cat', 60, { foot: true, on: 'pet' }),
];
export const tutorDone = (s: State): boolean => s.tut.step >= lessons.length;
export const lessonOf = (s: State): Lesson | null => lessons[s.tut.step] ?? null;

/**
 * Counts a cue (or nothing, to look at the state) for the current lesson. If it
 * is complete, pays, moves on and returns it. `amount` is a count, or for the
 * streak, the length reached.
 */
export function tutor(s: State, cue?: TutorCue, amount = 1, foot = true): Lesson | null {
  const l = lessonOf(s); if (!l || (l.foot && !foot)) return null;
  if (cue && l.on === cue) s.tut.n = cue === 'streak' ? Math.max(s.tut.n, amount) : s.tut.n + amount;
  if (l.done?.(s)) s.tut.n = l.need;
  if (s.tut.n < l.need) return null;
  s.tut.step++; s.tut.n = 0; earn(s, l.pay); s.ideas = cap(s.ideas + l.ideas);
  return l;
}
/** Leaves a lesson without its reward: for what can't be done here, or on request. */
export function skipLesson(s: State, all = false): void { s.tut.step = all ? lessons.length : Math.min(lessons.length, s.tut.step + 1); s.tut.n = 0; if (all) s.tut.skipped = true; }
/** Whatever the reward, it is small next to what follows: a few minutes ahead at most. */
export const tutorPay = (): { money: number; ideas: number } => lessons.reduce((a, l) => ({ money: a.money + l.pay, ideas: a.ideas + l.ideas }), { money: 0, ideas: 0 });
