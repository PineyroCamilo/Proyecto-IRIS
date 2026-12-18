import type { Figure, Kind, Obj, Placed, Shape } from './model';

/** What each click has to land on: a point, something straight, a circle, two things that cross, or anything. */
export type Pick = 'point' | 'line' | 'circle' | 'path' | 'any' | 'axis';
export interface Tool { id: ToolId; group: 'draw' | 'build' | 'measure' | 'move'; picks: readonly Pick[]; makes?: Kind; value?: { key: 'radius' | 'sides' | 'degrees' | 'factor'; start: number; min?: number; max?: number; whole?: true } | undefined; icon: string }
export const toolIds = ['select', 'point', 'segment', 'line', 'ray', 'polygon', 'regular', 'circle', 'compass', 'round', 'mid', 'meet', 'parallel', 'perpendicular', 'mediatrix', 'bisector', 'tangent', 'center', 'distance', 'angle', 'mirror', 'rotate', 'translate', 'scale'] as const;
export type ToolId = (typeof toolIds)[number];

const p = 'point' as const;
/** Icons: solid for what the tool makes, dots for what it needs. */
export const tools: readonly Tool[] = [
  { id: 'select', group: 'draw', picks: [], icon: '<path d="M6 3.500l12 9-5.500 1 3 6-2.500 1.200-3-6L6 19z"/>' },
  { id: 'point', group: 'draw', picks: [p], makes: 'point', icon: '<circle class="dot" cx="12" cy="12" r="3.500"/>' },
  { id: 'segment', group: 'draw', picks: [p, p], makes: 'segment', icon: '<path d="M5 18 19 6"/><circle class="dot" cx="5" cy="18" r="2.500"/><circle class="dot" cx="19" cy="6" r="2.500"/>' },
  { id: 'line', group: 'draw', picks: [p, p], makes: 'line', icon: '<path d="M2 20.500 22 3.500"/><circle class="dot" cx="8" cy="15.400" r="2.300"/><circle class="dot" cx="16" cy="8.600" r="2.300"/>' },
  { id: 'ray', group: 'draw', picks: [p, p], makes: 'ray', icon: '<path d="M5 18 22 3.500"/><circle class="dot" cx="5" cy="18" r="2.500"/><circle class="dot" cx="14" cy="10.300" r="2.300"/>' },
  { id: 'polygon', group: 'draw', picks: [p], makes: 'polygon', icon: '<path d="M4 17 8 5l12 4-3 11z"/>' },
  { id: 'regular', group: 'draw', picks: [p, p], makes: 'regular', value: { key: 'sides', start: 5, min: 3, max: 30, whole: true }, icon: '<path d="M12 3.500l8.500 6.200-3.200 10H6.700l-3.200-10z"/>' },
  { id: 'circle', group: 'draw', picks: [p, p], makes: 'circle', icon: '<circle cx="12" cy="12" r="8.500"/><circle class="dot" cx="12" cy="12" r="2"/><circle class="dot" cx="18" cy="6" r="2.300"/>' },
  { id: 'compass', group: 'draw', picks: [p], makes: 'compass', value: { key: 'radius', start: 3, min: 1e-6 }, icon: '<circle cx="12" cy="12" r="8.500"/><path d="M12 12h8.500"/>' },
  { id: 'round', group: 'draw', picks: [p, p, p], makes: 'round', icon: '<circle cx="12" cy="12" r="8.500"/><circle class="dot" cx="5" cy="7.200" r="2.300"/><circle class="dot" cx="19" cy="7.200" r="2.300"/><circle class="dot" cx="12" cy="20.500" r="2.300"/>' },
  { id: 'mid', group: 'build', picks: [p, p], makes: 'mid', icon: '<path class="thin" d="M4 18 20 6"/><circle class="dot" cx="12" cy="12" r="3"/>' },
  { id: 'meet', group: 'build', picks: ['path', 'path'], makes: 'meet', icon: '<path class="thin" d="M4 5l16 14M4 19 20 5"/><circle class="dot" cx="12" cy="12" r="3"/>' },
  { id: 'parallel', group: 'build', picks: [p, 'line'], makes: 'parallel', icon: '<path class="thin" d="M3 19 16 4"/><path d="M9 21 22 6"/>' },
  { id: 'perpendicular', group: 'build', picks: [p, 'line'], makes: 'perpendicular', icon: '<path class="thin" d="M3 18h18"/><path d="M12 3v18"/>' },
  { id: 'mediatrix', group: 'build', picks: [p, p], makes: 'mediatrix', icon: '<path class="thin" d="M4 14h16"/><path d="M12 3v19"/><circle class="dot" cx="4" cy="14" r="2.300"/><circle class="dot" cx="20" cy="14" r="2.300"/>' },
  { id: 'bisector', group: 'build', picks: [p, p, p], makes: 'bisector', icon: '<path class="thin" d="M4 20 14 3M4 20h18"/><path d="M4 20 21 10"/>' },
  { id: 'tangent', group: 'build', picks: [p, 'circle'], makes: 'tangent', icon: '<circle class="thin" cx="10" cy="14" r="7"/><path d="M8 3l14 10"/>' },
  { id: 'center', group: 'build', picks: [p, p, p], makes: 'center', icon: '<path class="thin" d="M4 19 11 4l9 15z"/><circle class="dot" cx="11.700" cy="14" r="2.800"/>' },
  { id: 'distance', group: 'measure', picks: [p, p], makes: 'distance', icon: '<path d="M4 12h16M4 7v10M20 7v10"/>' },
  { id: 'angle', group: 'measure', picks: [p, p, p], makes: 'angle', icon: '<path d="M20 19H4L15 4"/><path class="thin" d="M13 19a9 9 0 0 0-3.600-7.200"/>' },
  { id: 'mirror', group: 'move', picks: ['any', 'axis'], makes: 'mirror', icon: '<path class="thin" d="M12 2v20"/><path d="M9 6v12H3zM15 6v12h6z"/>' },
  { id: 'rotate', group: 'move', picks: ['any', p], makes: 'rotate', value: { key: 'degrees', start: 60 }, icon: '<path d="M19.500 12a7.500 7.500 0 1 1-2.500-5.600M17.500 2.500v4.300h-4.300"/>' },
  { id: 'translate', group: 'move', picks: ['any', p, p], makes: 'translate', icon: '<path d="M4 18 19 6M19 6h-6M19 6v6"/>' },
  { id: 'scale', group: 'move', picks: ['any', p], makes: 'scale', value: { key: 'factor', start: 2 }, icon: '<path d="M4 20h7v-7H4z"/><path class="thin" d="M4 20h16V4H4z"/>' },
];
export const toolById = (id: ToolId): Tool => tools.find((t) => t.id === id)!;

