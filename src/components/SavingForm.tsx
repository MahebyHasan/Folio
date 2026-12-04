import { useState, type FormEvent } from 'react';
import { Check, PiggyBank, Plus } from 'lucide-react';
import { SAVING_FREQUENCIES, isValidDate, todayISO, type SavingFrequency } from '../data';
import { parseAmount, toDecimalString } from '../money';
import { useMoney } from '../hooks/useMoney';
import type { Workspace } from '../hooks/useWorkspace';

export function SavingForm({
  workspace,
  savingId,
  onSaved,
  onAddAccount,
}: {
  workspace: Workspace;
  /** Edit this deposit; omit to add a new one. */
  savingId?: string;
  onSaved: (message: string) => void;
  onAddAccount: () => void;
}) {
  const { accounts, transactions } = workspace;
  const { symbol } = useMoney();
  const editing = transactions.find(t => t.id === savingId && t.kind === 'saving');
  const [name, setName] = useState(editing?.name ?? '');
  const [amount, setAmount] = useState(editing ? toDecimalString(Math.abs(editing.amount)) : '');
  const [date, setDate] = useState(editing?.date ?? todayISO());
  const [accountId, setAccountId] = useState(editing?.accountId ?? accounts[0]?.id ?? '');
  const [frequency, setFrequency] = useState<SavingFrequency>(editing?.frequency ?? 'monthly');
  const [note, setNote] = useState(editing?.note ?? '');
  const [error, setError] = useState('');

  if (!accounts.length) {
    return (
      <div className="form-empty">
        <p className="form-intro">
          Savings leave one of your accounts, so you need at least one account first.
        </p>
        <button className="button primary full-width" onClick={onAddAccount}>
          <Plus size={16} />
          Add an account
        </button>
      </div>
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = parseAmount(amount);
    const trimmed = name.trim();
    if (!trimmed) return setError('Please give this deposit a name, like "DPS — 2026".');
    if (value === null || value <= 0) {
      return setError('Please enter an amount greater than zero, like 5000 or 5000.50.');
    }
    if (!isValidDate(date)) return setError('Please choose a valid date.');
    if (!accounts.some(a => a.id === accountId)) return setError('Please choose an account.');
    workspace.saveSaving({
      id: editing?.id,
      date,
      name: trimmed,
      amount: value,
      accountId,
      frequency,
      note,
    });
    onSaved(editing ? 'Deposit updated.' : 'Deposit recorded. Your balance has been updated.');
  }

  return (
    <form className="entry-form" onSubmit={submit} noValidate>
      <p className="form-intro">
        <PiggyBank size={15} /> Money you set aside leaves the chosen account, but is never counted
        as spending.
      </p>
      <label className="field-label" htmlFor="saving-name">
        Scheme or purpose
      </label>
      <input
        id="saving-name"
        className="form-input"
        maxLength={120}
        placeholder="e.g. DPS 2026, Emergency fund"
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <div className="form-grid">
        <div>
          <label className="field-label" htmlFor="saving-amount">
            Amount ({symbol})
          </label>
          <input
            id="saving-amount"
            className="form-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            onChange={e => setAmount(e.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="saving-date">
            Date
          </label>
          <input
            id="saving-date"
            className="form-input"
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
          />
        </div>
      </div>
      <label className="field-label" htmlFor="saving-account">
        From account
      </label>
      <select
        id="saving-account"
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
      <div className="field-label" id="saving-frequency-label">
        Frequency
      </div>
      <div
        className="segmented-control form-segment"
        role="group"
        aria-labelledby="saving-frequency-label"
      >
        {SAVING_FREQUENCIES.map(option => (
          <button
            key={option.id}
            type="button"
            className={frequency === option.id ? 'selected' : ''}
            aria-pressed={frequency === option.id}
            onClick={() => setFrequency(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <label className="field-label" htmlFor="saving-note">
        Note (optional)
      </label>
      <textarea
        id="saving-note"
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
        {editing ? 'Save deposit' : 'Record deposit'}
      </button>
    </form>
  );
}
