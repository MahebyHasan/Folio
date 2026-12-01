import { useRef, useState, type Dispatch, type SetStateAction, type FormEvent } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Command,
  Download,
  Moon,
  Plus,
  Search,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import {
  ACCOUNTS,
  CATEGORIES,
  DEMO_BOUNDS,
  TODAY,
  filterTransactions,
  formatDate,
  getSummary,
  money,
  previousRange,
  rangeLabel,
  type AccountId,
  type DateRange,
  type Goal,
  type Transaction,
} from '../data';
import { Dialog, Logo } from './UI';
import { MerchantIcon, TransactionDetail } from './Transactions';

export type Metric = 'balance' | 'income' | 'expenses' | 'savings';
export const METRIC_LABELS: Record<Metric, string> = {
  balance: 'Total balance',
  income: 'Total income',
  expenses: 'Total expenses',
  savings: 'Savings rate',
};
export type ModalState =
  | { type: 'transaction'; transaction: Transaction }
  | { type: 'metric'; metric: Metric }
  | { type: 'budget'; category: string }
  | { type: 'contribute'; goal: Goal }
  | { type: 'search' | 'settings' | 'help' | 'add-transaction' | 'add-goal' };
type Props = {
  modal: ModalState;
  onClose: () => void;
  onModal: (modal: ModalState) => void;
  onExplore: () => void;
  onReset: () => void;
  onDownloadBackup: () => void;
  onRestoreBackup: (file: File) => void;
  notify: (message: string) => void;
  transactions: Transaction[];
  setTransactions: Dispatch<SetStateAction<Transaction[]>>;
  setGoals: Dispatch<SetStateAction<Goal[]>>;
  budgets: Record<string, number>;
  setBudgets: Dispatch<SetStateAction<Record<string, number>>>;
  range: DateRange;
  account: string;
  name: string;
  setName: Dispatch<SetStateAction<string>>;
  theme: 'light' | 'dark';
  setTheme: Dispatch<SetStateAction<'light' | 'dark'>>;
};

