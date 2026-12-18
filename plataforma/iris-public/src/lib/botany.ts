/**
 * Draws iris plants at build time: long leaves, curved stems and the IRIS
 * flower on top. Deterministic, so every build is the same picture.
 */
export const PETAL = 'M-9.6-23.1C-14.2-29.5-17-39.2-17-50c0-19.9 7.6-36 17-36s17 16.1 17 36c0 10.800-2.800 20.500-7.400 26.900A25 25 0 0 0-9.600-23.100Z';
const r = (n: number) => Math.round(n * 10) / 10;

/** A leaf from (0,0) up to a fine tip that bends by `lean`. */
export function leaf(h: number, lean: number, w: number): string {
  return `M${r(-w / 2)} 0C${r(-w * 0.62)} ${r(-h * 0.38)} ${r(lean * 0.22 - w * 0.3)} ${r(-h * 0.78)} ${r(lean)} ${r(-h)}C${r(lean * 0.36 + w * 0.32)} ${r(-h * 0.74)} ${r(w * 0.72)} ${r(-h * 0.34)} ${r(w / 2)} 0Z`;
}
export const stem = (h: number, lean: number): string => `M0 0C${r(lean * -0.25)} ${r(-h * 0.4)} ${r(lean * 0.45)} ${r(-h * 0.72)} ${r(lean)} ${r(-h)}`;

export interface Plant {
  x: number;
  y: number;
  /** Stem height; 0 leaves the plant without a flower. */
  h: number;
  lean?: number;
  /** Flower size, 1 is 216 units wide. */
  size?: number;
  leaves: [h: number, lean: number, w: number][];
  stem?: string;
  flower?: string;
  leaf?: string;
}
