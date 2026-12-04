import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Pencil,
  PiggyBank,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  UNCATEGORIZED,
  categoryLabel,
  findCategory,
  formatDate,
  frequencyLabel,
  type Account,
  type Category,
  type Transaction,
} from '../data';
import { useMoney } from '../hooks/useMoney';

/** Coloured initial of the category (or a transfer arrow) in front of a transaction. */
export function TransactionIcon({
  transaction,
  categories,
  small = false,
}: {
  transaction: Transaction;
  categories: Category[];
  small?: boolean;
}) {
  const category = findCategory(categories, transaction.categoryId);
  const isTransfer = transaction.kind === 'transfer';
  const isSaving = transaction.kind === 'saving';
  const color = isTransfer ? null : (category?.color ?? UNCATEGORIZED.color);
  return (
    <span
      className={`merchant-icon transaction-icon ${small ? 'small' : ''}`}
      aria-hidden="true"
      style={color ? { color, background: `${color}1f`, borderColor: `${color}40` } : undefined}
    >
      {isTransfer ? (
        <ArrowLeftRight />
      ) : isSaving ? (
        <PiggyBank />
      ) : (
        (category?.name ?? transaction.name).trim().charAt(0).toUpperCase()
      )}
    </span>
  );
}

function SignedAmount({ transaction }: { transaction: Transaction }) {
  const { format } = useMoney();
  return (
    <>
      {transaction.amount > 0 ? '+' : '-'}
      {format(Math.abs(transaction.amount))}
    </>
  );
}

type SortKey = 'date' | 'name' | 'category' | 'amount';
type Props = {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  onSelect: (transaction: Transaction) => void;
  onViewAll?: () => void;
  full?: boolean;
  initialCategory?: string;
  onClearCategory?: () => void;
  onAdd?: () => void;
};

