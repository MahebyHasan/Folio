import { useMemo } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, HeartHandshake, Plus } from 'lucide-react';
import { categorySummary, filterTransactions } from '../data';
import { TransactionsTable } from '../components/Transactions';
import { useMoney } from '../hooks/useMoney';
import type { PageProps } from './types';

/**
 * A focused page for one category: how much moved, how often, and the transactions themselves.
 * Shared by the Donation and loan menus.
 */
export function CategoryPage({
  title,
  eyebrow,
  categoryId,
  emptyCopy,
  ...props
}: PageProps & {
  title: string;
  eyebrow: string;
  categoryId: string;
  emptyCopy: string;
}) {
  const { workspace, range, account, openModal, navigate } = props;
  const { format } = useMoney();
  const { transactions, accounts, categories } = workspace;
  const category = categories.find(c => c.id === categoryId);
  const summary = useMemo(
    () => categorySummary(transactions, categories, range, account, categoryId),
    [transactions, categories, range, account, categoryId]
  );
  const rows = useMemo(
    () => filterTransactions(transactions, range, account).filter(t => t.categoryId === categoryId),
    [transactions, range, account, categoryId]
  );
  const peak = Math.max(1, ...summary.series.map(point => point.amount));
  const money = (value: number) => format(value);

  return (
    <>
      <div className="section-intro">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h2>{money(summary.total)}</h2>
          <p>
            {summary.count
              ? `${summary.count} entr${summary.count === 1 ? 'y' : 'ies'} in ${category?.name ?? title} for this period.`
              : emptyCopy}
          </p>
        </div>
        <button
          className="button primary"
          onClick={() => openModal({ type: 'transaction-form', category: categoryId })}
        >
          <Plus size={16} />
          Add {title.toLowerCase()}
        </button>
      </div>

      {summary.series.length > 0 && (
        <section className="panel category-trend" aria-label={`${title} by month`}>
          <div className="panel-heading">
            <div>
              <h2>Month by month</h2>
              <p>How {title.toLowerCase()} moved during this period.</p>
            </div>
          </div>
          <div className="category-bars">
            {summary.series.map(point => (
              <div className="category-bar" key={point.month}>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${(point.amount / peak) * 100}%` }}
                  transition={{ duration: 0.6 }}
                  style={{ background: category?.color ?? 'var(--chart-accent)' }}
                  title={`${point.label}: ${money(point.amount)}`}
                />
                <span>{point.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <TransactionsTable
        transactions={rows}
        accounts={accounts}
        categories={categories}
        onSelect={transaction => openModal({ type: 'transaction', id: transaction.id })}
        full
        initialCategory={categoryId}
        onAdd={() => openModal({ type: 'transaction-form', category: categoryId })}
      />

      <p className="period-hint">
        <HeartHandshake size={13} /> Showing only {title.toLowerCase()} entries.{' '}
        <button className="text-button" onClick={() => navigate('Transactions')}>
          See all transactions <ArrowRight size={13} />
        </button>
      </p>
    </>
  );
}
