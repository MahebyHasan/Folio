import { useState, type FormEvent } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Check, Plus } from 'lucide-react';
import {
  CATEGORY_COLORS,
  isValidDate,
  makeTransfer,
  newId,
  todayISO,
  type Category,
  type Transaction,
  type TransactionKind,
} from '../data';
import { parseAmount, toDecimalString } from '../money';
import { useMoney } from '../hooks/useMoney';
import type { Workspace } from '../hooks/useWorkspace';

const KIND_OPTIONS: { kind: TransactionKind; label: string; icon: typeof ArrowUpRight }[] = [
  { kind: 'expense', label: 'Expense', icon: ArrowUpRight },
  { kind: 'income', label: 'Income', icon: ArrowDownLeft },
  { kind: 'transfer', label: 'Transfer', icon: ArrowLeftRight },
];

export function TransactionForm({
  workspace,
  transactionId,
  defaultAccountId,
  defaultCategoryId,
  onSaved,
  onAddAccount,
}: {
  workspace: Workspace;
  /** Edit this transaction; omit to add a new one. */
  transactionId?: string;
  defaultAccountId?: string;
  /** Preselect this category (used by the Donation and loan pages). */
  defaultCategoryId?: string;
  onSaved: (message: string) => void;
  onAddAccount: () => void;
}) {
  const { accounts, categories, transactions } = workspace;
  const { symbol } = useMoney();
  const editing = transactions.find(t => t.id === transactionId);
  const counterpart = editing?.transferId
    ? transactions.find(t => t.transferId === editing.transferId && t.id !== editing.id)
    : undefined;
  const fromLeg = editing && editing.amount < 0 ? editing : counterpart;
  const toLeg = editing && editing.amount < 0 ? counterpart : editing;
  const firstAccount = accounts.find(a => a.id === defaultAccountId)?.id ?? accounts[0]?.id ?? '';
  const firstCategory = (kind: TransactionKind) => categories.find(c => c.kind === kind)?.id ?? '';
  // The page that opened this form may have preselected a category; the entry type must match it,
  // otherwise an income category would be filed as an expense and never reach total income.
  const presetCategory = defaultCategoryId
    ? categories.find(c => c.id === defaultCategoryId)
    : undefined;

  const [kind, setKind] = useState<TransactionKind>(
    editing?.kind ?? presetCategory?.kind ?? 'expense'
  );
  const [name, setName] = useState(editing?.name ?? '');
  const [amount, setAmount] = useState(editing ? toDecimalString(Math.abs(editing.amount)) : '');
  const [date, setDate] = useState(editing?.date ?? todayISO());
  const [accountId, setAccountId] = useState(
    editing?.kind === 'transfer'
      ? (fromLeg?.accountId ?? firstAccount)
      : (editing?.accountId ?? firstAccount)
  );
  const [toAccountId, setToAccountId] = useState(
    toLeg?.accountId ?? accounts.find(a => a.id !== firstAccount)?.id ?? ''
  );
  const [categoryId, setCategoryId] = useState(
    editing ? (editing.categoryId ?? '') : (defaultCategoryId ?? firstCategory('expense'))
  );
  const [note, setNote] = useState(editing?.note ?? '');
  const [error, setError] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState('');

  if (!accounts.length) {
    return (
      <div className="form-empty">
        <p className="form-intro">
          Transactions belong to an account, such as a bank account, bKash or cash. Add your first
          account to get started.
        </p>
        <button className="button primary full-width" onClick={onAddAccount}>
          <Plus size={16} />
          Add an account
        </button>
      </div>
    );
  }

  function changeKind(next: TransactionKind) {
    setKind(next);
    if (next !== 'transfer') {
      const current = categories.find(c => c.id === categoryId);
      setCategoryId(current?.kind === next ? categoryId : firstCategory(next));
    }
    setAddingCategory(false);
    setNewCategoryName('');
    setCategoryError('');
    setError('');
  }

  /** Creates a category of the current kind and selects it for this transaction. */
  function createCategory() {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return setCategoryError('Please give the category a name.');
    const duplicate = categories.some(
      c => c.kind === kind && c.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) return setCategoryError('A category with this name already exists.');
    const created: Category = {
      id: newId('cat'),
      name: trimmed,
      kind: kind === 'income' ? 'income' : 'expense',
      color: CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length],
      budget: 0,
    };
    workspace.saveCategory(created);
    setCategoryId(created.id);
    setNewCategoryName('');
    setAddingCategory(false);
    setCategoryError('');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = parseAmount(amount);
    const trimmed = name.trim();
    if (!trimmed) return setError('Please add a short description.');
    if (value === null || value <= 0) {
      return setError('Please enter an amount greater than zero, like 1250 or 1250.50.');
    }
    if (!isValidDate(date)) return setError('Please choose a valid date.');
    if (!accounts.some(a => a.id === accountId)) return setError('Please choose an account.');
    const replaced = [editing?.id, counterpart?.id].filter((id): id is string => !!id);

    if (kind === 'transfer') {
      if (!accounts.some(a => a.id === toAccountId) || toAccountId === accountId) {
        return setError('Please choose two different accounts for a transfer.');
      }
      workspace.saveTransactions(
        makeTransfer({
          date,
          name: trimmed,
          amount: value,
          fromId: accountId,
          toId: toAccountId,
          note: note.trim() || undefined,
          transferId: editing?.transferId,
        }),
        replaced
      );
    } else {
      const transaction: Transaction = {
        id: editing && editing.kind !== 'transfer' ? editing.id : newId('txn'),
        date,
        name: trimmed,
        amount: kind === 'income' ? value : -value,
        kind,
        accountId,
        categoryId: categoryId || null,
      };
      if (note.trim()) transaction.note = note.trim();
      workspace.saveTransactions([transaction], replaced);
    }
    onSaved(editing ? 'Transaction updated.' : 'Transaction added. Your overview is up to date.');
  }

  const canTransfer = accounts.length > 1;
  return (
    <form className="entry-form" onSubmit={submit} noValidate>
      <div className="segmented-control form-segment three-way" role="group" aria-label="Type">
        {KIND_OPTIONS.map(({ kind: option, label, icon: Icon }) => (
          <button
            key={option}
            type="button"
            className={kind === option ? 'selected' : ''}
            aria-pressed={kind === option}
            disabled={option === 'transfer' && !canTransfer}
            title={
              option === 'transfer' && !canTransfer
                ? 'Add a second account to record transfers'
                : undefined
            }
            onClick={() => changeKind(option)}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>
      <label className="field-label" htmlFor="tx-name">
        Description
      </label>
      <input
        id="tx-name"
        className="form-input"
        maxLength={120}
        placeholder={
          kind === 'income'
            ? 'e.g. Monthly salary'
            : kind === 'transfer'
              ? 'e.g. Cash withdrawal'
              : 'e.g. Weekly groceries'
        }
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <div className="form-grid">
        <div>
          <label className="field-label" htmlFor="tx-amount">
            Amount ({symbol})
          </label>
          <input
            id="tx-amount"
            className="form-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="tx-date">
            Date
          </label>
          <input
            id="tx-date"
            className="form-input"
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </div>
      </div>
      <div className={kind === 'transfer' ? 'form-grid' : undefined}>
        <div>
          <label className="field-label" htmlFor="tx-account">
            {kind === 'transfer' ? 'From account' : 'Account'}
          </label>
          <select
            id="tx-account"
            className="form-input"
            value={accountId}
            onChange={e => setAccountId(e.target.value)}
          >
            {accounts.map(a => (
              <option value={a.id} key={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </div>
        {kind === 'transfer' && (
          <div>
            <label className="field-label" htmlFor="tx-to-account">
              To account
            </label>
            <select
              id="tx-to-account"
              className="form-input"
              value={toAccountId}
              onChange={e => setToAccountId(e.target.value)}
            >
              {accounts.map(a => (
                <option value={a.id} key={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {kind !== 'transfer' && (
        <>
          <div className="field-label-row">
            <label className="field-label" htmlFor="tx-category">
              Category
            </label>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setAddingCategory(!addingCategory);
                setCategoryError('');
              }}
              aria-expanded={addingCategory}
            >
              <Plus size={13} />
              New
            </button>
          </div>
          <select
            id="tx-category"
            className="form-input"
            value={categoryId}
            onChange={e => setCategoryId(e.target.value)}
          >
            {categories
              .filter(c => c.kind === kind)
              .map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            <option value="">Uncategorized</option>
          </select>
          {addingCategory && (
            <div className="inline-category">
              <input
                id="tx-new-category"
                className="form-input"
                maxLength={40}
                autoComplete="off"
                aria-label="New category name"
                placeholder="New category name"
                value={newCategoryName}
                onChange={e => {
                  setNewCategoryName(e.target.value);
                  setCategoryError('');
                }}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    createCategory();
                  }
                }}
              />
              <button
                type="button"
                className="button primary small-button"
                onClick={createCategory}
              >
                Add
              </button>
            </div>
          )}
          {categoryError && (
            <p className="form-error" role="alert">
              {categoryError}
            </p>
          )}
        </>
      )}
      <label className="field-label" htmlFor="tx-note">
        Note (optional)
      </label>
      <textarea
        id="tx-note"
        rows={2}
        maxLength={500}
        value={note}
        onChange={e => setNote(e.target.value)}
      />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full-width form-submit" type="submit">
        {editing ? <Check size={16} /> : <Plus size={16} />}
        {editing ? 'Save changes' : 'Add transaction'}
      </button>
      {kind === 'transfer' && (
        <p className="form-footnote">
          Transfers move money between your own accounts. They are not counted as income or
          spending.
        </p>
      )}
    </form>
  );
}
