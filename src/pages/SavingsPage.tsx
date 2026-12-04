import { CalendarClock, PiggyBank, Plus } from 'lucide-react';
import { formatDate, frequencyLabel, getSavings, savingsSummary } from '../data';
import { useMoney } from '../hooks/useMoney';
import type { PageProps } from './types';

export function SavingsPage({ workspace, range, account, openModal }: PageProps) {
  const { format } = useMoney();
  const deposits = getSavings(workspace.transactions, range, account);
  const { total, count, expectedMonthly } = savingsSummary(deposits);
  const accountName = (id: string) =>
    workspace.accounts.find(a => a.id === id)?.name ?? 'Deleted account';
  const sorted = [...deposits].sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  );

  return (
    <>
      <div className="section-intro">
        <div>
          <span className="eyebrow">MONEY SET ASIDE</span>
          <h2>{format(total)}</h2>
          <p>
            {count
              ? `${count} deposit${count === 1 ? '' : 's'} in this period.${
                  expectedMonthly
                    ? ` That pace is about ${format(expectedMonthly, 0)} a month.`
                    : ''
                }`
              : 'Savings and DPS deposits you record here are not counted as spending.'}
          </p>
        </div>
        <button className="button primary" onClick={() => openModal({ type: 'saving-form' })}>
          <Plus size={16} />
          Add a deposit
        </button>
      </div>

      {count > 0 && (
        <section className="panel" aria-label="Savings deposits">
          <div className="panel-heading">
            <div>
              <h2>
                Deposits<span className="count-label">{count}</span>
              </h2>
              <p>Money moved into savings and DPS schemes.</p>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Deposit</th>
                  <th>Frequency</th>
                  <th>Date</th>
                  <th className="amount-cell">Amount</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map(deposit => (
                  <tr
                    key={deposit.id}
                    onClick={() => openModal({ type: 'saving-form', id: deposit.id })}
                    tabIndex={0}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openModal({ type: 'saving-form', id: deposit.id });
                      }
                    }}
                    aria-label={`Edit ${deposit.name}`}
                  >
                    <td>
                      <div className="merchant-cell">
                        <span className="merchant-icon saving-icon" aria-hidden="true">
                          <PiggyBank />
                        </span>
                        <span>
                          <strong>{deposit.name}</strong>
                          <small>{accountName(deposit.accountId)}</small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="category-tag">
                        <i />
                        {deposit.frequency ? frequencyLabel(deposit.frequency) : 'One-off'}
                      </span>
                    </td>
                    <td className="date-cell">
                      {formatDate(deposit.date, { month: 'short', day: 'numeric' })}
                    </td>
                    <td className="amount-cell">{format(Math.abs(deposit.amount))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {!count && (
        <div className="table-empty savings-empty">
          <PiggyBank size={28} />
          <strong>Nothing set aside in this period</strong>
          <p>
            Record a DPS instalment or a transfer to your savings to see it here. It leaves its
            account, so your balance stays accurate.
          </p>
          <button className="text-button" onClick={() => openModal({ type: 'saving-form' })}>
            Record your first deposit
            <Plus size={14} />
          </button>
        </div>
      )}

      <div className="account-disclaimer">
        <CalendarClock size={17} />
        <p>
          Savings are recorded separately from income and spending, so they never inflate your
          expenses. Removing a deposit returns the money to its account.
        </p>
      </div>
    </>
  );
}
