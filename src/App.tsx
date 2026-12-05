import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Command,
  Download,
  Ellipsis,
  HandCoins,
  HeartHandshake,
  LayoutDashboard,
  Leaf,
  Menu,
  Monitor,
  Moon,
  PhoneIncoming,
  PiggyBank,
  Plus,
  Printer,
  Search,
  Settings2,
  ShieldCheck,
  Sun,
  Upload,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import {
  ACCOUNT_TYPES,
  datePresets,
  downloadFile,
  exportCSV,
  filterTransactions,
  getSummary,
  isValidDate,
  isoDate,
  parseTransactionsCSV,
  previousRange,
  rangeLabel,
  thisMonth,
  todayISO,
  type DateRange,
} from './data';
import {
  MAX_BACKUP_BYTES,
  THEMES,
  parseBackup,
  resolveTheme,
  serializeBackup,
  subscribeStorageIssues,
  type StorageIssue,
  type Theme,
} from './storage';
import { useWorkspace } from './hooks/useWorkspace';
import { useNavigation } from './hooks/useNavigation';
import { CurrencyContext } from './hooks/useMoney';
import { AccountIcon, Logo } from './components/UI';
import { useConfirm } from './components/confirmContext';
import { PrintReport } from './components/PrintReport';
import { DashboardDialog, type ModalState } from './components/Dialogs';
import { OverviewPage } from './pages/Overview';
import { TransactionsPage } from './pages/TransactionsPage';
import { AccountsPage } from './pages/AccountsPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { SavingsPage } from './pages/SavingsPage';
import { CategoryPage } from './pages/CategoryPage';
import type { Page, PageProps } from './pages/types';

const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

const STORAGE_ISSUE_MESSAGES: Record<StorageIssue['kind'], string> = {
  recovered:
    'Some saved entries could not be read and were skipped. A copy of the original was kept.',
  reset:
    'Saved data could not be read, so a fresh start was loaded. A copy of the original was kept.',
  'write-failed':
    'Your latest changes could not be saved. Download a backup from Settings to keep them safe.',
  'demo-removed': 'The sample data has been removed. Start by adding your own accounts.',
  'external-change': 'Your data was updated in another tab, so this screen now shows the latest.',
};

/** The appearance control cycles Light → Dark → System → Light. */
const NEXT_THEME: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' };
const nextTheme = (theme: Theme) => NEXT_THEME[theme];
const themeLabel = (theme: Theme) => THEMES.find(t => t.id === theme)?.label ?? 'Light';

const NAV_ITEMS: { name: Page; icon: typeof LayoutDashboard }[] = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Transactions', icon: ArrowDownLeft },
  { name: 'Accounts', icon: Wallet },
  { name: 'Budgets', icon: ChartNoAxesCombined },
  { name: 'Savings / DPS', icon: PiggyBank },
  { name: 'Donation', icon: HeartHandshake },
  { name: 'Given Loan', icon: HandCoins },
  { name: 'Received Loan', icon: PhoneIncoming },
];
const PAGE_COPY: Record<Page, { title: string; description: string }> = {
  Overview: {
    title: 'Your money, at a glance.',
    description: "Here's the big picture.",
  },
  Transactions: {
    title: 'Every move, made clear.',
    description: 'The big picture starts with the little details.',
  },
  Accounts: {
    title: 'All together. All yours.',
    description: 'One simple view of the places your money calls home.',
  },
  Budgets: {
    title: 'A little plan. More possibility.',
    description: 'Give every taka a purpose, with room for real life.',
  },
  'Savings / DPS': {
    title: 'A little set aside, a lot of peace of mind.',
    description: 'Money you save is not spending. It is yours, kept for later.',
  },
  Donation: {
    title: 'Giving, made simple.',
    description: 'Every act of generosity, in one calm place.',
  },
  'Given Loan': {
    title: 'Money you have lent.',
    description: 'Keep track of what is owed back to you.',
  },
  'Received Loan': {
    title: 'Money you have borrowed.',
    description: 'A clear record of what you have taken in.',
  },
};

