import { useState, type FormEvent } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { CATEGORY_COLORS, newId, type Category, type CategoryKind } from '../data';
import { parseAmount, toDecimalString } from '../money';
import { useConfirm } from './confirmContext';
import { useMoney } from '../hooks/useMoney';
import type { Workspace } from '../hooks/useWorkspace';

/** Lists every category with shortcuts to add or edit them. */
export function CategoryManager({
  categories,
  onEdit,
  onAdd,
}: {
  categories: Category[];
  onEdit: (id: string) => void;
  onAdd: (kind: CategoryKind) => void;
}) {
  const { format } = useMoney();
  return (
    <div className="category-manager">
      {(['expense', 'income'] as const).map(kind => (
        <section key={kind}>
          <div className="category-manager-heading">
            <h3>{kind === 'expense' ? 'Spending categories' : 'Income categories'}</h3>
            <button className="text-button" onClick={() => onAdd(kind)}>
              <Plus size={13} />
              Add
            </button>
          </div>
          <ul>
            {categories
              .filter(c => c.kind === kind)
              .map(c => (
                <li key={c.id}>
                  <i style={{ background: c.color }} />
                  <span>{c.name}</span>
                  {kind === 'expense' && (
                    <small>{c.budget ? `${format(c.budget, 0)} / month` : 'No budget'}</small>
                  )}
                  <button
                    className="icon-button"
                    aria-label={`Edit ${c.name}`}
                    onClick={() => onEdit(c.id)}
                  >
                    <Pencil size={14} />
                  </button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function CategoryForm({
  workspace,
  categoryId,
  initialKind = 'expense',
  onSaved,
}: {
  workspace: Workspace;
  categoryId?: string;
  initialKind?: CategoryKind;
  onSaved: (message: string) => void;
}) {
  const { categories, transactions } = workspace;
  const { symbol } = useMoney();
  const confirm = useConfirm();
  const editing = categories.find(c => c.id === categoryId);
  const kind = editing?.kind ?? initialKind;
  const [name, setName] = useState(editing?.name ?? '');
  const [color, setColor] = useState(
    editing?.color ?? CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length]
  );
  const [budget, setBudget] = useState(
    editing?.budget ? toDecimalString(editing.budget).replace(/\.00$/, '') : ''
  );
  const [error, setError] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError('Please give the category a name.');
    if (
      categories.some(
        c =>
          c.id !== editing?.id &&
          c.kind === kind &&
          c.name.trim().toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      return setError('A category with this name already exists.');
    }
    const limit = budget.trim() === '' ? 0 : parseAmount(budget);
    if (limit === null) return setError('Enter the monthly budget as a number, like 5000.');
    workspace.saveCategory({
      id: editing?.id ?? newId('cat'),
      name: trimmed,
      kind,
      color,
      budget: kind === 'expense' ? limit : 0,
    });
    onSaved(editing ? 'Category updated.' : `${trimmed} added.`);
  }

  async function remove() {
    if (!editing) return;
    const used = transactions.filter(t => t.categoryId === editing.id).length;
    const confirmed = await confirm({
      title: 'Delete this category?',
      confirmLabel: 'Delete category',
      message: (
        <>
          <p>
            <strong>{editing.name}</strong> will be removed from your categories.
          </p>
          {used > 0 && (
            <p>
              <strong>
                {used} transaction{used === 1 ? '' : 's'}
              </strong>{' '}
              will become uncategorized. They are not deleted.
            </p>
          )}
        </>
      ),
    });
    if (!confirmed) return;
    workspace.deleteCategory(editing.id);
    onSaved(`${editing.name} deleted.`);
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="form-intro">
        {kind === 'expense' ? 'A category for your spending.' : 'A category for your income.'}
      </p>
      <label className="field-label" htmlFor="category-name">
        Name
      </label>
      <input
        id="category-name"
        className="form-input"
        maxLength={40}
        value={name}
        onChange={e => setName(e.target.value)}
      />
      <div className="field-label" id="category-color-label">
        Colour
      </div>
      <div className="color-swatches" role="radiogroup" aria-labelledby="category-color-label">
        {CATEGORY_COLORS.map(option => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={color === option}
            aria-label={`Colour ${option}`}
            className={color === option ? 'selected' : ''}
            style={{ background: option }}
            onClick={() => setColor(option)}
          />
        ))}
      </div>
      {kind === 'expense' && (
        <>
          <label className="field-label" htmlFor="category-budget">
            Monthly budget ({symbol}, optional)
          </label>
          <input
            id="category-budget"
            className="form-input"
            inputMode="decimal"
            autoComplete="off"
            placeholder="No budget"
            value={budget}
            onChange={e => setBudget(e.target.value)}
          />
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button primary full-width form-submit" type="submit">
        {editing ? <Check size={16} /> : <Plus size={16} />}
        {editing ? 'Save category' : 'Add category'}
      </button>
      {editing && (
        <button type="button" className="button danger-button full-width" onClick={remove}>
          <Trash2 size={15} />
          Delete category
        </button>
      )}
    </form>
  );
}

export function BudgetForm({
  workspace,
  categoryId,
  onSaved,
}: {
  workspace: Workspace;
  categoryId: string;
  onSaved: (message: string) => void;
}) {
  const { symbol } = useMoney();
  const category = workspace.categories.find(c => c.id === categoryId);
  const [amount, setAmount] = useState(
    category?.budget ? toDecimalString(category.budget).replace(/\.00$/, '') : ''
  );
  const [error, setError] = useState('');
  if (!category) return <p className="form-intro">This category no longer exists.</p>;

  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        const limit = amount.trim() === '' ? 0 : parseAmount(amount);
        if (limit === null) return setError('Enter the monthly budget as a number, like 5000.');
        workspace.saveCategory({ ...category, budget: limit });
        onSaved(limit ? `${category.name} budget updated.` : `${category.name} budget removed.`);
      }}
    >
      <p className="form-intro">
        Set a monthly limit for <strong>{category.name}</strong>. Leave it empty for no budget.
      </p>
      <label className="field-label" htmlFor="budget-amount">
        Monthly budget ({symbol})
      </label>
      <input
        id="budget-amount"
        className="form-input large-input"
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        value={amount}
        onChange={e => setAmount(e.target.value)}
      />
      <p className="form-footnote">The limit is adjusted to match your selected date range.</p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button primary full-width form-submit">
        Save budget
        <Check size={16} />
      </button>
    </form>
  );
}
