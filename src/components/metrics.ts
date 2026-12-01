export type Metric = 'balance' | 'income' | 'expenses' | 'savings';

export const METRIC_LABELS: Record<Metric, string> = {
  balance: 'Total balance',
  income: 'Total income',
  expenses: 'Total expenses',
  savings: 'Savings rate',
};
