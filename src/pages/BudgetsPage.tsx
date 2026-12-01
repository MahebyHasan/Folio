import { motion } from 'motion/react';
import { ArrowRight, CalendarDays, Settings2, Tags } from 'lucide-react';
import { budgetPeriodFactor } from '../data';
import { useMoney } from '../hooks/useMoney';
import type { PageProps } from './types';

export function BudgetsPage({ workspace, range, filtered, openModal, selectCategory }: PageProps) {
  const { format } = useMoney();
  const factor = budgetPeriodFactor(range);
  const spentBy = new Map<string, number>();
  for (const t of filtered) {
    if (t.kind === 'expense' && t.categoryId) {
      spentBy.set(t.categoryId, (spentBy.get(t.categoryId) ?? 0) - t.amount);
    }
  }
  const expenseCategories = workspace.categories
    .filter(c => c.kind === 'expense')
    .sort((a, b) => Number(b.budget > 0) - Number(a.budget > 0));
  const budgeted = expenseCategories.filter(c => c.budget > 0);
  const totalLimit = Math.round(budgeted.reduce((sum, c) => sum + c.budget, 0) * factor);
  const totalSpent = budgeted.reduce((sum, c) => sum + (spentBy.get(c.id) ?? 0), 0);

  return (
    <>
      <div className="budget-intro">
        <div>
          <div className="eyebrow">YOUR SPENDING PLAN</div>
          {budgeted.length ? (
            <>
              <h2>
                {format(totalSpent)}
                <span> / {format(totalLimit, 0)}</span>
              </h2>
              <p>
                {totalSpent <= totalLimit
                  ? `${format(totalLimit - totalSpent)} left in your budgets this period.`
                  : `${format(totalSpent - totalLimit)} over your budgets this period.`}
              </p>
            </>
          ) : (
            <>
              <h2>No budgets yet</h2>
              <p>Set a monthly limit on any spending category to see your progress here.</p>
            </>
          )}
        </div>
        <div className="budget-intro-actions">
          <span className="budget-note">
            <CalendarDays size={16} />
            Limits adjust to your selected dates
          </span>
          <button className="button" onClick={() => openModal({ type: 'categories' })}>
            <Tags size={15} />
            Manage categories
          </button>
        </div>
      </div>
      <div className="budget-grid">
        {expenseCategories.map(category => {
          const spent = spentBy.get(category.id) ?? 0;
          const limit = Math.round(category.budget * factor);
          const hasBudget = category.budget > 0;
          const percentage = hasBudget ? (spent / limit) * 100 : 0;
          const overBudget = hasBudget && spent > limit;
          return (
            <section className="budget-item" key={category.id}>
              <div className="budget-item-heading">
                <span style={{ background: category.color }} />
                <h2>{category.name}</h2>
                <button
                  className="icon-button"
                  aria-label={`Edit ${category.name} budget`}
                  onClick={() => openModal({ type: 'budget', categoryId: category.id })}
                >
                  <Settings2 size={16} />
                </button>
              </div>
              <strong>
                {format(spent)}
                <small>{hasBudget ? `of ${format(limit, 0)}` : 'spent'}</small>
              </strong>
              <div className="progress-track">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(percentage, 100)}%` }}
                  transition={{ duration: 0.65 }}
                  style={{ background: overBudget ? 'var(--red)' : category.color }}
                />
              </div>
              <div className="budget-item-footer">
                {hasBudget ? (
                  <>
                    <span className={overBudget ? 'text-red' : ''}>
                      {overBudget
                        ? `${format(spent - limit, 0)} over budget`
                        : `${format(limit - spent, 0)} left to spend`}
                    </span>
                    <span>{percentage.toFixed(0)}%</span>
                  </>
                ) : (
                  <button
                    className="text-button"
                    onClick={() => openModal({ type: 'budget', categoryId: category.id })}
                  >
                    Set a budget
                  </button>
                )}
              </div>
              <button className="text-button" onClick={() => selectCategory(category.id)}>
                See transactions
                <ArrowRight size={13} />
              </button>
            </section>
          );
        })}
      </div>
    </>
  );
}