export function fits(pick: Pick, s: Shape | null | undefined): boolean {
  if (!s) return false;
  switch (pick) {
    case 'point': return s.t === 'point';
    case 'line': return s.t === 'line';
    case 'circle': return s.t === 'circle';
    case 'path': return s.t === 'line' || s.t === 'circle' || s.t === 'polygon';
    case 'axis': return s.t === 'line' || s.t === 'point';
    case 'any': return s.t !== 'distance';
  }
}
/** Where `o` can be used as the given pick, seen as it stands now. */
export const usable = (pick: Pick, o: Obj, at: Placed): boolean => fits(pick, at.get(o.id));

// ---------------------------------------------------------------- examples
const o = (id: number, k: Kind, of: number[], name: string, v?: number[], color = 0, off?: 1): Obj => ({ id, k, of, name, color, ...(v ? { v } : {}), ...(off ? { off } : {}) });
export const examples = {
  /** The three centres stay in line however the triangle changes. */
  euler: [o(1, 'point', [], 'A', [-6, -3], 4), o(2, 'point', [], 'B', [5, -3], 4), o(3, 'point', [], 'C', [-2, 5], 4), o(4, 'polygon', [1, 2, 3], 'a'), o(5, 'center', [1, 2, 3], 'D', [0], 2), o(6, 'center', [1, 2, 3], 'E', [1], 1), o(7, 'center', [1, 2, 3], 'F', [3], 3), o(8, 'line', [6, 7], 'b', undefined, 1), o(9, 'round', [1, 2, 3], 'c', undefined, 5)],
  thales: [o(1, 'point', [], 'A', [-5, 0], 4), o(2, 'point', [], 'B', [5, 0], 4), o(3, 'segment', [1, 2], 'a'), o(4, 'mid', [1, 2], 'C', undefined, 4), o(5, 'circle', [4, 1], 'b', undefined, 1), o(6, 'on', [5], 'D', [1.1], 0), o(7, 'segment', [6, 1], 'c'), o(8, 'segment', [6, 2], 'd'), o(9, 'angle', [1, 6, 2], 'α', undefined, 2)],
  pythagoras: [o(1, 'point', [], 'A', [-1, 0], 4), o(2, 'point', [], 'B', [3, 0], 4), o(3, 'line', [1, 2], 'a', undefined, 4, 1), o(4, 'perpendicular', [1, 3], 'b', undefined, 4, 1), o(5, 'on', [4], 'C', [3], 4), o(6, 'polygon', [1, 2, 5], 'c', undefined, 4), o(7, 'regular', [2, 1], 'd', [4], 1), o(8, 'regular', [1, 5], 'f', [4], 2), o(9, 'regular', [5, 2], 'g', [4], 0), o(10, 'angle', [2, 1, 5], 'α', undefined, 3)],
  square: [o(1, 'point', [], 'A', [-2, -2], 4), o(2, 'point', [], 'B', [2, -2], 4), o(3, 'segment', [1, 2], 'a'), o(4, 'circle', [1, 2], 'b', undefined, 5), o(5, 'circle', [2, 1], 'c', undefined, 5), o(6, 'perpendicular', [1, 3], 'd', undefined, 1), o(7, 'perpendicular', [2, 3], 'f', undefined, 1), o(8, 'meet', [6, 4], 'C', [1], 4), o(9, 'meet', [7, 5], 'D', [1], 4), o(10, 'polygon', [1, 2, 9, 8], 'g')],
  kaleidoscope: [o(1, 'point', [], 'O', [0, 0], 4), o(2, 'point', [], 'A', [2, 0.5], 4), o(3, 'point', [], 'B', [5, 1], 4), o(4, 'point', [], 'C', [3.5, 2.5], 4), o(5, 'polygon', [2, 3, 4], 'a'), ...[1, 2, 3, 4, 5].map((i) => o(5 + i, 'rotate', [4 + i, 1], 'bcdfg'[i - 1]!, [60], i % 6))],
} satisfies Record<string, Figure>;
export type ExampleId = keyof typeof examples;
