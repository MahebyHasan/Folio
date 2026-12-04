import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Command,
  Download,
  Monitor,
  Moon,
  Search,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  categoryLabel,
  formatDate,
  getSummary,
  previousRange,
  rangeLabel,
  type CategoryKind,
  type DateRange,
} from '../data';
import { CURRENCIES, CURRENCY_CODES } from '../money';
import { THEMES } from '../storage';
import { useMoney } from '../hooks/useMoney';
import type { Workspace } from '../hooks/useWorkspace';
import { Dialog, Logo } from './UI';
import { useConfirm } from './confirmContext';
import { TransactionDetail, TransactionIcon } from './Transactions';
import { TransactionForm } from './TransactionForm';
import { AccountForm } from './AccountForm';
import { BudgetForm, CategoryForm, CategoryManager } from './CategoryForms';
import { SavingForm } from './SavingForm';
import { METRIC_LABELS, type Metric } from './metrics';

export type ModalState =
  | { type: 'transaction'; id: string }
  | { type: 'transaction-form'; id?: string; accountId?: string; category?: string }
  | { type: 'account-form'; id?: string }
  | { type: 'categories' }
  | { type: 'category-form'; id?: string; kind?: CategoryKind }
  | { type: 'budget'; categoryId: string }
  | { type: 'saving-form'; id?: string }
  | { type: 'metric'; metric: Metric }
  | { type: 'search' | 'settings' | 'help' };

type Props = {
  modal: ModalState;
  workspace: Workspace;
  range: DateRange;
  account: string;
  hasComparison: boolean;
  onClose: () => void;
  onModal: (modal: ModalState) => void;
  onExplore: () => void;
  notify: (message: string) => void;
  onDownloadBackup: () => void;
  onRestoreBackup: (file: File) => void;
  onDeleteAll: () => void;
};

function titleFor(modal: ModalState) {
  switch (modal.type) {
    case 'transaction':
      return 'Transaction details';
    case 'transaction-form':
      return modal.id ? 'Edit transaction' : 'Add a transaction';
    case 'account-form':
      return modal.id ? 'Edit account' : 'Add an account';
    case 'categories':
      return 'Categories';
    case 'category-form':
      return modal.id ? 'Edit category' : 'Add a category';
    case 'budget':
      return 'Monthly budget';
    case 'saving-form':
      return modal.id ? 'Edit deposit' : 'Record a deposit';
    case 'metric':
      return METRIC_LABELS[modal.metric];
    case 'search':
      return 'Find a transaction';
    case 'settings':
      return 'Settings';
    case 'help':
      return 'How Folio works';
  }
}

export function DashboardDialog(props: Props) {
  const { modal, workspace, onClose, onModal, notify } = props;
  const confirm = useConfirm();
  const done = (message: string) => {
    onClose();
    notify(message);
  };
  const content = (() => {
    switch (modal.type) {
      case 'transaction': {
        const transaction = workspace.transactions.find(t => t.id === modal.id);
        if (!transaction) return <p className="form-intro">This transaction no longer exists.</p>;
        const counterpart = transaction.transferId
          ? (workspace.transactions.find(
              t => t.transferId === transaction.transferId && t.id !== transaction.id
            ) ?? null)
          : null;
        return (
          <TransactionDetail
            transaction={transaction}
            counterpart={counterpart}
            accounts={workspace.accounts}
            categories={workspace.categories}
            onSaveNote={note => {
              workspace.updateNote(transaction.id, note);
              notify('Note saved.');
            }}
            onEdit={() => onModal({ type: 'transaction-form', id: transaction.id })}
            onDelete={async () => {
              const isTransfer = transaction.kind === 'transfer';
              const confirmed = await confirm({
                title: isTransfer ? 'Delete this transfer?' : 'Delete this transaction?',
                confirmLabel: isTransfer ? 'Delete both sides' : 'Delete transaction',
                message: isTransfer ? (
                  <>
                    <p>
                      <strong>{transaction.name}</strong> is a transfer between two accounts, so
                      both sides will be removed.
                    </p>
                    <p>This cannot be undone.</p>
                  </>
                ) : (
                  <>
                    <p>
                      <strong>{transaction.name}</strong> will be removed from{' '}
                      {workspace.accounts.find(a => a.id === transaction.accountId)?.name ??
                        'this account'}
                      .
                    </p>
                    <p>This cannot be undone.</p>
                  </>
                ),
              });
              if (!confirmed) return;
              workspace.deleteTransaction(transaction.id);
              done('Transaction deleted.');
            }}
          />
        );
      }
      case 'transaction-form':
        return (
          <TransactionForm
            workspace={workspace}
            transactionId={modal.id}
            defaultAccountId={modal.accountId}
            defaultCategoryId={modal.category}
            onSaved={done}
            onAddAccount={() => onModal({ type: 'account-form' })}
          />
        );
      case 'account-form':
        return <AccountForm workspace={workspace} accountId={modal.id} onSaved={done} />;
      case 'categories':
        return (
          <CategoryManager
            categories={workspace.categories}
            onEdit={id => onModal({ type: 'category-form', id })}
            onAdd={kind => onModal({ type: 'category-form', kind })}
          />
        );
      case 'category-form':
        return (
          <CategoryForm
            workspace={workspace}
            categoryId={modal.id}
            initialKind={modal.kind}
            onSaved={done}
          />
        );
      case 'budget':
        return <BudgetForm workspace={workspace} categoryId={modal.categoryId} onSaved={done} />;
      case 'saving-form':
        return (
          <SavingForm
            workspace={workspace}
            savingId={modal.id}
            onSaved={done}
            onAddAccount={() => onModal({ type: 'account-form' })}
          />
        );
      case 'metric':
        return <MetricDetail {...props} metric={modal.metric} />;
      case 'search':
        return <SearchDialog workspace={workspace} onModal={onModal} />;
      case 'settings':
        return <SettingsDialog {...props} />;
      case 'help':
        return <HelpContent />;
    }
  })();
  return (
    <Dialog title={titleFor(modal)} onClose={onClose} wide={modal.type === 'search'}>
      {content}
    </Dialog>
  );
}

