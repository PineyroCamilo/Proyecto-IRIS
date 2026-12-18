import { clean, finite } from './number';

/** Neumaier's sum: order and size of the figures don't cost digits. */
export function sum(xs: readonly number[]): number {
  let s = 0, c = 0;
  for (const x of xs) { const t = s + x; c += Math.abs(s) >= Math.abs(x) ? s - t + x : x - t + s; s = t; }
  return s + c;
}

export function describe(values: readonly number[]) {
  const sorted = [...values].sort((a, b) => a - b), n = sorted.length;
  const total = finite(sum(sorted)), mean = total / n;
  const mid = n >> 1, median = n % 2 ? sorted[mid]! : sorted[mid - 1]! / 2 + sorted[mid]! / 2;
  // Two passes, corrected for the error left in the mean.
  const dev = sorted.map((x) => x - mean), drift = sum(dev);
  const squares = Math.max(0, finite(sum(dev.map((d) => d * d)) - (drift * drift) / n));
  const count = new Map<number, number>();
  for (const x of sorted) count.set(x, (count.get(x) ?? 0) + 1);
  const most = Math.max(...count.values());
  return {
    n, sorted, sum: clean(total), mean: clean(mean), median: clean(median), squares: clean(squares),
    modes: most > 1 && count.size > 1 ? [...count].filter(([, k]) => k === most).map(([x]) => x) : [],
    min: sorted[0]!, max: sorted[n - 1]!, range: clean(sorted[n - 1]! - sorted[0]!),
    population: { variance: clean(squares / n), sd: clean(Math.sqrt(squares / n)) },
    /** Divides by n − 1; a single value has none. */
    sample: n > 1 ? { variance: clean(squares / (n - 1)), sd: clean(Math.sqrt(squares / (n - 1))) } : null,
  };
}
