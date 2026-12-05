import { useState } from 'react';
import { ArrowUpRight, GripVertical, Pencil, Plus, ShieldCheck, Wallet } from 'lucide-react';
import { Reorder, useDragControls } from 'motion/react';
import {
  ACCOUNT_TYPES,
  accountBalance,
  getBalanceSeries,
  groupAccounts,
  moveId,
  type Account,
  type AccountGroup,
  type DateRange,
} from '../data';
import { BalanceChart, SmallLine } from '../components/Charts';
import { AccountIcon } from '../components/UI';
import { useMoney } from '../hooks/useMoney';
import type { Workspace } from '../hooks/useWorkspace';
import type { ModalState } from '../components/Dialogs';
import type { Page, PageProps } from './types';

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
  const { accounts } = workspace;
  const shown = accounts.filter(a => account === 'all' || a.id === account);
  const groups = groupAccounts(shown);
  // Reordering writes back into the whole workspace, so it stays off while the list is filtered.
  const canReorder = account === 'all';
  const canMove = canReorder && groups.some(group => group.accounts.length > 1);

  return (
    <>
      <div className="section-intro">
        <div>
          <span className="eyebrow">YOUR COMBINED BALANCE</span>
          <h2>{format(summary.balance)}</h2>
          <p>Everything you have, minus what you owe on credit cards.</p>
          {accounts.length > 1 && (
            <p className="account-reorder-hint">
              {canReorder
                ? canMove
                  ? 'Drag a grip to arrange accounts inside a section, or focus a grip and press ↑ or ↓. Your order is saved automatically.'
                  : 'Accounts are grouped by type. Add a second account of the same type to arrange them.'
                : 'Show all accounts to arrange them inside their sections.'}
            </p>
          )}
        </div>
        <button className="button primary" onClick={() => openModal({ type: 'account-form' })}>
          <Plus size={16} />
          Add account
        </button>
      </div>
      {groups.map(group => (
        <AccountSection
          key={group.type}
          group={group}
          canReorder={canReorder}
          workspace={workspace}
          range={range}
          openModal={openModal}
          navigate={navigate}
          selectAccount={selectAccount}
        />
      ))}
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
      <div className="account-disclaimer">
        <ShieldCheck size={18} />
        <p>
          Balances are your starting balance plus every transaction you record. Your data is saved
          only on this device.
        </p>
      </div>
      {accounts.length > 0 && (
        <BalanceChart
          transactions={workspace.transactions}
          accounts={accounts}
          range={range}
          account={account}
          hasComparison={hasComparison}
        />
      )}
    </>
  );
}