function MetricDetail({
  workspace,
  range,
  account,
  hasComparison,
  metric,
  onClose,
  onExplore,
}: Props & { metric: Metric }) {
  const { format } = useMoney();
  const { transactions, accounts } = workspace;
  const summary = getSummary(transactions, accounts, range, account);
  const previous = getSummary(transactions, accounts, previousRange(range), account);
  const show = (value: { savings: number; income: number } & Record<Metric, number>) =>
    metric === 'savings'
      ? value.income > 0
        ? `${value.savings.toFixed(1)}%`
        : 'No income'
      : format(value[metric]);
  return (
    <div className="metric-detail">
      <span className="eyebrow">{rangeLabel(range)}</span>
      <div className="metric-detail-value">{show(summary)}</div>
      <p>
        {metric === 'balance'
          ? 'The sum of your account balances at the end of this period, with credit card debt subtracted.'
          : metric === 'income'
            ? 'All the money you earned this period. Transfers between your own accounts are not included.'
            : metric === 'expenses'
              ? 'Everything you spent this period. Transfers, such as credit card payments, are excluded so nothing is counted twice.'
              : 'The portion of your income left after expenses: (income minus expenses) divided by income.'}
      </p>
      <div className="metric-comparison">
        <span>
          Previous period<small>{rangeLabel(previousRange(range))}</small>
        </span>
        <strong>{hasComparison ? show(previous) : 'Not available'}</strong>
      </div>
      <h3>By account</h3>
      <div className="metric-accounts">
        {accounts
          .filter(a => account === 'all' || a.id === account)
          .map(a => (
            <div key={a.id}>
              <span>{a.name}</span>
              <strong>{show(getSummary(transactions, accounts, range, a.id))}</strong>
            </div>
          ))}
        {!accounts.length && <p className="form-footnote">No accounts yet.</p>}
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
  );
}

function SearchDialog({
  workspace,
  onModal,
}: {
  workspace: Workspace;
  onModal: (modal: ModalState) => void;
}) {
  const { format } = useMoney();
  const { transactions, accounts, categories } = workspace;
  const [query, setQuery] = useState('');
  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const accountName = (id: string) => accounts.find(a => a.id === id)?.name ?? '';
    return transactions
      .filter(
        t =>
          !needle ||
          `${t.name} ${t.note ?? ''} ${categoryLabel(categories, t)} ${accountName(t.accountId)}`
            .toLowerCase()
            .includes(needle)
      )
      .slice(0, 8);
  }, [query, transactions, accounts, categories]);
  return (
    <div className="search-dialog">
      <div className="search-dialog-input">
        <Search size={20} />
        <input
          placeholder="A name, a category, an account, a note..."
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
        {query ? 'MATCHING TRANSACTIONS' : 'MOST RECENT'}
        <span>All dates and accounts</span>
      </div>
      {results.map(transaction => (
        <button
          className="search-result"
          key={transaction.id}
          onClick={() => onModal({ type: 'transaction', id: transaction.id })}
        >
          <TransactionIcon transaction={transaction} categories={categories} />
          <span>
            <strong>{transaction.name}</strong>
            <small>
              {categoryLabel(categories, transaction)} / {formatDate(transaction.date)}
            </small>
          </span>
          <strong className={transaction.kind === 'income' ? 'text-green' : ''}>
            {transaction.amount > 0 ? '+' : '-'}
            {format(Math.abs(transaction.amount))}
          </strong>
          <ChevronRight size={15} />
        </button>
      ))}
      {!results.length && (
        <div className="table-empty">
          <Search size={28} />
          <strong>{transactions.length ? 'Nothing found.' : 'No transactions yet.'}</strong>
          <p>{transactions.length ? 'Try a different word.' : 'Add one to start searching.'}</p>
        </div>
      )}
      <div className="search-dialog-footer">
        <span>
          <kbd>esc</kbd> to close
        </span>
        <span>Searching all your transactions</span>
      </div>
    </div>
  );
}