export default function App() {
  const workspace = useWorkspace();
  const confirm = useConfirm();
  const { settings, accounts, categories, transactions } = workspace;
  const today = todayISO();
  // Page, category filter and account filter live in browser history, so Back works everywhere and
  // every screen has a reload-safe URL.
  const nav = useNavigation();
  const page = nav.page;
  const categoryFilter = nav.categoryFilter;
  const selectedAccount = nav.account;
  const [range, setRange] = useState<DateRange>(() => thisMonth(todayISO()));
  const [draftRange, setDraftRange] = useState<DateRange>(range);
  const [popover, setPopover] = useState<'date' | 'account' | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [toast, setToast] = useState('');
  // True only while the browser is preparing a print, so the report is mounted just in time.
  const [printing, setPrinting] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  // A deleted account can no longer be the active filter.
  const account = accounts.some(a => a.id === selectedAccount) ? selectedAccount : 'all';
  const filtered = useMemo(
    () => filterTransactions(transactions, range, account),
    [transactions, range, account]
  );
  const summary = useMemo(
    () => getSummary(transactions, accounts, range, account),
    [transactions, accounts, range, account]
  );
  const previous = useMemo(
    () => getSummary(transactions, accounts, previousRange(range), account),
    [transactions, accounts, range, account]
  );
  const earliest = useMemo(
    () =>
      transactions.reduce<string | null>((min, t) => (!min || t.date < min ? t.date : min), null),
    [transactions]
  );
  const hasComparison = earliest !== null && earliest < range.start;
  const presets = useMemo(() => datePresets(today), [today]);
  const activeAccount = accounts.find(a => a.id === account);
  const firstName = settings.name.trim().split(/\s+/)[0] ?? '';
  const initials = settings.name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map(part => part[0].toUpperCase())
    .slice(0, 2)
    .join('');
  const dateIsValid =
    isValidDate(draftRange.start) &&
    isValidDate(draftRange.end) &&
    draftRange.start <= draftRange.end;

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const effective = resolveTheme(settings.theme, media.matches);
      document.documentElement.dataset.theme = effective;
      document.documentElement.style.colorScheme = effective;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', effective === 'dark' ? '#141a18' : '#287957');
    };
    apply();
    // Only System follows the operating system; an explicit choice must never be overridden.
    if (settings.theme !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme]);
  useEffect(() => {
    const before = () => setPrinting(true);
    const after = () => setPrinting(false);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(
    () => subscribeStorageIssues(issue => setToast(STORAGE_ISSUE_MESSAGES[issue.kind])),
    []
  );
  useLayoutEffect(() => {
    if (!popover) return;
    const element = document.querySelector<HTMLElement>(`.${popover}-popover`);
    if (!element) return;
    const position = () => {
      element.style.translate = '0px 0px';
      const bounds = element.getBoundingClientRect();
      const shift =
        bounds.left < 12
          ? 12 - bounds.left
          : bounds.right > innerWidth - 12
            ? innerWidth - 12 - bounds.right
            : 0;
      element.style.translate = `${shift}px 0px`;
    };
    position();
    window.addEventListener('resize', position);
    return () => window.removeEventListener('resize', position);
  }, [popover]);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setModal({ type: 'search' });
        setPopover(null);
      }
      if (event.key === 'Escape') {
        setPopover(null);
        setMobileNav(false);
      }
    };
    const handleOutside = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('.popover-anchor')) setPopover(null);
    };
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleOutside);
    };
  }, []);

  function navigate(next: Page) {
    nav.go({ page: next });
    setMobileNav(false);
    setPopover(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function selectCategory(categoryId: string) {
    nav.go({ page: 'Transactions', categoryFilter: categoryId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function selectAccount(accountId: string) {
    nav.go({ account: accountId });
  }
  /**
   * Mounts the report, lets the browser lay it out, then opens the print dialog. The report stays
   * mounted until `afterprint` fires, so a non-blocking print implementation cannot unmount it
   * before it has been rendered. A timer clears it if that event never arrives.
   */
  function printReport() {
    setPrinting(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
        // Safety net: some engines never fire afterprint when printing is stubbed or cancelled.
        window.setTimeout(() => setPrinting(false), 2000);
      });
    });
  }
  function downloadCSV() {
    exportCSV(
      filtered,
      accounts,
      categories,
      settings.currency,
      `folio-${range.start}-to-${range.end}.csv`
    );
    setToast(`Exported ${filtered.length} transactions.`);
  }
  async function importCSV(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setToast('That file is too large to import (10 MB maximum).');
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setToast('That file could not be read.');
      return;
    }
    const result = parseTransactionsCSV(text, { accounts, categories, existing: transactions });
    const notes = [
      result.duplicates ? `${result.duplicates} already recorded and skipped.` : '',
      result.uncategorized ? `${result.uncategorized} without a matching category.` : '',
      result.errors.length
        ? `${result.errors.length} row${result.errors.length === 1 ? '' : 's'} could not be read (${result.errors[0]})`
        : '',
    ]
      .filter(Boolean)
      .join(' ');
    if (result.transactions.length) {
      workspace.saveTransactions(result.transactions);
      setToast(`Imported ${result.transactions.length} transactions. ${notes}`.trim());
    } else {
      setToast(notes || 'No transactions were found in that file.');
    }
  }
  function downloadBackup() {
    downloadFile(
      serializeBackup({ settings, accounts, categories, transactions }),
      `folio-backup-${isoDate(new Date())}.json`,
      'application/json'
    );
    setToast('Backup saved. Keep it somewhere safe.');
  }
  async function restoreBackup(file: File) {
    if (file.size > MAX_BACKUP_BYTES) {
      setToast('That file is too large to be a Folio backup.');
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setToast('That file could not be read.');
      return;
    }
    const result = parseBackup(text, { settings, accounts, categories, transactions });
    if (!result.ok) {
      setToast(result.error);
      return;
    }
    const { data, exportedAt, issues } = result.backup;
    const savedOn = exportedAt
      ? new Date(exportedAt).toLocaleString('en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : '';
    const confirmed = await confirm({
      title: 'Replace all data?',
      danger: false,
      confirmLabel: 'Restore backup',
      message: (
        <>
          <p>
            The backup{savedOn ? ` saved on ${savedOn}` : ''} contains{' '}
            <strong>{data.accounts.length} accounts</strong> and{' '}
            <strong>{data.transactions.length} transactions</strong>.
          </p>
          {issues > 0 && (
            <p>{issues} unreadable entries will be skipped when the backup is restored.</p>
          )}
          <p>Your current data will be replaced. Download a backup first if you may need it.</p>
        </>
      ),
    });
    if (!confirmed) return;
    workspace.replaceAll(data);
    nav.go({ account: 'all' }, { replace: true });
    setModal(null);
    setToast(`Backup restored. ${data.transactions.length} transactions are back in place.`);
  }
  async function deleteAllData() {
    const confirmed = await confirm({
      title: 'Delete all data?',
      confirmLabel: 'Delete everything',
      message: (
        <>
          <p>
            This removes every account, transaction, budget and goal saved on this device. The app
            will start fresh.
          </p>
          <p>This cannot be undone. Download a backup first if you may need your data.</p>
        </>
      ),
    });
    if (!confirmed) return;
    workspace.clearData();
    nav.go({ account: 'all' }, { replace: true });
    setModal(null);
    navigate('Overview');
    setToast('All data deleted. You are starting fresh.');
  }

  const pageProps: PageProps = {
    workspace,
    range,
    account,
    filtered,
    summary,
    previous,
    hasComparison,
    openModal: setModal,
    navigate,
    selectCategory,
    selectAccount,
  };

  return (
    <CurrencyContext.Provider value={settings.currency}>
      <MotionConfig reducedMotion="user">
        <div className="app-shell">
          <input
            ref={importInputRef}
            type="file"
            accept=".csv,text/csv"
            hidden
            tabIndex={-1}
            aria-label="Choose a CSV file to import"
            onChange={importCSV}
          />
          {mobileNav && (
            <button
              className="sidebar-backdrop"
              aria-label="Close navigation"
              onClick={() => setMobileNav(false)}
            />
          )}
          <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
            <button
              className="brand-button"
              onClick={() => navigate('Overview')}
              aria-label="Folio home"
            >
              <Logo />
            </button>
            <button
              className="mobile-close icon-button"
              aria-label="Close navigation"
              onClick={() => setMobileNav(false)}
            >
              <X size={19} />
            </button>
            <div className="nav-group-label">WORKSPACE</div>
            <nav className="main-nav" aria-label="Main navigation">
              {NAV_ITEMS.map(({ name: item, icon: Icon }) => (
                <button
                  key={item}
                  className={`nav-item ${page === item ? 'nav-active' : ''}`}
                  onClick={() => navigate(item)}
                  aria-current={page === item ? 'page' : undefined}
                >
                  {page === item && (
                    <motion.span
                      className="nav-active-background"
                      layoutId="nav-active"
                      transition={{ type: 'spring', stiffness: 450, damping: 38 }}
                    />
                  )}
                  <Icon size={18} strokeWidth={1.7} />
                  <span>{item}</span>
                  {item === 'Transactions' && <span className="nav-count">{filtered.length}</span>}
                </button>
              ))}
            </nav>
            <div className="sidebar-accounts">
              <div className="nav-group-label">
                YOUR ACCOUNTS<span>{accounts.length}</span>
              </div>
              {accounts.map(a => (
                <button
                  className={`sidebar-account ${account === a.id ? 'account-selected' : ''}`}
                  key={a.id}
                  aria-pressed={account === a.id}
                  onClick={() => {
                    selectAccount(account === a.id ? 'all' : a.id);
                    setMobileNav(false);
                  }}
                  title={account === a.id ? 'Show all accounts' : `Show only ${a.name}`}
                >
                  <span
                    className="bank-mark"
                    style={{ color: a.color, background: `${a.color}1a` }}
                  >
                    <AccountIcon type={a.type} size={15} />
                  </span>
                  <span>
                    {a.name}
                    <small>{ACCOUNT_TYPES[a.type].label}</small>
                  </span>
                  {account === a.id && <Check size={13} />}
                </button>
              ))}
              <button
                className="sidebar-account add-account-link"
                onClick={() => {
                  setModal({ type: 'account-form' });
                  setMobileNav(false);
                }}
              >
                <span className="bank-mark">
                  <Plus size={15} />
                </span>
                <span>Add account</span>
              </button>
            </div>
            <div className="sidebar-bottom">
              <div className="sidebar-note">
                <span className="tiny-leaf">
                  <Leaf size={16} />
                </span>
                <span>
                  A little more peace of mind.
                  <small>That&apos;s what money is for.</small>
                </span>
              </div>
              <button className="nav-item" onClick={() => setModal({ type: 'settings' })}>
                <Settings2 size={18} strokeWidth={1.7} />
                <span>Settings</span>
              </button>
              <button className="nav-item" onClick={() => setModal({ type: 'help' })}>
                <CircleHelp size={18} strokeWidth={1.7} />
                <span>Help</span>
              </button>
              <button className="profile-button" onClick={() => setModal({ type: 'settings' })}>
                <span className="avatar">{initials || <UserRound size={15} />}</span>
                <span className="profile-info">
                  <strong>{settings.name || 'Your profile'}</strong>
                  <small>Saved on this device</small>
                </span>
                <Ellipsis size={19} />
              </button>
            </div>
          </aside>

          <div className="main-shell">
            <header className="topbar">
              <div className="breadcrumbs">
                <button
                  className="mobile-menu icon-button"
                  onClick={() => setMobileNav(true)}
                  aria-label="Open navigation"
                >
                  <Menu size={20} />
                </button>
                {nav.canGoBack && (
                  <button
                    className="icon-button breadcrumb-back"
                    onClick={nav.back}
                    aria-label="Go back"
                    title="Back"
                  >
                    <ArrowLeft size={16} />
                  </button>
                )}
                <span className="breadcrumb-workspace">Workspace</span>
                <ChevronRight className="breadcrumb-chevron" size={13} />
                <strong>{page}</strong>
              </div>
              <div className="topbar-actions">
                <button className="global-search" onClick={() => setModal({ type: 'search' })}>
                  <Search size={16} />
                  <span>Search transactions...</span>
                  <kbd>
                    <Command size={10} />K
                  </kbd>
                </button>
                <span className="topbar-divider" />
                <button
                  className="icon-button theme-button"
                  aria-label={`Appearance: ${themeLabel(settings.theme)}. Switch to ${themeLabel(nextTheme(settings.theme))}`}
                  title={`Appearance: ${themeLabel(settings.theme)} — switch to ${themeLabel(nextTheme(settings.theme))}`}
                  onClick={() => workspace.updateSettings({ theme: nextTheme(settings.theme) })}
                >
                  {settings.theme === 'light' ? (
                    <Sun size={18} strokeWidth={1.7} />
                  ) : settings.theme === 'dark' ? (
                    <Moon size={18} strokeWidth={1.7} />
                  ) : (
                    <Monitor size={18} strokeWidth={1.7} />
                  )}
                </button>
                <button
                  className="topbar-avatar"
                  onClick={() => setModal({ type: 'settings' })}
                  aria-label="Open settings"
                >
                  {initials || <UserRound size={16} />}
                </button>
              </div>
            </header>

            <main className="main-content">
              <div className="page-heading">
                <div>
                  <div className="welcome-line">YOUR PERSONAL FINANCE, SIMPLIFIED</div>
                  <h1>{PAGE_COPY[page].title}</h1>
                  <p>
                    {page === 'Overview'
                      ? `${firstName ? `Welcome back, ${firstName}.` : 'Welcome.'} ${PAGE_COPY.Overview.description}`
                      : PAGE_COPY[page].description}
                  </p>
                </div>
                <div className="header-actions">
                  <>
                    <div className="popover-anchor">
                      <button
                        className={`button filter-button date-filter ${popover === 'date' ? 'button-open' : ''}`}
                        onClick={() => {
                          setDraftRange(range);
                          setPopover(popover === 'date' ? null : 'date');
                        }}
                        aria-expanded={popover === 'date'}
                      >
                        <CalendarDays size={15} />
                        <span>{rangeLabel(range)}</span>
                        <ChevronDown size={13} />
                      </button>
                      <AnimatePresence>
                        {popover === 'date' && (
                          <motion.div
                            className="popover date-popover"
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 5 }}
                          >
                            <div className="popover-heading">
                              <strong>Choose a period</strong>
                              <CalendarDays size={16} />
                            </div>
                            <div className="date-presets">
                              {presets.map(preset => {
                                const active =
                                  range.start === preset.range.start &&
                                  range.end === preset.range.end;
                                return (
                                  <button
                                    key={preset.label}
                                    className={active ? 'preset-active' : ''}
                                    onClick={() => {
                                      setRange(preset.range);
                                      setPopover(null);
                                    }}
                                  >
                                    {preset.label}
                                    {active && <Check size={14} />}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="custom-range-label">Or choose your own dates</div>
                            <div className="date-inputs">
                              <label>
                                From
                                <input
                                  type="date"
                                  value={draftRange.start}
                                  max={draftRange.end || undefined}
                                  onChange={e =>
                                    setDraftRange({ ...draftRange, start: e.target.value })
                                  }
                                />
                              </label>
                              <label>
                                To
                                <input
                                  type="date"
                                  value={draftRange.end}
                                  min={draftRange.start || undefined}
                                  onChange={e =>
                                    setDraftRange({ ...draftRange, end: e.target.value })
                                  }
                                />
                              </label>
                            </div>
                            {!dateIsValid && (
                              <p className="form-error">
                                Choose a start date on or before the end date.
                              </p>
                            )}
                            <button
                              className="button primary full-width"
                              disabled={!dateIsValid}
                              onClick={() => {
                                setRange(draftRange);
                                setPopover(null);
                              }}
                            >
                              Apply date range
                              <ArrowRight size={15} />
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="popover-anchor">
                      <button
                        className={`button filter-button account-filter ${popover === 'account' ? 'button-open' : ''}`}
                        onClick={() => setPopover(popover === 'account' ? null : 'account')}
                        aria-expanded={popover === 'account'}
                      >
                        <span>{activeAccount ? activeAccount.name : 'All accounts'}</span>
                        <ChevronDown size={13} />
                      </button>
                      <AnimatePresence>
                        {popover === 'account' && (
                          <motion.div
                            className="popover account-popover"
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: 5 }}
                          >
                            <div className="popover-heading">
                              <strong>Show accounts</strong>
                            </div>
                            <button
                              className={account === 'all' ? 'selected-account' : ''}
                              onClick={() => {
                                nav.go({ account: 'all' }, { replace: true });
                                setPopover(null);
                              }}
                            >
                              <span className="account-option-icon">
                                <Wallet size={17} />
                              </span>
                              <span>
                                <strong>All accounts</strong>
                                <small>Your complete picture</small>
                              </span>
                              {account === 'all' && <Check size={15} />}
                            </button>
                            {accounts.map(a => (
                              <button
                                key={a.id}
                                className={account === a.id ? 'selected-account' : ''}
                                onClick={() => {
                                  selectAccount(a.id);
                                  setPopover(null);
                                }}
                              >
                                <span className="account-option-icon">
                                  <AccountIcon type={a.type} />
                                </span>
                                <span>
                                  <strong>{a.name}</strong>
                                  <small>{ACCOUNT_TYPES[a.type].label}</small>
                                </span>
                                {account === a.id && <Check size={15} />}
                              </button>
                            ))}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <button
                      className="button export-button"
                      onClick={downloadCSV}
                      aria-label="Export transactions"
                      title="Export these transactions as a CSV file"
                    >
                      <Download size={15} />
                      <span>Export</span>
                    </button>
                    <button
                      className="button export-button"
                      onClick={printReport}
                      aria-label="Print or save as PDF"
                      title="Print this summary, or save it as a PDF"
                    >
                      <Printer size={15} />
                      <span>PDF</span>
                    </button>
                    <button
                      className="button export-button"
                      onClick={() => importInputRef.current?.click()}
                      disabled={!accounts.length}
                      aria-label="Import transactions"
                      title={
                        accounts.length
                          ? 'Import transactions from a CSV file'
                          : 'Add an account before importing'
                      }
                    >
                      <Upload size={15} />
                      <span>Import</span>
                    </button>
                  </>
                </div>
              </div>

              {/*
                Pages swap immediately and fade in. An exit animation (AnimatePresence
                mode="wait") could occasionally leave the old page on screen after a
                click, and kept it clickable while it faded out.
              */}
              <motion.div
                key={page}
                data-page={page}
                initial={{ opacity: 0, y: 9 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24 }}
              >
                {page === 'Overview' && (
                  <OverviewPage
                    {...pageProps}
                    onDownload={downloadCSV}
                    onImport={() => importInputRef.current?.click()}
                  />
                )}
                {page === 'Transactions' && (
                  <TransactionsPage
                    {...pageProps}
                    categoryFilter={categoryFilter}
                    onClearCategory={() => nav.go({ categoryFilter: 'all' }, { replace: true })}
                  />
                )}
                {page === 'Accounts' && <AccountsPage {...pageProps} />}
                {page === 'Budgets' && <BudgetsPage {...pageProps} />}
                {page === 'Savings / DPS' && <SavingsPage {...pageProps} />}
                {page === 'Donation' && (
                  <CategoryPage
                    {...pageProps}
                    title="Donation"
                    eyebrow="GIVING"
                    categoryId="cat-donation"
                    emptyCopy="No donations recorded in this period."
                  />
                )}
                {page === 'Given Loan' && (
                  <CategoryPage
                    {...pageProps}
                    title="Given Loan"
                    eyebrow="LENT OUT"
                    categoryId="cat-given-loan"
                    emptyCopy="No money lent out in this period."
                  />
                )}
                {page === 'Received Loan' && (
                  <CategoryPage
                    {...pageProps}
                    title="Received Loan"
                    eyebrow="BORROWED"
                    categoryId="cat-received-loan"
                    emptyCopy="No loans received in this period."
                  />
                )}
              </motion.div>
              <footer className="page-footer">
                <span>
                  <ShieldCheck size={13} />
                  Saved on this device only
                  <span className="footer-divider" />
                  By The Exceptional Technology
                </span>
                <span>
                  <i />
                  {accounts.length} account{accounts.length === 1 ? '' : 's'}
                  <span className="footer-divider" />
                  Amounts in {settings.currency}
                </span>
              </footer>
            </main>
          </div>

          {/*
            Rendered only while printing, so the report's tables and headings never compete with the
            app's own content for selectors, screen readers or layout. `beforeprint` fires before the
            page is laid out, giving React a frame to mount it.
          */}
          {printing && (
            <PrintReport
              accounts={accounts}
              categories={categories}
              transactions={filtered}
              summary={summary}
              range={range}
              account={account}
            />
          )}

          <AnimatePresence>
            {toast && (
              <motion.div
                className="toast"
                role="status"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 15 }}
              >
                <span>
                  <Check size={16} />
                </span>
                {toast}
                <button aria-label="Dismiss notification" onClick={() => setToast('')}>
                  <X size={15} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence mode="wait">
            {modal && (
              <DashboardDialog
                key={`${modal.type}-${'id' in modal ? modal.id : ''}`}
                modal={modal}
                workspace={workspace}
                range={range}
                account={account}
                hasComparison={hasComparison}
                onClose={() => setModal(null)}
                onModal={setModal}
                onExplore={() => navigate('Transactions')}
                notify={setToast}
                onDownloadBackup={downloadBackup}
                onRestoreBackup={restoreBackup}
                onDeleteAll={deleteAllData}
              />
            )}
          </AnimatePresence>
        </div>
      </MotionConfig>
    </CurrencyContext.Provider>
  );
}
