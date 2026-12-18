// Addresses, apart from the tools so the site's routes don't load them.
/** Solved by the algebra engine: their own page and script. */
export const casIds = [
  'equation-solver', 'systems-of-equations', 'simplify-expressions', 'algebraic-fractions', 'matrices', 'vectors', 'complex-numbers',
  'derivative', 'integral', 'limit', 'function-analysis', 'taylor-series', 'sums-and-sequences',
] as const;
export const toolIds = [
  'calculator', 'percentage', 'percentage-change', 'discount', 'fractions', 'rule-of-three', 'statistics', 'area', 'volume', 'pythagorean-theorem', 'simple-interest', 'compound-interest', 'loan-payment', 'tax',
  'length-converter', 'mass-converter', 'temperature-converter', 'area-converter', 'volume-converter', 'pressure-converter', 'energy-converter', 'speed-converter', 'date-difference', 'durations', 'work-hours',
] as const;
export type CasId = (typeof casIds)[number];
export type ToolId = (typeof toolIds)[number] | CasId;
