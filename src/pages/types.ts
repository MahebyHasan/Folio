import type { DateRange, Summary, Transaction } from '../data';
import type { Workspace } from '../hooks/useWorkspace';
import type { ModalState } from '../components/Dialogs';

export type Page =
  | 'Overview'
  | 'Transactions'
  | 'Accounts'
  | 'Budgets'
  | 'Savings / DPS'
  | 'Donation'
  | 'Given Loan'
  | 'Received Loan';

/** What every page needs: the saved data, the current filters, and navigation. */
export type PageProps = {
  workspace: Workspace;
  range: DateRange;
  /** Selected account id, or 'all'. */
  account: string;
  /** Transactions inside the selected range and account. */
  filtered: Transaction[];
  summary: Summary;
  previous: Summary;
  hasComparison: boolean;
  openModal: (modal: ModalState) => void;
  navigate: (page: Page) => void;
  selectCategory: (categoryId: string) => void;
  selectAccount: (accountId: string) => void;
};
