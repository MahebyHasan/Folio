import { useState, type FormEvent } from 'react';
import { Check, Minus, Plus, Trash2 } from 'lucide-react';
import { newId } from '../data';
import { parseAmount, toDecimalString } from '../money';
import { useConfirm } from './confirmContext';
import { useMoney } from '../hooks/useMoney';
import type { Workspace } from '../hooks/useWorkspace';

const wholeAmount = (minor: number) => toDecimalString(minor).replace(/\.00$/, '');

export function GoalForm({
  workspace,
  goalId,
  onSaved,
}: {
  workspace: Workspace;
  goalId?: string;
  onSaved: (message: string) => void;
}) {
  const { symbol } = useMoney();
  const confirm = useConfirm();
  const editing = workspace.goals.find(g => g.id === goalId);
  const [name, setName] = useState(editing?.name ?? '');
  const [target, setTarget] = useState(editing ? wholeAmount(editing.target) : '');
  const [saved, setSaved] = useState(editing ? wholeAmount(editing.saved) : '');
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    const targetValue = parseAmount(target);
    const savedValue = saved.trim() === '' ? 0 : parseAmount(saved);
    if (!trimmed) return setError('Please give your goal a name.');
    if (targetValue === null || targetValue <= 0) {
      return setError('Enter a target amount greater than zero.');
    }
    if (savedValue === null) return setError('Enter the amount saved so far as a number.');
    workspace.saveGoal({
      id: editing?.id ?? newId('goal'),
      name: trimmed,
      target: targetValue,
      saved: savedValue,
    });
    onSaved(editing ? 'Goal updated.' : 'A new goal. A new possibility.');
  }

  return (
    <form onSubmit={submit} noValidate>
      <label className="field-label" htmlFor="goal-name">
        Goal name
      </label>
      <input
        id="goal-name"
        className="form-input"
        maxLength={50}
        placeholder="e.g. Emergency fund"
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <div className="form-grid">
        <div>
          <label className="field-label" htmlFor="goal-target">
            Target ({symbol})
          </label>
          <input
            id="goal-target"
            className="form-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder="100000"
            value={target}
            onChange={e => setTarget(e.target.value)}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="goal-saved">
            Saved so far ({symbol})
          </label>
          <input
            id="goal-saved"
            className="form-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            value={saved}
            onChange={e => setSaved(e.target.value)}
          />
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button primary full-width form-submit">
        {editing ? <Check size={16} /> : <Plus size={16} />}
        {editing ? 'Save goal' : 'Add goal'}
      </button>
      {editing && (
        <button
          type="button"
          className="button danger-button full-width"
          onClick={async () => {
            const confirmed = await confirm({
              title: 'Delete this goal?',
              confirmLabel: 'Delete goal',
              message: (
                <>
                  <p>
                    <strong>{editing.name}</strong> and its saved progress will be removed.
                  </p>
                  <p>This cannot be undone.</p>
                </>
              ),
            });
            if (!confirmed) return;
            workspace.deleteGoal(editing.id);
            onSaved(`${editing.name} deleted.`);
          }}
        >
          <Trash2 size={15} />
          Delete goal
        </button>
      )}
    </form>
  );
}

export function ContributeForm({
  workspace,
  goalId,
  onSaved,
}: {
  workspace: Workspace;
  goalId: string;
  onSaved: (message: string) => void;
}) {
  const { format, symbol } = useMoney();
  const goal = workspace.goals.find(g => g.id === goalId);
  const [amount, setAmount] = useState('');
  const [withdraw, setWithdraw] = useState(false);
  const [error, setError] = useState('');
  if (!goal) return <p className="form-intro">This goal no longer exists.</p>;

  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        const value = parseAmount(amount);
        if (value === null || value <= 0) return setError('Enter an amount greater than zero.');
        if (withdraw && value > goal.saved) {
          return setError(`You can take out at most ${format(goal.saved)}.`);
        }
        workspace.contribute(goal.id, withdraw ? -value : value);
        onSaved(
          withdraw
            ? `${format(value)} taken out of ${goal.name}.`
            : `${format(value)} closer to ${goal.name}.`
        );
      }}
    >
      <div className="contribution-summary">
        <span>Saved so far</span>
        <strong>
          {format(goal.saved)}
          <small>of {format(goal.target, 0)}</small>
        </strong>
      </div>
      <div className="segmented-control form-segment" role="group" aria-label="Direction">
        <button
          type="button"
          className={!withdraw ? 'selected' : ''}
          aria-pressed={!withdraw}
          onClick={() => setWithdraw(false)}
        >
          <Plus size={15} />
          Add money
        </button>
        <button
          type="button"
          className={withdraw ? 'selected' : ''}
          aria-pressed={withdraw}
          onClick={() => setWithdraw(true)}
        >
          <Minus size={15} />
          Take out
        </button>
      </div>
      <label className="field-label" htmlFor="contribution">
        Amount ({symbol})
      </label>
      <input
        id="contribution"
        className="form-input large-input"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0.00"
        value={amount}
        onChange={e => setAmount(e.target.value)}
      />
      <p className="form-footnote">
        Goals track your progress only. No money is moved between accounts.
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full-width form-submit" type="submit">
        <Check size={16} />
        {withdraw ? 'Take out' : 'Add to your goal'}
      </button>
    </form>
  );
}
