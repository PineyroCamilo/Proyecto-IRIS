import { area, pythagoras, volume } from './geometry';
import { compoundInterest, loanPayment, simpleInterest, tax } from './money';
import { discount, fractions, percentage, percentageChange, ruleOfThree, statistics } from './numbers';
import { converters } from './convert';
import { dateDifference, durations, workHours } from './time';
import type { Category, Tool } from './types';

/** The calculator has its own page layout; the rest are described by data. */
const calculator: Tool = { id: 'calculator', category: 'numbers', fields: [], compute: () => { throw new Error('see ui/calculator.ts'); } };

export const tools: readonly Tool[] = [calculator, percentage, percentageChange, discount, fractions, ruleOfThree, statistics, area, volume, pythagoras, simpleInterest, compoundInterest, loanPayment, tax, ...converters, dateDifference, durations, workHours];
export const categories: readonly Category[] = ['algebra', 'calculus', 'numbers', 'geometry', 'money', 'convert', 'time'];
export const toolById = (id: string): Tool => { const t = tools.find((x) => x.id === id); if (!t) throw new Error(`unknown tool ${id}`); return t; };
