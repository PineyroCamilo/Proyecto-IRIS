import type { Currency, CurrencySummary, LedgerKind, LedgerStage } from "./types";

export interface FinanceInput {
  kind: LedgerKind;
  stage: LedgerStage;
  amountMinor: number;
  currency: Currency;
}

export function summarizeFinance(rows: FinanceInput[]): CurrencySummary[] {
  const summaries = new Map<Currency, CurrencySummary>();
  for (const row of rows) {
    const current = summaries.get(row.currency) ?? {
      currency: row.currency,
      revenueRecognizedMinor: 0,
      revenueEstimatedMinor: 0,
      expenseRecognizedMinor: 0,
      expenseEstimatedMinor: 0,
      operatingResultMinor: 0,
      entryCount: 0,
    };
    current.entryCount += 1;
    if (row.kind === "revenue") {
      if (row.stage === "estimated") current.revenueEstimatedMinor += row.amountMinor;
      else if (row.stage === "confirmed" || row.stage === "received") {
        current.revenueRecognizedMinor += row.amountMinor;
      }
    } else if (row.stage === "estimated") {
      current.expenseEstimatedMinor += row.amountMinor;
    } else if (row.stage === "confirmed" || row.stage === "paid") {
      current.expenseRecognizedMinor += row.amountMinor;
    }
    current.operatingResultMinor = current.revenueRecognizedMinor - current.expenseRecognizedMinor;
    summaries.set(row.currency, current);
  }
  return [...summaries.values()].sort((a, b) => a.currency.localeCompare(b.currency));
}
