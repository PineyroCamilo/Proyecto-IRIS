// Level lines of a made-up relief, drawn at build time: an atlas cover that is
// also a plot of a function. Marching squares over a coarse grid.
const peaks = [[0.2, 0.3, 0.16, 1], [0.62, 0.62, 0.22, 1.25], [0.9, 0.2, 0.15, 0.8], [0.4, 0.95, 0.2, 0.7]] as const;
const relief = (x: number, y: number) => peaks.reduce((s, [a, b, w, h]) => s + h * Math.exp(-((x - a) ** 2 * 2.6 + (y - b) ** 2) / (2 * w * w)), 0) + 0.06 * Math.sin(9 * x + 4 * y);

export function contours(w: number, h: number, levels = 15, cols = 84, rows = 40): string[] {
  const v = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: cols + 1 }, (_, i) => relief(i / cols, j / rows)));
  const cut = (a: number, b: number, k: number) => (k - a) / (b - a);
  return Array.from({ length: levels }, (_, n) => {
    const k = 0.1 + (n * 1.2) / levels;
    let d = '';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const [a, b, c, e] = [v[j]![i]!, v[j]![i + 1]!, v[j + 1]![i + 1]!, v[j + 1]![i]!], p: number[][] = [];
      if (a < k !== b < k) p.push([i + cut(a, b, k), j]);
      if (b < k !== c < k) p.push([i + 1, j + cut(b, c, k)]);
      if (e < k !== c < k) p.push([i + cut(e, c, k), j + 1]);
      if (a < k !== e < k) p.push([i, j + cut(a, e, k)]);
      for (let s = 0; s + 1 < p.length; s += 2) d += `M${p.slice(s, s + 2).map(([x, y]) => `${((x! / cols) * w).toFixed(1)} ${((y! / rows) * h).toFixed(1)}`).join('L')}`;
    }
    return d;
  });
}
