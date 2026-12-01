import { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Download,
  Leaf,
  PiggyBank,
  Plus,
  Upload,
  Wallet,
} from 'lucide-react';
import { getBalanceSeries, getCashFlow, rangeLabel } from '../data';
import { BalanceChart, CashFlowChart, Sparkline, SpendingChart } from '../components/Charts';
import { TransactionsTable } from '../components/Transactions';
import { METRIC_LABELS } from '../components/metrics';
import { useMoney } from '../hooks/useMoney';
import type { PageProps } from './types';

const METRIC_ICONS = {
  balance: Wallet,
  income: ArrowDownLeft,
  expenses: ArrowUpRight,
  savings: PiggyBank,
};

export function Welcome({ onAddAccount }: { onAddAccount: () => void }) {
  return (
    <section className="welcome-card">
      <span className="report-icon">
        <Leaf size={25} />
      </span>
      <div className="eyebrow">WELCOME TO FOLIO</div>
      <h2>Let&apos;s set up your money picture.</h2>
      <ol className="welcome-steps">
        <li>
          <strong>Add your accounts</strong>
          <span>Bank accounts, bKash or Nagad, cash, savings and cards, with their balance.</span>
        </li>
        <li>
          <strong>Record your transactions</strong>
          <span>Add income and spending as it happens, or import a CSV file.</span>
        </li>
        <li>
          <strong>Plan ahead</strong>
          <span>Set monthly budgets per category and track your savings goals.</span>
        </li>
      </ol>
      <button className="button primary" onClick={onAddAccount}>
        <Plus size={16} />
        Add your first account
      </button>
      <p className="form-footnote">
        Everything is saved on this device only. You can also restore a backup from Settings.
      </p>
    </section>
  );
}

function KpiGrid({
  workspace,
  range,
  account,
  summary,
  previous,
  hasComparison,
  openModal,
}: PageProps) {
  const { format } = useMoney();
  const { transactions, accounts } = workspace;
  const sparklines = useMemo(() => {
    const balances = getBalanceSeries(transactions, accounts, range, account);
    const cashflow = getCashFlow(transactions, range, account);
    const cumulativeIncome = cashflow.reduce<number[]>(
      (totals, point) => [...totals, (totals[totals.length - 1] ?? 0) + point.income],
      []
    );
    return {
      balance: balances.map(point => point.balance),
      income: cumulativeIncome,
      expenses: cashflow.map(point => point.expenses),
      savings: cashflow.map(point =>
        point.income ? ((point.income - point.expenses) / point.income) * 100 : 0
      ),
    };
  }, [transactions, accounts, range, account]);

  return (
    <div className="kpi-grid">
      {(['balance', 'income', 'expenses', 'savings'] as const).map((key, i) => {
        const Icon = METRIC_ICONS[key];
        const change =
          key === 'savings'
            ? previous.income > 0
              ? summary.savings - previous.savings
              : null
            : previous[key]
              ? ((summary[key] - previous[key]) / Math.abs(previous[key])) * 100
              : null;
        const showTrend = hasComparison && change !== null;
        const positive = key === 'expenses' ? (change ?? 0) <= 0 : (change ?? 0) >= 0;
        return (
          <motion.button
            className="kpi-card"
            key={key}
            onClick={() => openModal({ type: 'metric', metric: key })}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06, duration: 0.35 }}
          >
            <span className="kpi-top">
              <span>{METRIC_LABELS[key]}</span>
              <span className={`kpi-icon kpi-icon-${key}`}>
                <Icon size={17} strokeWidth={1.7} />
              </span>
            </span>
            <span className="kpi-value">
              {key === 'savings' ? `${summary.savings.toFixed(1)}%` : format(summary[key])}
            </span>
            <span className="kpi-bottom">
              <span>
                <span
                  className={`trend ${showTrend ? (positive ? 'trend-positive' : 'trend-negative') : ''}`}
                >
                  {showTrend ? (
                    <>
                      {(change ?? 0) >= 0 ? <ArrowUp size={11} /> : <ArrowDown size={11} />}
                      {Math.abs(change ?? 0).toFixed(1)}
                      {key === 'savings' ? ' pts' : '%'}
                    </>
                  ) : (
                    'N/A'
                  )}
                </span>
                <span className="comparison-label">
                  {hasComparison ? 'vs. previous period' : 'No earlier data'}
                </span>
              </span>
              <Sparkline
                values={sparklines[key]}
                color={key === 'expenses' ? '#929d8b' : '#4b926c'}
                id={key}
              />
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

export function OverviewPage(
  props: PageProps & { report?: boolean; onDownload: () => void; onImport: () => void }
) {
  const { workspace, range, account, filtered, summary, hasComparison, openModal, navigate } =
    props;
  const { format } = useMoney();
  const { transactions, accounts, categories } = workspace;
  if (!accounts.length) return <Welcome onAddAccount={() => openModal({ type: 'account-form' })} />;
  const chartProps = { transactions, accounts, range, account };

  return (
    <>
      {!transactions.length && (
        <div className="setup-banner">
          <span>
            <strong>You&apos;re all set.</strong> Record your first transaction to see your numbers
            come to life.
          </span>
          <div>
            <button className="button" onClick={props.onImport}>
              <Upload size={15} />
              Import CSV
            </button>
            <button
              className="button primary"
              onClick={() => openModal({ type: 'transaction-form' })}
            >
              <Plus size={15} />
              Add transaction
            </button>
          </div>
        </div>
      )}
      <KpiGrid {...props} />
      <div className="primary-chart-grid">
        <BalanceChart {...chartProps} hasComparison={hasComparison} />
        <SpendingChart
          transactions={transactions}
          categories={categories}
          range={range}
          account={account}
          onCategory={props.selectCategory}
        />
      </div>
      {!props.report ? (
        <div className="secondary-grid">
          <CashFlowChart transactions={transactions} range={range} account={account} />
          <TransactionsTable
            transactions={filtered}
            accounts={accounts}
            categories={categories}
            onSelect={transaction => openModal({ type: 'transaction', id: transaction.id })}
            onViewAll={() => navigate('Transactions')}
          />
        </div>
      ) : (
        <div className="report-bottom-grid">
          <CashFlowChart transactions={transactions} range={range} account={account} />
          <section className="report-summary">
            <span className="report-icon">
              <Leaf size={25} />
            </span>
            <div className="eyebrow">YOUR PERIOD IN PERSPECTIVE</div>
            <h2>
              {summary.net >= 0
                ? "You're making room for more."
                : 'A little awareness goes a long way.'}
            </h2>
            <p>
              {summary.income === 0 && summary.expenses === 0
                ? 'There is no income or spending recorded in this period yet.'
                : summary.net >= 0
                  ? `You kept ${format(summary.net)} this period. That's ${summary.savings.toFixed(1)}% of everything you earned.`
                  : `You spent ${format(-summary.net)} more than you earned this period. Your budgets are a good place to find some breathing room.`}
            </p>
            <button className="button primary" onClick={props.onDownload}>
              <Download size={16} />
              Download your transactions
            </button>
            <small>
              {filtered.length} transactions across{' '}
              {account === 'all'
                ? `${accounts.length} account${accounts.length === 1 ? '' : 's'}`
                : '1 account'}
              <span />
              {rangeLabel(range)}
            </small>
          </section>
        </div>
      )}
      {!props.report && transactions.length > 0 && filtered.length === 0 && (
        <p className="period-hint">
          Nothing recorded between these dates.{' '}
          <button className="text-button" onClick={() => navigate('Transactions')}>
            See all transactions <ArrowRight size={13} />
          </button>
        </p>
      )}
    </>
  );
}