/** One type's accounts, arranged by the user. Dragging stays inside a section. */
function AccountSection({
  group,
  canReorder,
  workspace,
  range,
  openModal,
  navigate,
  selectAccount,
}: {
  group: AccountGroup;
  canReorder: boolean;
  workspace: Workspace;
  range: DateRange;
  openModal: (modal: ModalState) => void;
  navigate: (page: Page) => void;
  selectAccount: (id: string) => void;
}) {
  const headingId = `account-group-${group.type}`;
  const ids = group.accounts.map(a => a.id);
  const [announcement, setAnnouncement] = useState('');

  function move(account: Account, target: number) {
    const next = moveId(ids, account.id, target);
    if (!next) return;
    workspace.reorderAccounts(next);
    setAnnouncement(
      `${account.name} moved to position ${next.indexOf(account.id) + 1} of ${
        next.length
      } in ${ACCOUNT_TYPES[group.type].plural}.`
    );
    // The row is re-rendered in its new place, so focus is restored after React commits.
    const handleId = `account-handle-${account.id}`;
    requestAnimationFrame(() => document.getElementById(handleId)?.focus());
  }

  return (
    <section className="account-group" aria-labelledby={headingId}>
      <h2 className="account-group-heading" id={headingId}>
        <AccountIcon type={group.type} size={14} />
        {ACCOUNT_TYPES[group.type].plural}
        <span className="count-label">{group.accounts.length}</span>
      </h2>
      <Reorder.Group
        as="ul"
        axis="y"
        className="account-list"
        values={ids}
        onReorder={next => workspace.reorderAccounts(next)}
      >
        {group.accounts.map((a, index) => (
          <AccountRow
            key={a.id}
            account={a}
            index={index}
            total={group.accounts.length}
            section={ACCOUNT_TYPES[group.type].plural}
            canReorder={canReorder}
            workspace={workspace}
            range={range}
            openModal={openModal}
            navigate={navigate}
            selectAccount={selectAccount}
            onMove={move}
          />
        ))}
      </Reorder.Group>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}

function AccountRow({
  account,
  index,
  total,
  section,
  canReorder,
  workspace,
  range,
  openModal,
  navigate,
  selectAccount,
  onMove,
}: {
  account: Account;
  index: number;
  total: number;
  section: string;
  canReorder: boolean;
  workspace: Workspace;
  range: DateRange;
  openModal: (modal: ModalState) => void;
  navigate: (page: Page) => void;
  selectAccount: (id: string) => void;
  onMove: (account: Account, target: number) => void;
}) {
  const { format } = useMoney();
  const { accounts, transactions } = workspace;
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const count = transactions.filter(t => t.accountId === account.id).length;
  const handleId = `account-handle-${account.id}`;

  return (
    <Reorder.Item
      as="li"
      value={account.id}
      dragListener={false}
      dragControls={controls}
      layout="position"
      tabIndex={-1}
      className={`account-row ${dragging ? 'account-row-dragging' : ''}`}
      onDragStart={() => setDragging(true)}
      onDragEnd={() => setDragging(false)}
    >
      <button
        type="button"
        className="icon-button account-drag-handle"
        id={handleId}
        disabled={!canReorder}
        aria-label={`Reorder ${account.name}. Position ${index + 1} of ${total} in ${section}.`}
        title={canReorder ? 'Drag to reorder, or press ↑ or ↓' : 'Show all accounts to reorder'}
        onPointerDown={event => {
          if (canReorder) controls.start(event);
        }}
        onKeyDown={event => {
          if (!canReorder) return;
          const target =
            event.key === 'ArrowUp'
              ? index - 1
              : event.key === 'ArrowDown'
                ? index + 1
                : event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? total - 1
                    : null;
          if (target === null) return;
          // Arrows and Home/End would otherwise scroll the page behind the list.
          event.preventDefault();
          onMove(account, target);
        }}
      >
        <GripVertical size={15} aria-hidden="true" />
      </button>
      <span
        className="large-bank-mark"
        style={{ color: account.color, background: `${account.color}1a` }}
      >
        <AccountIcon type={account.type} size={26} />
      </span>
      <div className="account-row-title">
        <h3>{account.name}</h3>
        <p>
          <span>{ACCOUNT_TYPES[account.type].label}</span>
          <span>
            {count} transaction{count === 1 ? '' : 's'}
          </span>
        </p>
      </div>
      <SmallLine
        values={getBalanceSeries(transactions, accounts, range, account.id).map(s => s.balance)}
        color={account.color}
      />
      <div className="account-row-balance">
        <strong>{format(accountBalance(transactions, accounts, range.end, account.id))}</strong>
        <span>{ACCOUNT_TYPES[account.type].liability ? 'Amount owed' : 'Balance'}</span>
      </div>
      <div className="account-row-actions">
        <button
          className="button"
          onClick={() => {
            selectAccount(account.id);
            navigate('Transactions');
          }}
        >
          Transactions
          <ArrowUpRight size={14} />
        </button>
        <button
          className="icon-button"
          aria-label={`Edit ${account.name}`}
          title={`Edit ${account.name}`}
          onClick={() => openModal({ type: 'account-form', id: account.id })}
        >
          <Pencil size={15} />
        </button>
      </div>
    </Reorder.Item>
  );
}
