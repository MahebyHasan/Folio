import {
  categoryLabel,
  rangeLabel,
  sortTransactions,
  spendingByCategory,
  type Account,
  type Category,
  type DateRange,
  type Summary,
  type Transaction,
} from '../data';
import { useMoney } from '../hooks/useMoney';
import {
  PrintBalanceChart,
  PrintCashFlowChart,
  PrintSpendingChart,
  PrintSpendingTrendChart,
} from './PrintCharts';

type Props = {
  accounts: Account[];
  categories: Category[];
  /** Already filtered to the selected period and account. */
  transactions: Transaction[];
  summary: Summary;
  range: DateRange;
  /** Selected account id, or 'all'. */
  account: string;
};

/**
 * The printable summary. App.tsx mounts it only while a print is in progress, so it never competes
 * with the app for selectors, screen readers or layout. The `@media print` rules in index.css give
 * it its paper styling.
 */
export function PrintReport({
  accounts,
  categories,
  transactions,
  summary,
  range,
  account,
}: Props) {
  const { format } = useMoney();
  const accountName =
    account === 'all'
      ? 'All accounts'
      : (accounts.find(a => a.id === account)?.name ?? 'All accounts');
  const generatedOn = new Date().toLocaleDateString('en-US', { dateStyle: 'long' });
  const rows = sortTransactions(transactions);
  const spending = spendingByCategory(transactions, categories, range, account);
  const spendingTotal = spending.reduce((sum, entry) => sum + entry.value, 0);
  const nameOf = (id: string) => accounts.find(a => a.id === id)?.name ?? 'Deleted account';

  return (
    <section className="print-report" aria-hidden="true">
      <header className="print-header">
        <div className="print-brand">folio.</div>
        <div className="print-meta">
          <h1>Financial summary</h1>
          <p>
            {rangeLabel(range)} · {accountName}
          </p>
          <p>Generated {generatedOn}</p>
        </div>
      </header>

      <dl className="print-kpis">
        <div>
          <dt>Total balance</dt>
          <dd>{format(summary.balance)}</dd>
        </div>
        <div>
          <dt>Total expenses</dt>
          <dd>{format(summary.expenses)}</dd>
        </div>
        <div>
          <dt>Total income</dt>
          <dd>{format(summary.income)}</dd>
        </div>
        <div>
          <dt>Savings rate</dt>
          <dd>{summary.savings.toFixed(1)}%</dd>
        </div>
      </dl>

      <PrintBalanceChart
        transactions={transactions}
        accounts={accounts}
        range={range}
        account={account}
      />
      <PrintCashFlowChart transactions={transactions} range={range} account={account} />
      <PrintSpendingTrendChart
        transactions={transactions}
        categories={categories}
        range={range}
        account={account}
      />
      <PrintSpendingChart
        transactions={transactions}
        categories={categories}
        range={range}
        account={account}
      />

      {spending.length > 0 && (
        <>
          <h2>Spending by category</h2>
          <table className="print-table">
            <thead>
              <tr>
                <th>Category</th>
                <th className="amount">Amount</th>
                <th className="amount">Share</th>
              </tr>
            </thead>
            <tbody>
              {spending.map(entry => (
                <tr key={entry.id}>
                  <td>{entry.name}</td>
                  <td className="amount">{format(entry.value)}</td>
                  <td className="amount">
                    {spendingTotal ? `${Math.round((entry.value / spendingTotal) * 100)}%` : '0%'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <h2>
        Transactions <span className="print-count">{rows.length}</span>
      </h2>
      {rows.length ? (
        <table className="print-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Description</th>
              <th>Category</th>
              <th>Account</th>
              <th className="amount">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(transaction => (
              <tr key={transaction.id}>
                <td>{transaction.date}</td>
                <td>{transaction.name}</td>
                <td>{categoryLabel(categories, transaction)}</td>
                <td>{nameOf(transaction.accountId)}</td>
                <td className={`amount ${transaction.amount > 0 ? 'print-income' : ''}`}>
                  {transaction.amount > 0 ? '+' : '-'}
                  {format(Math.abs(transaction.amount))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="print-empty">No transactions in this period.</p>
      )}

      <footer className="print-footer">
        <span>Saved on this device only · By The Exceptional Technology</span>
      </footer>
    </section>
  );
}
