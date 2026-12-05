import { useEffect, useMemo } from 'react';
import {
  applySectionOrder,
  newId,
  sortAccounts,
  sortTransactions,
  upsertAccount,
  type Account,
  type Category,
  type SavingFrequency,
  type Transaction,
} from '../data';
import {
  DEFAULT_SETTINGS,
  STORAGE_KEYS,
  freshCategories,
  validateAccounts,
  validateCategories,
  validateSettings,
  validateTransactions,
  withAddedCategories,
  withRetypedCategories,
  type AppData,
  type Settings,
} from '../storage';
import { useStoredState } from './useStoredState';

const upsert = <T extends { id: string }>(items: T[], item: T) =>
  items.some(existing => existing.id === item.id)
    ? items.map(existing => (existing.id === item.id ? item : existing))
    : [...items, item];

/** All saved data plus the operations that change it. Every change is persisted. */
export function useWorkspace() {
  const [settings, setSettings] = useStoredState<Settings>(
    STORAGE_KEYS.settings,
    DEFAULT_SETTINGS,
    validateSettings
  );
  const [accounts, setAccounts] = useStoredState<Account[]>(
    STORAGE_KEYS.accounts,
    [],
    validateAccounts
  );
  // The stored array is kept in the order the user arranged. Sections are applied on read, so
  // the sidebar, the account filter and every picker all follow the same order.
  const orderedAccounts = useMemo(() => sortAccounts(accounts), [accounts]);
  const [categories, setCategories] = useStoredState<Category[]>(
    STORAGE_KEYS.categories,
    freshCategories(),
    validateCategories
  );
  const [transactions, setTransactions] = useStoredState<Transaction[]>(
    STORAGE_KEYS.transactions,
    [],
    validateTransactions
  );

  // Categories added in a later version appear once for existing workspaces. The helper returns
  // the same array when nothing is missing, so this settles after a single pass.
  useEffect(() => {
    setCategories(current => withRetypedCategories(withAddedCategories(current)));
  }, [setCategories]);

  return {
    settings,
    accounts: orderedAccounts,
    categories,
    transactions,

    updateSettings(patch: Partial<Settings>) {
      setSettings(current => ({ ...current, ...patch }));
    },

    saveAccount(account: Account) {
      setAccounts(current => upsertAccount(current, account));
    },
    /** Applies a new order for the accounts of one type, leaving every other section untouched. */
    reorderAccounts(orderedIds: string[]) {
      setAccounts(current => applySectionOrder(current, orderedIds));
    },
    /** Deletes the account, its transactions, and both legs of transfers that touch it. */
    deleteAccount(id: string) {
      setAccounts(current => current.filter(account => account.id !== id));
      setTransactions(current => {
        const transfers = new Set(
          current.filter(t => t.accountId === id && t.transferId).map(t => t.transferId)
        );
        return current.filter(
          t => t.accountId !== id && !(t.transferId && transfers.has(t.transferId))
        );
      });
    },

    saveCategory(category: Category) {
      setCategories(current => upsert(current, category));
    },
    /** Deletes the category; its transactions become uncategorised. */
    deleteCategory(id: string) {
      setCategories(current => current.filter(category => category.id !== id));
      setTransactions(current =>
        current.map(t => (t.categoryId === id ? { ...t, categoryId: null } : t))
      );
    },

    /** Adds `added` and removes the transactions with `replacedIds` (used for edits). */
    saveTransactions(added: Transaction[], replacedIds: string[] = []) {
      setTransactions(current =>
        sortTransactions([...current.filter(t => !replacedIds.includes(t.id)), ...added])
      );
    },
    updateNote(id: string, note: string) {
      setTransactions(current =>
        current.map(t => {
          if (t.id !== id) return t;
          const { note: _previous, ...rest } = t;
          return note.trim() ? { ...rest, note: note.trim() } : rest;
        })
      );
    },
    /** Deletes a transaction; for a transfer, both legs are deleted. */
    deleteTransaction(id: string) {
      setTransactions(current => {
        const target = current.find(t => t.id === id);
        if (!target) return current;
        return current.filter(
          t => t.id !== id && !(target.transferId && t.transferId === target.transferId)
        );
      });
    },

    /** Records a deposit into savings or DPS. The money leaves the source account. */
    saveSaving(input: {
      id?: string;
      date: string;
      name: string;
      amount: number;
      accountId: string;
      frequency: SavingFrequency;
      note?: string;
    }) {
      const saving: Transaction = {
        id: input.id ?? newId('txn'),
        date: input.date,
        name: input.name,
        amount: -Math.abs(input.amount),
        kind: 'saving',
        accountId: input.accountId,
        categoryId: null,
        frequency: input.frequency,
      };
      if (input.note?.trim()) saving.note = input.note.trim();
      setTransactions(current =>
        sortTransactions([...current.filter(t => t.id !== saving.id), saving])
      );
    },

    replaceAll(data: AppData) {
      setSettings(data.settings);
      setAccounts(data.accounts);
      setCategories(data.categories);
      setTransactions(sortTransactions(data.transactions));
    },
    /** Deletes every account, transaction and saving on this device. Settings are kept. */
    clearData() {
      setAccounts([]);
      setCategories(freshCategories());
      setTransactions([]);
    },
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
