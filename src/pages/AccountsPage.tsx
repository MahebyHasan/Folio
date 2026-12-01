import { ArrowUpRight, Pencil, Plus, ShieldCheck, Wallet } from 'lucide-react';
import { ACCOUNT_TYPES, accountBalance, getBalanceSeries } from '../data';
import { BalanceChart, SmallLine } from '../components/Charts';
import { AccountIcon } from '../components/UI';
import { useMoney } from '../hooks/useMoney';
import type { PageProps } from './types';

export function AccountsPage({
  workspace,
  range,
  account,
  summary,
  hasComparison,
  openModal,
  navigate,
  selectAccount,
}: PageProps) {
  const { format } = useMoney();
  const { accounts, transactions } = workspace;
  const shown = accounts.filter(a => account === 'all' || a.id === account);

  return (
    <>
      <div className="section-intro">
        <div>
          <span className="eyebrow">YOUR COMBINED BALANCE</span>
          <h2>{format(summary.balance)}</h2>
          <p>Everything you have, minus what you owe on credit cards.</p>
        </div>
        <button className="button primary" onClick={() => openModal({ type: 'account-form' })}>
          <Plus size={16} />
          Add account
        </button>
      </div>
      <div className="account-list">
        {shown.map(a => {
          const count = transactions.filter(t => t.accountId === a.id).length;
          return (
            <section className="account-row" key={a.id}>
              <span
                className="large-bank-mark"
                style={{ color: a.color, background: `${a.color}1a` }}
              >
                <AccountIcon type={a.type} size={26} />
              </span>
              <div className="account-row-title">
                <h2>{a.name}</h2>
                <p>
                  {ACCOUNT_TYPES[a.type].label}
                  <span className="dot-separator" />
                  {count} transaction{count === 1 ? '' : 's'}
                </p>
              </div>
              <SmallLine
                values={getBalanceSeries(transactions, accounts, range, a.id).map(s => s.balance)}
                color={a.color}
              />
              <div className="account-row-balance">
                <strong>{format(accountBalance(transactions, accounts, range.end, a.id))}</strong>
                <span>{ACCOUNT_TYPES[a.type].liability ? 'Amount owed' : 'Balance'}</span>
              </div>
              <div className="account-row-actions">
                <button
                  className="button"
                  onClick={() => {
                    selectAccount(a.id);
                    navigate('Transactions');
                  }}
                >
                  Transactions
                  <ArrowUpRight size={14} />
                </button>
                <button
                  className="icon-button"
                  aria-label={`Edit ${a.name}`}
                  title={`Edit ${a.name}`}
                  onClick={() => openModal({ type: 'account-form', id: a.id })}
                >
                  <Pencil size={15} />
                </button>
              </div>
            </section>
          );
        })}
        {!accounts.length && (
          <div className="table-empty">
            <Wallet size={28} />
            <strong>No accounts yet</strong>
            <p>Add a bank account, bKash or Nagad, cash, savings or a credit card.</p>
            <button className="text-button" onClick={() => openModal({ type: 'account-form' })}>
              Add your first account
              <ArrowUpRight size={14} />
            </button>
          </div>
        )}
      </div>
      <div className="account-disclaimer">
        <ShieldCheck size={18} />
        <p>
          Balances are your starting balance plus every transaction you record. Your data is saved
          only on this device.
        </p>
      </div>
      {accounts.length > 0 && (
        <BalanceChart
          transactions={transactions}
          accounts={accounts}
          range={range}
          account={account}
          hasComparison={hasComparison}
        />
      )}
    </>
  );
}