function SettingsDialog({
  workspace,
  onClose,
  notify,
  onDownloadBackup,
  onRestoreBackup,
  onDeleteAll,
}: Props) {
  const { settings } = workspace;
  const [formName, setFormName] = useState(settings.name);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        workspace.updateSettings({ name: formName.trim().slice(0, 40) });
        onClose();
        notify('Settings saved.');
      }}
    >
      <label className="field-label" htmlFor="profile-name">
        Your name
      </label>
      <input
        className="form-input"
        id="profile-name"
        maxLength={40}
        placeholder="Used for your greeting"
        value={formName}
        onChange={e => setFormName(e.target.value)}
      />
      <div className="field-label" id="theme-label">
        Appearance
      </div>
      <div className="theme-options theme-options-three" role="group" aria-labelledby="theme-label">
        {THEMES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={settings.theme === id}
            onClick={() => workspace.updateSettings({ theme: id })}
            className={settings.theme === id ? 'chosen-theme' : ''}
          >
            {id === 'light' ? (
              <Sun size={20} />
            ) : id === 'dark' ? (
              <Moon size={20} />
            ) : (
              <Monitor size={20} />
            )}
            <span>{label}</span>
            {settings.theme === id && <Check size={15} />}
          </button>
        ))}
      </div>
      <p className="form-footnote">System follows your device&apos;s light or dark setting.</p>
      <div className="field-label" id="currency-label">
        Currency
      </div>
      <div className="theme-options" role="group" aria-labelledby="currency-label">
        {CURRENCY_CODES.map(code => (
          <button
            key={code}
            type="button"
            aria-pressed={settings.currency === code}
            onClick={() => workspace.updateSettings({ currency: code })}
            className={settings.currency === code ? 'chosen-theme' : ''}
          >
            <span className="currency-symbol">{CURRENCIES[code].symbol}</span>
            <span>
              {code}
              <small>{CURRENCIES[code].label}</small>
            </span>
            {settings.currency === code && <Check size={15} />}
          </button>
        ))}
      </div>
      <p className="form-footnote">
        Changing the currency changes how amounts are shown. Amounts are not converted.
      </p>
      <button className="button primary full-width form-submit" type="submit">
        Save settings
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
          <button type="button" className="button" onClick={() => restoreInputRef.current?.click()}>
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
          Delete all data
          <small>Removes every account, transaction and goal on this device.</small>
        </span>
        <button type="button" onClick={onDeleteAll}>
          <Trash2 size={13} />
          Delete all
        </button>
      </div>
    </form>
  );
}

function HelpContent() {
  return (
    <div className="help-content">
      <div className="help-intro">
        <Logo small />
        <p>A calm, private place to keep track of your money.</p>
      </div>
      {[
        [
          '1. Add your accounts.',
          'Add each place your money lives: bank accounts, bKash or Nagad, cash, savings, and credit cards, with their starting balance.',
        ],
        [
          '2. Record transactions.',
          'Add income and expenses as they happen, or import a CSV file. Use a transfer when money moves between your own accounts, such as a cash withdrawal or a card payment.',
        ],
        [
          '3. See the big picture.',
          'Choose a date range or account at the top. Every number, chart and list updates together. Set monthly budgets per category and track savings goals.',
        ],
        [
          'Your data stays with you.',
          'Everything is saved on this device only. Nothing is sent to a server. Use Settings > Back up regularly and keep the file somewhere safe.',
        ],
      ].map(([heading, description]) => (
        <section key={heading}>
          <h3>{heading}</h3>
          <p>{description}</p>
        </section>
      ))}
      <section className="help-about">
        <h3>About Folio</h3>
        <p>
          Version 1.0.0. Built by Maheby Hasan at{' '}
          <a href="https://theexceptional.xyz" target="_blank" rel="noreferrer">
            The Exceptional Technology
          </a>
          .
        </p>
        <p>
          Questions or feedback:{' '}
          <a href="mailto:info@theexceptional.xyz">info@theexceptional.xyz</a>
          <span className="footer-divider" />
          <a href="https://github.com/MahebyHasan/Folio" target="_blank" rel="noreferrer">
            View the source on GitHub
          </a>
        </p>
      </section>
      <div className="keyboard-tip">
        <Command size={15} />
        <kbd>Ctrl</kbd>
        <span>+</span>
        <kbd>K</kbd>
        <span>Find any transaction, anytime.</span>
      </div>
    </div>
  );
}
