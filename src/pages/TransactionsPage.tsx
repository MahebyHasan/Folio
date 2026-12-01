import { ArrowDownLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { TransactionsTable } from '../components/Transactions';
import { useMoney } from '../hooks/useMoney';
import { Welcome } from './Overview';
import type { PageProps } from './types';

export function TransactionsPage({
  workspace,
  account,
  filtered,
  summary,
  openModal,
  categoryFilter,
  onClearCategory,
}: PageProps & { categoryFilter: string; onClearCategory: () => void }) {
  const { format } = useMoney();
  if (!workspace.accounts.length) {
    return <Welcome onAddAccount={() => openModal({ type: 'account-form' })} />;
  }
  return (
    <>
      <div className="transaction-summary">
        <span>
          <i className="summary-icon income">
            <ArrowDownLeft size={17} />
          </i>
          <span>
            Money in<strong>{format(summary.income)}</strong>
          </span>
        </span>
        <span>
          <i className="summary-icon expense">
            <ArrowUpRight size={17} />
          </i>
          <span>
            Money out<strong>{format(summary.expenses)}</strong>
          </span>
        </span>
        <span>
          <i className="summary-icon">
            <ArrowRight size={17} />
          </i>
          <span>
            Net cash flow
            <strong className={summary.net >= 0 ? 'text-green' : 'text-red'}>
              {summary.net >= 0 ? '+' : ''}
              {format(summary.net)}
            </strong>
          </span>
        </span>
      </div>
      <TransactionsTable
        transactions={filtered}
        accounts={workspace.accounts}
        categories={workspace.categories}
        onSelect={transaction => openModal({ type: 'transaction', id: transaction.id })}
        full
        initialCategory={categoryFilter}
        onClearCategory={onClearCategory}
        onAdd={() =>
          openModal({
            type: 'transaction-form',
            accountId: account === 'all' ? undefined : account,
          })
        }
      />
    </>
  );
}
