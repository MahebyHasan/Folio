import { motion } from 'motion/react';
import { CircleHelp, Pencil, PiggyBank, Plus, Sparkles, Target } from 'lucide-react';
import { useMoney } from '../hooks/useMoney';
import type { PageProps } from './types';

export function GoalsPage({ workspace, openModal }: PageProps) {
  const { format } = useMoney();
  const { goals } = workspace;
  return (
    <>
      <div className="section-intro">
        <div>
          <span className="eyebrow">SMALL STEPS, BIG POSSIBILITIES</span>
          <h2>
            {format(goals.reduce((sum, goal) => sum + goal.saved, 0))}
            <span className="inline-label">set aside for your future</span>
          </h2>
          <p>There is no one right pace. Just yours.</p>
        </div>
        <span className="goals-illustration">
          <PiggyBank size={57} strokeWidth={1.1} />
          <Sparkles size={24} strokeWidth={1.4} />
        </span>
      </div>
      <div className="goals-grid">
        {goals.map((goal, index) => {
          const percent = Math.min(100, (goal.saved / goal.target) * 100);
          return (
            <section className={`goal-item goal-color-${index % 3}`} key={goal.id}>
              <div className="goal-heading">
                <div className="goal-icon">
                  <Target size={27} strokeWidth={1.5} />
                </div>
                <button
                  className="icon-button"
                  aria-label={`Edit ${goal.name}`}
                  title={`Edit ${goal.name}`}
                  onClick={() => openModal({ type: 'goal-form', id: goal.id })}
                >
                  <Pencil size={15} />
                </button>
              </div>
              <h2>{goal.name}</h2>
              <p>
                {goal.saved >= goal.target
                  ? 'You made it. Take a moment to celebrate.'
                  : `${format(goal.target - goal.saved, 0)} to go.`}
              </p>
              <div className="goal-amount">
                <strong>{format(goal.saved, 0)}</strong>
                <span>of {format(goal.target, 0)}</span>
              </div>
              <div className="progress-track">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${percent}%` }}
                  transition={{ duration: 0.8 }}
                />
              </div>
              <div className="goal-percent">{percent.toFixed(0)}% of the way there</div>
              <button
                className="button"
                onClick={() => openModal({ type: 'contribute', goalId: goal.id })}
              >
                <Plus size={15} />
                Add or take out
              </button>
            </section>
          );
        })}
      </div>
      {!goals.length && (
        <div className="table-empty goals-empty">
          <Target size={28} />
          <strong>No savings goals yet</strong>
          <p>An emergency fund, a trip, a new laptop. Give your savings a purpose.</p>
          <button className="text-button" onClick={() => openModal({ type: 'goal-form' })}>
            Create your first goal
            <Plus size={14} />
          </button>
        </div>
      )}
      <div className="account-disclaimer">
        <CircleHelp size={17} />
        <p>
          Goals are your own tracker. Adding or taking out money here doesn&apos;t move money
          between accounts.
        </p>
      </div>
    </>
  );
}
