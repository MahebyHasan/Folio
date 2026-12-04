import { useState, type FormEvent } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { ACCOUNT_COLORS, ACCOUNT_TYPES, ACCOUNT_TYPE_IDS, newId, type AccountType } from '../data';
import { parseAmount, toDecimalString } from '../money';
import { useConfirm } from './confirmContext';
import { useMoney } from '../hooks/useMoney';
import type { Workspace } from '../hooks/useWorkspace';

export function AccountForm({
  workspace,
  accountId,
  onSaved,
}: {
  workspace: Workspace;
  /** Edit this account; omit to add a new one. */
  accountId?: string;
  onSaved: (message: string) => void;
}) {
  const { accounts, transactions } = workspace;
  const { symbol } = useMoney();
  const confirm = useConfirm();
  const editing = accounts.find(a => a.id === accountId);
  const [name, setName] = useState(editing?.name ?? '');
  const [type, setType] = useState<AccountType>(editing?.type ?? 'bank');
  const liability = ACCOUNT_TYPES[type].liability;
  const [opening, setOpening] = useState(() => {
    if (!editing) return '';
    const shown = ACCOUNT_TYPES[editing.type].liability
      ? -editing.openingBalance
      : editing.openingBalance;
    return toDecimalString(shown);
  });
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError('Please give the account a name.');
    const duplicate = accounts.some(
      a => a.id !== editing?.id && a.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) return setError('You already have an account with this name.');
    const value = opening.trim() === '' ? 0 : parseAmount(opening, { allowNegative: !liability });
    if (value === null) {
      return setError(
        liability
          ? 'Enter the amount you owe as a positive number, like 15000.'
          : 'Enter a balance like 25000 or 25000.50.'
      );
    }
    workspace.saveAccount({
      id: editing?.id ?? newId('account'),
      name: trimmed,
      type,
      openingBalance: liability ? -value : value,
      color: editing?.color ?? ACCOUNT_COLORS[accounts.length % ACCOUNT_COLORS.length],
    });
    onSaved(editing ? 'Account updated.' : `${trimmed} added. You can now record transactions.`);
  }

  async function remove() {
    if (!editing) return;
    const own = transactions.filter(t => t.accountId === editing.id);
    const transferIds = new Set(own.map(t => t.transferId).filter(Boolean));
    const linked = transactions.filter(
      t => t.accountId !== editing.id && t.transferId && transferIds.has(t.transferId)
    ).length;
    const confirmed = await confirm({
      title: 'Delete this account?',
      confirmLabel: 'Delete account',
      message: (
        <>
          <p>
            <strong>{editing.name}</strong> will be removed.
          </p>
          {own.length > 0 && (
            <p>
              This also deletes its{' '}
              <strong>
                {own.length} transaction
                {own.length === 1 ? '' : 's'}
              </strong>
              {linked > 0 && (
                <>
                  , and the other side of{' '}
                  <strong>
                    {linked} transfer{linked === 1 ? '' : 's'}
                  </strong>{' '}
                  in your other accounts
                </>
              )}
              .
            </p>
          )}
          <p>This cannot be undone.</p>
        </>
      ),
    });
    if (!confirmed) return;
    workspace.deleteAccount(editing.id);
    onSaved(`${editing.name} deleted.`);
  }

  return (
    <form onSubmit={submit} noValidate>
      <label className="field-label" htmlFor="account-name">
        Account name
      </label>
      <input
        id="account-name"
        className="form-input"
        maxLength={60}
        placeholder="e.g. DBBL savings, bKash, Cash in hand"
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <label className="field-label" htmlFor="account-type">
        Type
      </label>
      <select
        id="account-type"
        className="form-input"
        value={type}
        onChange={e => setType(e.target.value as AccountType)}
      >
        {ACCOUNT_TYPE_IDS.map(id => (
          <option key={id} value={id}>
            {ACCOUNT_TYPES[id].label}
          </option>
        ))}
      </select>
      <label className="field-label" htmlFor="account-opening">
        {liability ? `Amount owed (${symbol})` : `Starting balance (${symbol})`}
      </label>
      <input
        id="account-opening"
        className="form-input"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        value={opening}
        onChange={e => setOpening(e.target.value)}
      />
      <p className="form-footnote">
        {liability
          ? 'What you owed on this card before the first transaction you record here.'
          : 'The balance before the first transaction you record here. Every transaction you add updates it.'}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full-width form-submit" type="submit">
        {editing ? <Check size={16} /> : <Plus size={16} />}
        {editing ? 'Save account' : 'Add account'}
      </button>
      {editing && (
        <button type="button" className="button danger-button full-width" onClick={remove}>
          <Trash2 size={15} />
          Delete account
        </button>
      )}
    </form>
  );
}
