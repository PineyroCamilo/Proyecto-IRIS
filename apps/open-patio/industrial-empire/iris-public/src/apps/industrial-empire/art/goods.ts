// The thirteen goods. The same drawing travels on the belts and stands in the
// interface, so a person learns it once.
import type { GoodId } from '../core/data';
import { ink, tram } from './buildings';
import { type P3, type Pen, penOf, type Sheet, tone } from './pen';

const shapes: Record<GoodId, (p: Pen) => void> = {
  planks(p) { for (let i = 0; i < 3; i++) { p.box(-0.5, -0.36, i * 0.17, 1, 0.34, 0.14, '#e3bf87', { skin: 'wood' }); p.box(-0.5, 0.02, i * 0.17, 1, 0.34, 0.14, '#d9ae72', { skin: 'wood' }); } p.line([[-0.2, 0.37, 0], [-0.2, 0.37, 0.5], [-0.2, -0.36, 0.5]], ink.forest, 2); p.line([[0.22, 0.37, 0], [0.22, 0.37, 0.5], [0.22, -0.36, 0.5]], ink.forest, 2); },
  bricks(p) { for (let z = 0; z < 3; z++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) p.box(-0.44 + i * 0.45, -0.4 + j * 0.41, z * 0.21, 0.42, 0.37, 0.18, tone(ink.brick, ((i + j * 2 + z) % 3) * 0.08)); },
  ore(p) { p.box(-0.45, -0.35, 0.08, 0.9, 0.7, 0.32, ink.slate, { skin: 'metal' }); for (const [x, y, r, c] of [[-0.18, -0.1, 0.22, ink.ore], [0.16, -0.12, 0.2, '#a6604a'], [0.02, 0.12, 0.24, ink.ore], [0.28, 0.12, 0.14, '#6d5247'], [-0.28, 0.14, 0.14, '#a6604a']] as const) p.dome(x, y, 0.38, r, c, 1); p.line([[-0.25, 0.36, 0.06], [-0.25, 0.36, 0.07]], ink.night, 8); p.line([[0.25, 0.36, 0.06], [0.25, 0.36, 0.07]], ink.night, 8); },
  sand(p) { p.cone(0, 0, 0, 0.5, 0.72, ink.sand); p.line([[-0.1, 0.3, 0.12], [-0.1, 0.3, 0.13]], tone(ink.sand, -0.3), 2.6); p.line([[0.2, 0.2, 0.2], [0.2, 0.2, 0.21]], tone(ink.sand, 0.5), 2.6); p.line([[0.05, 0.1, 0.4], [0.05, 0.1, 0.41]], tone(ink.sand, -0.25), 2.2); },
  furniture(p) { for (const [x, y] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) p.line([[x!, y!, 0], [x!, y!, 0.4]], ink.bark, 4); p.box(-0.36, -0.36, 0.4, 0.72, 0.72, 0.1, '#d9a767'); p.box(-0.36, -0.36, 0.5, 0.1, 0.72, 0.66, '#cf965a', { skin: 'wood' }); },
  steel(p) { for (const [y, z] of [[-0.36, 0], [-0.06, 0], [0.24, 0], [-0.21, 0.2], [0.09, 0.2], [-0.06, 0.4]]) p.box(-0.5, y!, z!, 1, 0.24, 0.17, '#8fa3a6'); },
  glass(p) { for (let i = 0; i < 3; i++) { const x = -0.36 + i * 0.3; p.face([[x, -0.45, 0.06], [x, 0.45, 0.06], [x, 0.45, 0.95], [x, -0.45, 0.95]], 'rgb(158 212 204 / .78)', ink.chalk, 1.6); p.face([[x, -0.1, 0.06], [x, 0.1, 0.06], [x, 0.3, 0.95], [x, 0.1, 0.95]], 'rgb(255 252 240 / .4)'); } p.box(-0.45, 0.4, 0, 0.9, 0.1, 0.12, ink.bark); },
  parts(p) { const gear = (x: number, y: number, z: number, r: number, c: string) => { const ring = (xx: number, k: number, col: string, t: boolean): void => p.face(Array.from({ length: t ? 32 : 18 }, (_, i, ) => { const n = t ? 32 : 18, a = (i / n) * Math.PI * 2, q = r * k * (t && i % 4 > 1 ? 0.8 : 1); return [xx, y + Math.cos(a) * q * 0.8, z + Math.sin(a) * q] as P3; }), col); ring(x - 0.14, 1, tone(c, -0.4), true); ring(x, 1, c, true); ring(x + 0.01, 0.4, tone(c, -0.5), false); }; gear(-0.1, -0.2, 0.52, 0.5, ink.ochre); gear(0.3, 0.22, 0.3, 0.3, ink.steel); },
  cable(p) { p.tube(0, 0, 0, 0.5, 0.1, ink.wood); p.tube(0, 0, 0.1, 0.36, 0.5, ink.copper); for (let z = 0.16; z < 0.6; z += 0.1) p.hoop(0, 0, z, 0.36, tone(ink.copper, -0.3), 1.4); p.tube(0, 0, 0.6, 0.5, 0.1, ink.wood); p.tube(0, 0, 0.7, 0.12, 0.01, ink.bark); },
  circuits(p) { p.box(-0.5, -0.42, 0, 1, 0.84, 0.1, '#3f7a62'); p.box(-0.22, -0.2, 0.1, 0.44, 0.4, 0.12, ink.night); for (let i = 0; i < 4; i++) { p.line([[-0.2 + i * 0.13, 0.2, 0.1], [-0.2 + i * 0.13, 0.4, 0.1]], ink.sun, 1.8); p.line([[0.22, -0.16 + i * 0.1, 0.1], [0.46, -0.16 + i * 0.1, 0.1]], ink.sun, 1.8); } p.tube(-0.36, -0.28, 0.1, 0.07, 0.14, ink.tile); p.tube(-0.36, 0.26, 0.1, 0.07, 0.14, ink.tile); },
  motors(p) { p.box(-0.42, -0.34, 0, 0.84, 0.68, 0.12, ink.slate); p.tube(0, 0, 0.12, 0.36, 0.56, ink.copper); for (let z = 0.2; z < 0.66; z += 0.12) p.hoop(0, 0, z, 0.36, ink.night, 2.6); p.tube(0, 0, 0.68, 0.3, 0.08, ink.steel); p.tube(0, 0, 0.76, 0.09, 0.22, ink.chalk); },
  trams(p) { tram(p, -0.58, 0, ink.sun); },
  robots(p) { p.tube(0, 0, 0, 0.3, 0.12, ink.slate); p.tube(0, 0, 0.12, 0.24, 0.5, ink.chalk); p.line([[-0.02, 0.36, 0.5], [0.1, 0.42, 0.24]], ink.steel, 4); p.line([[0.36, -0.02, 0.5], [0.42, 0.1, 0.24]], ink.steel, 4); p.dome(0, 0, 0.62, 0.25, ink.patina, 1.1); p.lamp(0.06, 0.16, 0.8, 4.2); p.line([[0, 0, 0.95], [0, 0, 1.12]], ink.tile, 2); },
};
export const drawGood = (g: Sheet, good: GoodId): void => shapes[good](penOf(g));

const icons = new Map<string, string>();
/** Icon for the interface, as a data address. */
export function goodIcon(good: GoodId, size = 56): string {
  const key = `${good}${size}`;
  let url = icons.get(key);
  if (!url) {
    const c = document.createElement('canvas'); c.width = c.height = size * 2;
    const g = c.getContext('2d')!; g.scale((size * 2) / 78, (size * 2) / 78); g.translate(39, good === 'trams' ? 42 : 52);
    drawGood(g, good); url = c.toDataURL('image/png'); icons.set(key, url);
  }
  return url;
}