export function TransactionsTable({
  transactions,
  accounts,
  categories,
  onSelect,
  onViewAll,
  full = false,
  initialCategory = 'all',
  onClearCategory,
  onAdd,
}: Props) {
  const { format } = useMoney();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory);
  const [kind, setKind] = useState('all');
  const [showFilters, setShowFilters] = useState(full);
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);
  const pageSize = full ? 10 : 5;
  const accountName = (id: string) => accounts.find(a => a.id === id)?.name ?? 'Deleted account';

  useEffect(() => {
    setCategory(initialCategory);
    if (initialCategory !== 'all') setShowFilters(true);
  }, [initialCategory]);
  // Only a different selection resets the page; editing a note keeps your place.
  useEffect(() => {
    setPage(0);
  }, [query, category, kind, pageSize]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matchesCategory = (t: Transaction) => {
      if (category === 'all') return true;
      if (category === 'transfer') return t.kind === 'transfer';
      if (category === 'saving') return t.kind === 'saving';
      if (category === UNCATEGORIZED.id) {
        return (
          t.kind !== 'transfer' && t.kind !== 'saving' && !findCategory(categories, t.categoryId)
        );
      }
      return t.categoryId === category;
    };
    const text = (t: Transaction) =>
      `${t.name} ${t.note ?? ''} ${categoryLabel(categories, t)} ${accountName(t.accountId)}`.toLowerCase();
    return transactions
      .filter(
        t =>
          matchesCategory(t) &&
          (kind === 'all' || t.kind === kind) &&
          (!needle || text(t).includes(needle))
      )
      .sort((a, b) => {
        const comparison =
          sortKey === 'amount'
            ? a.amount - b.amount
            : sortKey === 'category'
              ? categoryLabel(categories, a).localeCompare(categoryLabel(categories, b))
              : String(a[sortKey]).localeCompare(String(b[sortKey]));
        return comparison * (sortDirection === 'asc' ? 1 : -1);
      });
    // accountName only depends on accounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, accounts, categories, category, kind, query, sortKey, sortDirection]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const sort = (key: SortKey) => {
    setSortKey(key);
    setSortDirection(sortKey === key && sortDirection === 'desc' ? 'asc' : 'desc');
  };
  const reset = () => {
    setQuery('');
    setCategory('all');
    setKind('all');
    onClearCategory?.();
  };
  const sortIcon = (key: SortKey) =>
    sortKey === key ? (
      <ArrowDown size={11} className={sortDirection === 'asc' ? 'sort-up' : ''} />
    ) : (
      <ArrowUpDown size={10} />
    );
  const filtering = query !== '' || category !== 'all' || kind !== 'all';

  return (
    <section
      className={`panel transactions-panel ${full ? 'full-table' : ''}`}
      aria-label="Transactions"
    >
      <div className="panel-heading">
        <div>
          <h2>
            {full ? 'Your transactions' : 'Recent transactions'}
            <span className="count-label">{filtered.length}</span>
          </h2>
          {full && <p>Every income, expense and transfer in this period.</p>}
        </div>
        <div className="table-actions">
          <button
            className={`icon-button small-button ${showFilters ? 'active-filter' : ''}`}
            onClick={() => setShowFilters(!showFilters)}
            aria-label="Filter transactions"
            aria-pressed={showFilters}
            title="Filter transactions"
          >
            <SlidersHorizontal size={15} />
          </button>
          {full && onAdd ? (
            <button className="button primary small-button" onClick={onAdd}>
              <Plus size={14} />
              Add transaction
            </button>
          ) : (
            <button className="text-button" onClick={onViewAll}>
              View all
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
      {showFilters && (
        <div className="table-filters">
          <div className="table-search">
            <Search size={14} />
            <input
              aria-label="Search transactions in table"
              placeholder="Search transactions..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            {query && (
              <button aria-label="Clear search" onClick={() => setQuery('')}>
                <X size={13} />
              </button>
            )}
          </div>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            <option value="all">All categories</option>
            {categories.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value={UNCATEGORIZED.id}>{UNCATEGORIZED.name}</option>
            <option value="transfer">Transfers</option>
            <option value="saving">Savings</option>
          </select>
          <select
            aria-label="Filter by transaction type"
            value={kind}
            onChange={e => setKind(e.target.value)}
          >
            <option value="all">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expenses</option>
            <option value="transfer">Transfers</option>
            <option value="saving">Savings</option>
          </select>
          {filtering && (
            <button
              className="reset-filters"
              onClick={reset}
              title="Reset table filters"
              aria-label="Reset table filters"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {(['name', 'category', 'date', 'amount'] as const).map(key => (
                <th
                  key={key}
                  className={key === 'amount' ? 'amount-cell' : ''}
                  aria-sort={
                    sortKey === key
                      ? sortDirection === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                >
                  <button onClick={() => sort(key)}>
                    {key === 'name' ? 'Transaction' : key.charAt(0).toUpperCase() + key.slice(1)}
                    {sortIcon(key)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered
              .slice(currentPage * pageSize, (currentPage + 1) * pageSize)
              .map(transaction => (
                <tr
                  key={transaction.id}
                  onClick={() => onSelect(transaction)}
                  tabIndex={0}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(transaction);
                    }
                  }}
                  aria-label={`View ${transaction.name}, ${transaction.amount > 0 ? '+' : '-'}${format(Math.abs(transaction.amount))}`}
                >
                  <td>
                    <div className="merchant-cell">
                      <TransactionIcon transaction={transaction} categories={categories} />
                      <span>
                        <strong>{transaction.name}</strong>
                        <small>{accountName(transaction.accountId)}</small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <span className={`category-tag category-${transaction.kind}`}>
                      <i />
                      {categoryLabel(categories, transaction)}
                    </span>
                  </td>
                  <td className="date-cell">
                    {formatDate(transaction.date, { month: 'short', day: 'numeric' })}
                    {full && <span className="date-year">, {transaction.date.slice(0, 4)}</span>}
                  </td>
                  <td
                    className={`amount-cell ${transaction.kind === 'income' ? 'income-amount' : ''}`}
                  >
                    <SignedAmount transaction={transaction} />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && (
        <div className="table-empty">
          <Search size={25} />
          {filtering ? (
            <>
              <strong>No transactions found</strong>
              <p>Try another search or adjust your filters.</p>
              <button className="text-button" onClick={reset}>
                Clear table filters
                <ArrowRight size={14} />
              </button>
            </>
          ) : (
            <>
              <strong>No transactions in this period</strong>
              <p>Add one, import a CSV file, or choose a different date range.</p>
              {onAdd && (
                <button className="text-button" onClick={onAdd}>
                  Add a transaction
                  <ArrowRight size={14} />
                </button>
              )}
            </>
          )}
        </div>
      )}
      <div className="table-footer">
        <span>
          {filtered.length
            ? `${currentPage * pageSize + 1}-${Math.min((currentPage + 1) * pageSize, filtered.length)} of ${filtered.length} transactions`
            : '0 transactions'}
        </span>
        <div className="pagination">
          <button
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
          </button>
          {full && (
            <span>
              {currentPage + 1} / {pages}
            </span>
          )}
          <button
            disabled={currentPage >= pages - 1}
            onClick={() => setPage(currentPage + 1)}
            aria-label="Next page"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}

export function TransactionDetail({
  transaction,
  counterpart,
  accounts,
  categories,
  onSaveNote,
  onEdit,
  onDelete,
}: {
  transaction: Transaction;
  /** The other leg, when this is a transfer between two accounts. */
  counterpart: Transaction | null;
  accounts: Account[];
  categories: Category[];
  onSaveNote: (note: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [note, setNote] = useState(transaction.note || '');
  const [saved, setSaved] = useState(false);
  const accountName = (id: string) => accounts.find(a => a.id === id)?.name ?? 'Deleted account';
  const from = transaction.amount < 0 ? transaction : counterpart;
  const to = transaction.amount < 0 ? counterpart : transaction;
  return (
    <div className="transaction-detail">
      <div className="detail-merchant">
        <TransactionIcon transaction={transaction} categories={categories} />
        <div>
          <h3>{transaction.name}</h3>
          <p>{categoryLabel(categories, transaction)}</p>
        </div>
      </div>
      <div className={`detail-amount ${transaction.kind === 'income' ? 'text-green' : ''}`}>
        <SignedAmount transaction={transaction} />
      </div>
      <dl className="detail-list">
        <div>
          <dt>Date</dt>
          <dd>{formatDate(transaction.date)}</dd>
        </div>
        {transaction.kind === 'transfer' ? (
          <>
            <div>
              <dt>From</dt>
              <dd>{from ? accountName(from.accountId) : 'Not recorded'}</dd>
            </div>
            <div>
              <dt>To</dt>
              <dd>{to ? accountName(to.accountId) : 'Not recorded'}</dd>
            </div>
          </>
        ) : (
          <div>
            <dt>Account</dt>
            <dd>{accountName(transaction.accountId)}</dd>
          </div>
        )}
        <div>
          <dt>Type</dt>
          <dd className="capitalize">
            {transaction.kind === 'income' ? (
              <ArrowDownLeft size={14} />
            ) : transaction.kind === 'expense' ? (
              <ArrowUpRight size={14} />
            ) : transaction.kind === 'saving' ? (
              <PiggyBank size={14} />
            ) : (
              <ArrowLeftRight size={14} />
            )}
            {transaction.kind === 'saving' ? 'Savings' : transaction.kind}
          </dd>
        </div>
        {transaction.kind === 'saving' && transaction.frequency && (
          <div>
            <dt>Frequency</dt>
            <dd>{frequencyLabel(transaction.frequency)}</dd>
          </div>
        )}
      </dl>
      <label className="field-label" htmlFor="transaction-note">
        Note
      </label>
      <textarea
        id="transaction-note"
        placeholder="What was this for?"
        maxLength={500}
        value={note}
        onChange={e => {
          setNote(e.target.value);
          setSaved(false);
        }}
        rows={3}
      />
      <button
        className="button primary full-width"
        onClick={() => {
          onSaveNote(note);
          setSaved(true);
        }}
      >
        {saved ? (
          <>
            <Check size={16} />
            Note saved
          </>
        ) : (
          'Save note'
        )}
      </button>
      <div className="detail-actions">
        <button className="button" onClick={onEdit}>
          <Pencil size={14} />
          Edit
        </button>
        <button className="button danger-button" onClick={onDelete}>
          <Trash2 size={14} />
          Delete
        </button>
      </div>
    </div>
  );
}
