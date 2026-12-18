import { analysis, derivative, integral, limitTool, sums, taylor } from './calculus';
import { equationSolver, systems } from './equations';
import { complexNumbers, fractions, matrices, simplify, vectors } from './rewrite';
import type { CasTool } from './types';

export const casTools: readonly CasTool[] = [equationSolver, systems, simplify, fractions, matrices, vectors, complexNumbers, derivative, integral, limitTool, analysis, taylor, sums];
export const casById = (id: string): CasTool => { const t = casTools.find((x) => x.id === id); if (!t) throw new Error(`unknown tool ${id}`); return t; };