export function DashboardDialog({
  modal,
  onClose,
  onModal,
  onExplore,
  onReset,
  onDownloadBackup,
  onRestoreBackup,
  notify,
  transactions,
  setTransactions,
  setGoals,
  budgets,
  setBudgets,
  range,
  account,
  name,
  setName,
  theme,
  setTheme,
}: Props) {
  const [formName, setFormName] = useState(modal.type === 'settings' ? name : '');
  const [amount, setAmount] = useState(
    modal.type === 'budget' ? String(budgets[modal.category]) : ''
  );
  const [date, setDate] = useState(range.end);
  const [formAccount, setFormAccount] = useState<AccountId>(
    account === 'all' ? 'checking' : (account as AccountId)
  );
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState('Shopping');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const selected = filterTransactions(transactions, range, account);
  const summary = getSummary(transactions, range, account);
  const previous = getSummary(transactions, previousRange(range), account);
  const searchResults = selected
    .filter(t =>
      `${t.name} ${t.description} ${t.category}`.toLowerCase().includes(query.toLowerCase())
    )
    .slice(0, 7);
  const initials =
    name
      .trim()
      .split(/\s+/)
      .map(n => n[0])
      .slice(0, 2)
      .join('') || 'AM';
  const title =
    modal.type === 'transaction'
      ? 'Transaction details'
      : modal.type === 'metric'
        ? METRIC_LABELS[modal.metric]
        : modal.type === 'budget'
          ? 'Make room for what matters.'
          : modal.type === 'contribute'
            ? 'A little closer to your goal.'
            : modal.type === 'search'
              ? 'Find a little detail.'
              : modal.type === 'settings'
                ? 'Make yourself at home.'
                : modal.type === 'help'
                  ? 'A little guidance.'
                  : modal.type === 'add-transaction'
                    ? 'Add a transaction'
                    : 'What are you saving for?';

  function submitTransaction(event: FormEvent) {
    event.preventDefault();
    const value = Number(amount);
    if (
      !formName.trim() ||
      !Number.isFinite(value) ||
      value <= 0 ||
      date < DEMO_BOUNDS.open ||
      date > TODAY
    ) {
      setError('Please add a name, a positive amount, and a date within the demo period.');
      return;
    }
    const transaction: Transaction = {
      id: `custom-${crypto.randomUUID()}`,
      date,
      name: formName.trim(),
      amount: kind === 'income' ? value : -value,
      category,
      account: formAccount,
      kind,
      description: 'Manually added',
      logo: 'custom',
      status: 'Completed',
    };
    setTransactions(current =>
      [...current, transaction].sort((a, b) => b.date.localeCompare(a.date))
    );
    onClose();
    notify('Transaction added. Your overview is up to date.');
  }

  return (
    <Dialog title={title} onClose={onClose} wide={modal.type === 'search'}>
      {modal.type === 'transaction' && (
        <TransactionDetail
          transaction={transactions.find(t => t.id === modal.transaction.id) || modal.transaction}
          onSave={note => {
            setTransactions(current =>
              current.map(t => (t.id === modal.transaction.id ? { ...t, note } : t))
            );
            notify('Your note is saved, just for you.');
          }}
        />
      )}
      {modal.type === 'metric' && (
        <div className="metric-detail">
          <span className="eyebrow">{rangeLabel(range)}</span>
          <div className="metric-detail-value">
            {modal.metric === 'savings'
              ? `${summary.savings.toFixed(1)}%`
              : money(summary[modal.metric])}
          </div>
          <p>
            {modal.metric === 'balance'
              ? 'The sum of your account balances at the end of this period, with credit card debt subtracted.'
              : modal.metric === 'income'
                ? 'All the money you earned this period. Transfers between your own accounts are not included.'
                : modal.metric === 'expenses'
                  ? 'Everything you spent this period. Transfers and credit card payments are excluded to avoid counting them twice.'
                  : 'The portion of your income left after expenses: (income minus expenses) divided by income. Transfers do not affect this number.'}
          </p>
          <div className="metric-comparison">
            <span>
              Previous period<small>{rangeLabel(previousRange(range))}</small>
            </span>
            <strong>
              {previousRange(range).start < DEMO_BOUNDS.open
                ? 'Not available'
                : modal.metric === 'savings'
                  ? `${previous.savings.toFixed(1)}%`
                  : money(previous[modal.metric])}
            </strong>
          </div>
          <h3>By account</h3>
          <div className="metric-accounts">
            {ACCOUNTS.filter(a => account === 'all' || a.id === account).map(a => {
              const s = getSummary(transactions, range, a.id);
              return (
                <div key={a.id}>
                  <span>{a.name}</span>
                  <strong>
                    {modal.metric === 'savings'
                      ? s.income
                        ? `${s.savings.toFixed(1)}%`
                        : 'No income'
                      : money(s[modal.metric])}
                  </strong>
                </div>
              );
            })}
          </div>
          <button
            className="button primary full-width"
            onClick={() => {
              onClose();
              onExplore();
            }}
          >
            Explore your transactions
            <ArrowRight size={15} />
          </button>
        </div>
      )}
      {modal.type === 'search' && (
        <div className="search-dialog">
          <div className="search-dialog-input">
            <Search size={20} />
            <input
              placeholder="A merchant, a category, a little detail..."
              aria-label="Search all transactions"
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
            {query && (
              <button onClick={() => setQuery('')} aria-label="Clear search">
                <X size={17} />
              </button>
            )}
          </div>
          <div className="search-result-label">
            {query ? 'MATCHING TRANSACTIONS' : 'RECENT TRANSACTIONS'}
            <span>{rangeLabel(range)}</span>
          </div>
          {searchResults.map(transaction => (
            <button
              className="search-result"
              key={transaction.id}
              onClick={() => onModal({ type: 'transaction', transaction })}
            >
              <MerchantIcon logo={transaction.logo} />
              <span>
                <strong>{transaction.name}</strong>
                <small>
                  {transaction.category} / {formatDate(transaction.date)}
                </small>
              </span>
              <strong className={transaction.kind === 'income' ? 'text-green' : ''}>
                {transaction.amount > 0 ? '+' : '-'}
                {money(Math.abs(transaction.amount))}
              </strong>
              <ChevronRight size={15} />
            </button>
          ))}
          {!searchResults.length && (
            <div className="table-empty">
              <Search size={28} />
              <strong>No little details found.</strong>
              <p>Try a different search, date range, or account.</p>
            </div>
          )}
          <div className="search-dialog-footer">
            <span>
              <kbd>esc</kbd> to close
            </span>
            <span>Searching your selected dates and accounts</span>
          </div>
        </div>
      )}
      {modal.type === 'settings' && (
        <form
          onSubmit={event => {
            event.preventDefault();
            if (formName.trim()) {
              setName(formName.trim());
              onClose();
              notify('Your workspace feels a little more like you.');
            }
          }}
        >
          <div className="settings-profile">
            <span className="avatar large-avatar">{initials}</span>
            <div>
              <h3>Your personal workspace</h3>
              <p>A little space to make sense of your money.</p>
            </div>
          </div>
          <label className="field-label" htmlFor="profile-name">
            Your name
          </label>
          <input
            className="form-input"
            id="profile-name"
            required
            maxLength={40}
            value={formName}
            onChange={e => setFormName(e.target.value)}
          />
          <div className="field-label">Appearance</div>
          <div className="theme-options">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={theme === 'light' ? 'chosen-theme' : ''}
            >
              <Sun size={20} />
              <span>Light</span>
              {theme === 'light' && <Check size={15} />}
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={theme === 'dark' ? 'chosen-theme' : ''}
            >
              <Moon size={20} />
              <span>Dark</span>
              {theme === 'dark' && <Check size={15} />}
            </button>
          </div>
          <div className="settings-currency">
            <span>Default currency</span>
            <strong>
              USD<small>United States Dollar</small>
            </strong>
          </div>
          <button className="button primary full-width" type="submit">
            Save preferences
            <Check size={16} />
          </button>
          <div className="settings-data">
            <span>
              Your data
              <small>Save everything to a backup file, or restore one.</small>
            </span>
            <div className="settings-data-actions">
              <button type="button" className="button" onClick={onDownloadBackup}>
                <Download size={15} />
                Back up
              </button>
              <button
                type="button"
                className="button"
                onClick={() => restoreInputRef.current?.click()}
              >
                <Upload size={15} />
                Restore
              </button>
              <input
                ref={restoreInputRef}
                type="file"
                accept=".json,application/json"
                hidden
                tabIndex={-1}
                aria-label="Restore from backup file"
                onChange={event => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) onRestoreBackup(file);
                }}
              />
            </div>
          </div>
          <div className="settings-reset">
            <span>
              Want a fresh start?
              <small>Restore the original sample data.</small>
            </span>
            <button type="button" onClick={onReset}>
              Reset demo
            </button>
          </div>
        </form>
      )}
      {modal.type === 'help' && (
        <div className="help-content">
          <div className="help-intro">
            <Logo small />
            <p>A calmer way to see your money, and make room for what matters.</p>
          </div>
          {[
            [
              'One filter. Your whole picture.',
              'Choose a date range or account at the top. Every number, chart, and transaction in your overview updates together.',
            ],
            [
              'Go a little deeper.',
              'Hover over any chart for the details. Click a spending category to see its transactions, or a summary card to understand the math.',
            ],
            [
              'Make the details yours.',
              'Search, sort, and filter your transactions. Add a note, track a purchase, adjust your budgets, or save toward something good.',
            ],
            [
              'Your data stays with you.',
              'This is a demo with realistic sample data through May 31, 2026. Changes are saved in this browser. No bank connections or external servers are involved.',
            ],
          ].map(([heading, description]) => (
            <section key={heading}>
              <h3>{heading}</h3>
              <p>{description}</p>
            </section>
          ))}
          <div className="keyboard-tip">
            <Command size={15} />
            <kbd>Ctrl / Cmd</kbd>
            <span>+</span>
            <kbd>K</kbd>
            <span>Find any transaction, anytime.</span>
          </div>
        </div>
      )}
      {modal.type === 'add-transaction' && (
        <form className="entry-form" onSubmit={submitTransaction}>
          <p className="form-intro">Keep your picture complete. Add a little detail.</p>
          <div className="segmented-control form-segment">
            <button
              type="button"
              className={kind === 'expense' ? 'selected' : ''}
              onClick={() => {
                setKind('expense');
                setCategory('Shopping');
              }}
            >
              <ArrowUpRight size={15} />
              Expense
            </button>
            <button
              type="button"
              className={kind === 'income' ? 'selected' : ''}
              onClick={() => {
                setKind('income');
                setCategory('Salary');
              }}
            >
              <ArrowDownLeft size={15} />
              Income
            </button>
          </div>
          <label className="field-label" htmlFor="new-name">
            Transaction name
          </label>
          <input
            id="new-name"
            className="form-input"
            required
            maxLength={80}
            placeholder="e.g. Saturday coffee"
            value={formName}
            onChange={e => setFormName(e.target.value)}
          />
          <div className="form-grid">
            <div>
              <label className="field-label" htmlFor="new-amount">
                Amount (USD)
              </label>
              <input
                id="new-amount"
                className="form-input"
                required
                type="number"
                min="0.01"
                max={DEMO_BOUNDS.maxAmount}
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="new-date">
                Date
              </label>
              <input
                id="new-date"
                className="form-input"
                required
                type="date"
                min={DEMO_BOUNDS.open}
                max={TODAY}
                value={date}
                onChange={e => setDate(e.target.value)}
              />
            </div>
          </div>
          <label className="field-label" htmlFor="new-account">
            Account
          </label>
          <select
            id="new-account"
            className="form-input"
            value={formAccount}
            onChange={e => setFormAccount(e.target.value as AccountId)}
          >
            {ACCOUNTS.map(a => (
              <option value={a.id} key={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <label className="field-label" htmlFor="new-category">
            Category
          </label>
          <select
            id="new-category"
            className="form-input"
            value={category}
            onChange={e => setCategory(e.target.value)}
          >
            {(kind === 'expense'
              ? CATEGORIES.map(c => c.name)
              : ['Salary', 'Freelance', 'Interest', 'Other income']
            ).map(c => (
              <option key={c}>{c}</option>
            ))}
          </select>
          {error && <p className="form-error">{error}</p>}
          <button className="button primary full-width form-submit" type="submit">
            <Plus size={16} />
            Add transaction
          </button>
          <p className="form-footnote">Your charts and balances update automatically.</p>
        </form>
      )}
      {modal.type === 'budget' && (
        <form
          onSubmit={event => {
            event.preventDefault();
            if (Number(amount) >= 0 && amount !== '') {
              setBudgets(current => ({
                ...current,
                [modal.category]: Number(amount),
              }));
              onClose();
              notify(`${modal.category} budget updated. Your plan, your pace.`);
            }
          }}
        >
          <p className="form-intro">
            Set a monthly limit for <strong>{modal.category}</strong>. It's a guide, not a rule.
          </p>
          <label className="field-label" htmlFor="budget-amount">
            Monthly budget (USD)
          </label>
          <input
            id="budget-amount"
            className="form-input large-input"
            type="number"
            min="0"
            max={DEMO_BOUNDS.maxAmount}
            step="1"
            required
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
          <p className="form-footnote">
            We'll adjust this limit to match your selected date range.
          </p>
          <button type="submit" className="button primary full-width form-submit">
            Save budget
            <Check size={16} />
          </button>
        </form>
      )}
      {modal.type === 'add-goal' && (
        <form
          onSubmit={event => {
            event.preventDefault();
            if (formName.trim() && Number(amount) > 0) {
              setGoals(current => [
                ...current,
                {
                  id: `goal-${crypto.randomUUID()}`,
                  name: formName.trim(),
                  target: Number(amount),
                  saved: 0,
                  icon: 'plane',
                },
              ]);
              onClose();
              notify('A new goal. A new possibility.');
            }
          }}
        >
          <p className="form-intro">A dream, a rainy day, or something just for you.</p>
          <label className="field-label" htmlFor="goal-name">
            Give your goal a name
          </label>
          <input
            id="goal-name"
            className="form-input"
            required
            maxLength={50}
            placeholder="e.g. A well-earned getaway"
            value={formName}
            onChange={e => setFormName(e.target.value)}
          />
          <label className="field-label" htmlFor="goal-target">
            Target amount (USD)
          </label>
          <input
            id="goal-target"
            className="form-input"
            required
            type="number"
            min="1"
            max={DEMO_BOUNDS.maxAmount}
            step="1"
            placeholder="5,000"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
          <button type="submit" className="button primary full-width form-submit">
            Plant a little possibility
            <Plus size={16} />
          </button>
        </form>
      )}
      {modal.type === 'contribute' && (
        <form
          onSubmit={event => {
            event.preventDefault();
            const value = Number(amount);
            if (value > 0 && Number.isFinite(value)) {
              setGoals(current =>
                current.map(g => (g.id === modal.goal.id ? { ...g, saved: g.saved + value } : g))
              );
              onClose();
              notify(`${money(value)} closer to ${modal.goal.name.toLowerCase()}. Keep growing.`);
            }
          }}
        >
          <p className="form-intro">
            Every little bit counts toward <strong>{modal.goal.name}</strong>.
          </p>
          <div className="contribution-summary">
            <span>Saved so far</span>
            <strong>
              {money(modal.goal.saved)}
              <small>of {money(modal.goal.target, 0)}</small>
            </strong>
          </div>
          <label className="field-label" htmlFor="contribution">
            Your contribution (USD)
          </label>
          <input
            id="contribution"
            className="form-input large-input"
            required
            type="number"
            min="0.01"
            max={DEMO_BOUNDS.maxAmount}
            step="0.01"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
          <p className="form-footnote">This records your progress. It doesn't transfer money.</p>
          <button className="button primary full-width form-submit" type="submit">
            <Plus size={16} />
            Add to your goal
          </button>
        </form>
      )}
    </Dialog>
  );
}
