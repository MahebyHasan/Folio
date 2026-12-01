import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Command,
  CreditCard,
  Download,
  Ellipsis,
  FileChartColumn,
  House,
  Landmark,
  LayoutDashboard,
  Leaf,
  Menu,
  Moon,
  PanelLeftClose,
  PiggyBank,
  Plane,
  Plus,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import {
  ACCOUNTS,
  CATEGORIES,
  DEFAULT_BUDGETS,
  DEFAULT_GOALS,
  DEFAULT_RANGE,
  DEMO_BOUNDS,
  SAMPLE_TRANSACTIONS,
  TODAY,
  accountBalance,
  downloadFile,
  exportCSV,
  filterTransactions,
  getBalanceSeries,
  getCashFlow,
  getSummary,
  isoDate,
  money,
  parseDate,
  parseTransactionsCSV,
  previousRange,
  rangeLabel,
  type DateRange,
} from './data';
import {
  MAX_BACKUP_BYTES,
  STORAGE_KEYS,
  parseBackup,
  serializeBackup,
  subscribeStorageIssues,
  validateBudgets,
  validateGoals,
  validateName,
  validateTheme,
  validateTransactions,
  type StorageIssue,
} from './storage';
import { useStoredState } from './hooks/useStoredState';
import {
  BalanceChart,
  CashFlowChart,
  SmallLine,
  Sparkline,
  SpendingChart,
} from './components/Charts';
import { TransactionsTable } from './components/Transactions';
import { Logo } from './components/UI';
import { DashboardDialog, METRIC_LABELS, type ModalState } from './components/Dialogs';

type Page = 'Overview' | 'Transactions' | 'Accounts' | 'Budgets' | 'Savings goals' | 'Reports';

const STORAGE_ISSUE_MESSAGES: Record<StorageIssue['kind'], string> = {
  recovered:
    'Some saved entries could not be read and were skipped. A copy of the original was kept.',
  reset:
    'Saved data could not be read, so a fresh start was loaded. A copy of the original was kept.',
  'write-failed':
    'Your latest changes could not be saved. Download a backup from Settings to keep them safe.',
};

const NAV_ITEMS: { name: Page; icon: typeof LayoutDashboard }[] = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Transactions', icon: ArrowDownLeft },
  { name: 'Accounts', icon: Wallet },
  { name: 'Budgets', icon: ChartNoAxesCombined },
  { name: 'Savings goals', icon: Target },
];
const PAGE_COPY: Record<Page, { title: string; description: string }> = {
  Overview: {
    title: 'Your money, at a glance.',
    description: 'A little clarity today. A little more possibility tomorrow.',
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
    description: 'Give every dollar a purpose, with room for real life.',
  },
  'Savings goals': {
    title: 'Good things are growing.',
    description: 'Turn your someday plans into a little everyday progress.',
  },
  Reports: {
    title: 'Find the story in your numbers.',
    description: 'A clearer perspective on the way you earn, spend, and save.',
  },
};
const METRIC_ICONS = {
  balance: Wallet,
  income: ArrowDownLeft,
  expenses: ArrowUpRight,
  savings: PiggyBank,
};
const PRESETS = [
  { label: 'This month', range: DEFAULT_RANGE },
  { label: 'Last month', range: { start: '2026-04-01', end: '2026-04-30' } },
  { label: 'Last 3 months', range: { start: '2026-03-01', end: TODAY } },
  { label: 'Year to date', range: { start: '2026-01-01', end: TODAY } },
];

export default function App() {
  const [page, setPage] = useState<Page>('Overview');
  const [range, setRange] = useState<DateRange>(DEFAULT_RANGE);
  const [draftRange, setDraftRange] = useState<DateRange>(DEFAULT_RANGE);
  const [account, setAccount] = useState('all');
  const [theme, setTheme] = useStoredState(STORAGE_KEYS.theme, 'light', validateTheme);
  const [name, setName] = useStoredState(STORAGE_KEYS.name, 'Alex Morgan', validateName);
  const [transactions, setTransactions] = useStoredState(
    STORAGE_KEYS.transactions,
    SAMPLE_TRANSACTIONS,
    validateTransactions
  );
  const [goals, setGoals] = useStoredState(STORAGE_KEYS.goals, DEFAULT_GOALS, validateGoals);
  const [budgets, setBudgets] = useStoredState<Record<string, number>>(
    STORAGE_KEYS.budgets,
    { ...DEFAULT_BUDGETS },
    validateBudgets
  );
  const [popover, setPopover] = useState<'date' | 'account' | 'notifications' | null>(null);
  const [mobileNav, setMobileNav] = useState(false);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [toast, setToast] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [notificationsRead, setNotificationsRead] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(
    () => filterTransactions(transactions, range, account),
    [transactions, range, account]
  );
  const summary = useMemo(
    () => getSummary(transactions, range, account),
    [transactions, range, account]
  );
  const previous = useMemo(
    () => getSummary(transactions, previousRange(range), account),
    [transactions, range, account]
  );
  const balances = useMemo(
    () => getBalanceSeries(transactions, range, account),
    [transactions, range, account]
  );
  const cashflow = useMemo(
    () => getCashFlow(transactions, range, account),
    [transactions, range, account]
  );
  // Stable series prevent incidental UI changes from replaying chart animations.
  const sparklines = useMemo(
    () => ({
      balance: balances.map(point => point.balance),
      income: cashflow.map((_, index) =>
        cashflow.slice(0, index + 1).reduce((sum, point) => sum + point.income, 0)
      ),
      expenses: cashflow.map(point => point.expenses),
      savings: cashflow.map(point =>
        point.income ? ((point.income - point.expenses) / point.income) * 100 : 0
      ),
    }),
    [balances, cashflow]
  );
  const hasComparison = previousRange(range).start >= DEMO_BOUNDS.open;
  const selectedAccount = ACCOUNTS.find(a => a.id === account);
  const firstName = name.trim().split(' ')[0] || 'Alex';
  const initials =
    name
      .trim()
      .split(/\s+/)
      .map(n => n[0])
      .slice(0, 2)
      .join('') || 'AM';
  const dateIsValid =
    !!draftRange.start &&
    !!draftRange.end &&
    draftRange.start <= draftRange.end &&
    draftRange.start >= DEMO_BOUNDS.open &&
    draftRange.end <= TODAY;
  const budgetPeriodMultiplier = useMemo(() => {
    let total = 0;
    const current = parseDate(range.start),
      end = parseDate(range.end);
    while (current <= end) {
      total += 1 / new Date(current.getFullYear(), current.getMonth() + 1, 0).getDate();
      current.setDate(current.getDate() + 1);
    }
    return total;
  }, [range]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#141a18' : '#287957');
    }
  }, [theme]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(
    () => subscribeStorageIssues(issue => setToast(STORAGE_ISSUE_MESSAGES[issue.kind])),
    []
  );
  useLayoutEffect(() => {
    if (!popover) return;
    const element = document.querySelector<HTMLElement>(
      `.${popover === 'notifications' ? 'notification' : popover}-popover`
    );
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
    setPage(next);
    setMobileNav(false);
    setPopover(null);
    setCategoryFilter('all');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function selectCategory(category: string) {
    setPage('Transactions');
    setCategoryFilter(category);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function download() {
    exportCSV(filtered, `folio-${range.start}-to-${range.end}.csv`);
    setToast(`Exported ${filtered.length} transactions. A little clarity, to go.`);
  }
  function resetDemo() {
    if (
      !window.confirm(
        'Reset all demo transactions, budgets, and goals? Your personal notes and changes will be removed.'
      )
    )
      return;
    setTransactions(SAMPLE_TRANSACTIONS);
    setGoals(DEFAULT_GOALS);
    setBudgets({ ...DEFAULT_BUDGETS });
    setRange(DEFAULT_RANGE);
    setAccount('all');
    setModal(null);
    setToast('A fresh start. Your demo workspace has been reset.');
  }
  function downloadBackup() {
    downloadFile(
      serializeBackup({ name, theme, transactions, goals, budgets }),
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
    const result = parseBackup(text, { name, theme, transactions, goals, budgets });
    if (!result.ok) {
      setToast(result.error);
      return;
    }
    const { data, exportedAt, issues } = result.backup;
    const savedOn = exportedAt
      ? ` saved on ${new Date(exportedAt).toLocaleString('en-US', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })}`
      : '';
    const skipped = issues ? `\n${issues} unreadable entries will be skipped.` : '';
    if (
      !window.confirm(
        `Replace all current data with the backup${savedOn}?\n\n` +
          `It contains ${data.transactions.length} transactions and ${data.goals.length} goals.` +
          `${skipped}\n\nYour current data will be replaced. Download a backup first if you may need it.`
      )
    ) {
      return;
    }
    setTransactions(data.transactions);
    setGoals(data.goals);
    setBudgets(data.budgets);
    setName(data.name);
    setTheme(data.theme);
    setAccount('all');
    setModal(null);
    setToast(`Backup restored. ${data.transactions.length} transactions are back in place.`);
  }
  function handleImportClick() {
    fileInputRef.current?.click();
  }
  async function handleImportChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const { transactions: parsed, errors } = parseTransactionsCSV(text);
    if (parsed.length > 0) {
      setTransactions(current => [...current, ...parsed]);
      setToast(`Imported ${parsed.length} transactions. Your numbers, your data.`);
    } else {
      setToast(errors[0] ?? 'Nothing could be read from that file.');
    }
    event.target.value = '';
  }

  const sharedChartProps = { transactions, range, account };
  const showFilters = page !== 'Savings goals';

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          hidden
          aria-label="Import transactions from CSV"
          onChange={handleImportChange}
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
          <div className="workspace-label">
            <span className="workspace-avatar">
              <House size={13} />
            </span>
            Personal workspace
            <ChevronDown size={12} />
          </div>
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
          <div className="nav-group-label insights-label">INSIGHTS</div>
          <nav aria-label="Reports">
            <button
              className={`nav-item ${page === 'Reports' ? 'nav-active' : ''}`}
              onClick={() => navigate('Reports')}
            >
              {page === 'Reports' && (
                <motion.span className="nav-active-background" layoutId="nav-active" />
              )}
              <FileChartColumn size={18} strokeWidth={1.7} />
              <span>Reports</span>
              <span className="new-label">New</span>
            </button>
          </nav>
          <div className="sidebar-accounts">
            <div className="nav-group-label">
              YOUR ACCOUNTS<span>3</span>
            </div>
            {ACCOUNTS.map(a => (
              <button
                className={`sidebar-account ${account === a.id ? 'account-selected' : ''}`}
                key={a.id}
                onClick={() => {
                  setAccount(account === a.id ? 'all' : a.id);
                  setMobileNav(false);
                }}
                title={`Filter by ${a.name}`}
              >
                <span className={`bank-mark bank-${a.id}`}>
                  {a.id === 'checking' ? (
                    <span className="chase-mark" />
                  ) : a.id === 'savings' ? (
                    <span className="ally-mark">a</span>
                  ) : (
                    <span className="amex-mark">
                      AM
                      <br />
                      EX
                    </span>
                  )}
                </span>
                <span>
                  {a.bank}
                  <small>
                    {a.id === 'credit'
                      ? 'Credit card'
                      : a.id === 'checking'
                        ? 'Checking account'
                        : 'Savings account'}
                  </small>
                </span>
                {account === a.id ? (
                  <Check size={13} />
                ) : (
                  <span className="account-dots">{a.number}</span>
                )}
              </button>
            ))}
          </div>
          <div className="sidebar-bottom">
            <div className="sidebar-note">
              <span className="tiny-leaf">
                <Leaf size={16} />
              </span>
              <span>
                A little more peace of mind.
                <small>That's what money is for.</small>
              </span>
            </div>
            <button className="nav-item" onClick={() => setModal({ type: 'settings' })}>
              <Settings2 size={18} strokeWidth={1.7} />
              <span>Settings</span>
            </button>
            <button className="nav-item" onClick={() => setModal({ type: 'help' })}>
              <CircleHelp size={18} strokeWidth={1.7} />
              <span>Help & support</span>
              <ArrowUpRight size={13} className="nav-end-icon" />
            </button>
            <button className="profile-button" onClick={() => setModal({ type: 'settings' })}>
              <span className="avatar">
                {initials}
                <i />
              </span>
              <span className="profile-info">
                <strong>{name}</strong>
                <small>Personal account</small>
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
              <PanelLeftClose className="desktop-sidebar-icon" size={18} strokeWidth={1.6} />
              <span className="breadcrumb-workspace">Workspace</span>
              <ChevronRight className="breadcrumb-chevron" size={13} />
              <strong>{page}</strong>
            </div>
            <div className="topbar-actions">
              <button className="global-search" onClick={() => setModal({ type: 'search' })}>
                <Search size={16} />
                <span>Search anything...</span>
                <kbd>
                  <Command size={10} />K
                </kbd>
              </button>
              <span className="topbar-divider" />
              <button
                className="icon-button theme-button"
                aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              >
                {theme === 'light' ? (
                  <Moon size={18} strokeWidth={1.7} />
                ) : (
                  <Sun size={18} strokeWidth={1.7} />
                )}
              </button>
              <div className="popover-anchor">
                <button
                  className="icon-button notification-button"
                  aria-label="Notifications"
                  onClick={() => setPopover(popover === 'notifications' ? null : 'notifications')}
                >
                  <Bell size={18} strokeWidth={1.7} />
                  {!notificationsRead && <i />}
                </button>
                <AnimatePresence>
                  {popover === 'notifications' && (
                    <motion.div
                      className="popover notification-popover"
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 5 }}
                    >
                      <div className="popover-heading">
                        <strong>Your money, in the loop.</strong>
                        <button
                          title="Mark all as read"
                          aria-label="Mark all notifications as read"
                          onClick={() => {
                            setNotificationsRead(true);
                            setToast('All caught up. Notifications marked as read.');
                          }}
                        >
                          <CheckCheck size={18} />
                        </button>
                      </div>
                      <button className="notification-item" onClick={() => navigate('Reports')}>
                        <span>
                          <FileChartColumn size={18} />
                        </span>
                        <div>
                          <strong>Your snapshot is ready</strong>
                          <p>Explore your numbers for {rangeLabel(range)}.</p>
                          <small>
                            View your report
                            <ArrowRight size={11} />
                          </small>
                        </div>
                      </button>
                      <button
                        className="notification-item"
                        onClick={() => navigate('Savings goals')}
                      >
                        <span>
                          <PiggyBank size={18} />
                        </span>
                        <div>
                          <strong>
                            {summary.net >= 0 ? 'Room to grow' : 'A moment to check in'}
                          </strong>
                          <p>
                            {summary.net >= 0
                              ? `You earned ${money(summary.net, 0)} more than you spent this period.`
                              : 'Your spending is above your income this period.'}
                          </p>
                          <small>
                            Visit your goals
                            <ArrowRight size={11} />
                          </small>
                        </div>
                      </button>
                      <div className="notification-bottom">Insights from your demo workspace</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <button
                className="topbar-avatar"
                onClick={() => setModal({ type: 'settings' })}
                aria-label="Open profile settings"
              >
                {initials}
              </button>
            </div>
          </header>

          <main className="main-content">
            <div className="page-heading">
              <div>
                <div className="welcome-line">YOUR PERSONAL FINANCE, SIMPLIFIED</div>
                <h1>{PAGE_COPY[page].title}</h1>
                <p>
                  {page === 'Overview' ? (
                    <>Welcome back, {firstName}. Here's the big picture.</>
                  ) : (
                    PAGE_COPY[page].description
                  )}
                </p>
              </div>
              <div className="header-actions">
                {showFilters ? (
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
                              <strong>A different perspective</strong>
                              <CalendarDays size={16} />
                            </div>
                            <div className="date-presets">
                              {PRESETS.map(preset => (
                                <button
                                  key={preset.label}
                                  className={
                                    range.start === preset.range.start &&
                                    range.end === preset.range.end
                                      ? 'preset-active'
                                      : ''
                                  }
                                  onClick={() => {
                                    setRange(preset.range);
                                    setPopover(null);
                                  }}
                                >
                                  {preset.label}
                                  {range.start === preset.range.start &&
                                    range.end === preset.range.end && <Check size={14} />}
                                </button>
                              ))}
                            </div>
                            <div className="custom-range-label">Or choose your own dates</div>
                            <div className="date-inputs">
                              <label>
                                From
                                <input
                                  type="date"
                                  value={draftRange.start}
                                  min={DEMO_BOUNDS.open}
                                  max={draftRange.end || TODAY}
                                  onChange={e =>
                                    setDraftRange({
                                      ...draftRange,
                                      start: e.target.value,
                                    })
                                  }
                                />
                              </label>
                              <label>
                                To
                                <input
                                  type="date"
                                  value={draftRange.end}
                                  min={draftRange.start || DEMO_BOUNDS.open}
                                  max={TODAY}
                                  onChange={e =>
                                    setDraftRange({
                                      ...draftRange,
                                      end: e.target.value,
                                    })
                                  }
                                />
                              </label>
                            </div>
                            {!dateIsValid && (
                              <p className="form-error">
                                Choose dates between Oct 1, 2025 and May 31, 2026.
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
                            <p className="date-demo-note">Sample data through May 31, 2026</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                    <div className="popover-anchor">
                      <button
                        className={`button filter-button ${popover === 'account' ? 'button-open' : ''}`}
                        onClick={() => setPopover(popover === 'account' ? null : 'account')}
                        aria-expanded={popover === 'account'}
                      >
                        <span>{selectedAccount ? selectedAccount.bank : 'All accounts'}</span>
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
                              <strong>See your money, your way</strong>
                            </div>
                            <button
                              className={account === 'all' ? 'selected-account' : ''}
                              onClick={() => {
                                setAccount('all');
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
                            {ACCOUNTS.map(a => (
                              <button
                                key={a.id}
                                className={account === a.id ? 'selected-account' : ''}
                                onClick={() => {
                                  setAccount(a.id);
                                  setPopover(null);
                                }}
                              >
                                <span className="account-option-icon">
                                  {a.id === 'credit' ? (
                                    <CreditCard size={17} />
                                  ) : (
                                    <Landmark size={17} />
                                  )}
                                </span>
                                <span>
                                  <strong>{a.name}</strong>
                                  <small>
                                    {a.bank} / {a.number}
                                  </small>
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
                      onClick={download}
                      aria-label="Export transactions"
                      title="Export transactions as CSV"
                    >
                      <Download size={15} />
                      <span>Export</span>
                    </button>
                    <button
                      className="button"
                      onClick={handleImportClick}
                      aria-label="Import transactions from CSV"
                      title="Import transactions from CSV"
                    >
                      <Upload size={15} />
                      <span>Import</span>
                    </button>
                  </>
                ) : (
                  <button className="button primary" onClick={() => setModal({ type: 'add-goal' })}>
                    <Plus size={16} />
                    New goal
                  </button>
                )}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={page}
                initial={{ opacity: 0, y: 9 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.24 }}
              >
                {(page === 'Overview' || page === 'Reports') && (
                  <>
                    <div className="kpi-grid">
                      {(['balance', 'income', 'expenses', 'savings'] as const).map((key, i) => {
                        const Icon = METRIC_ICONS[key];
                        const change =
                          key === 'savings'
                            ? summary.savings - previous.savings
                            : previous[key]
                              ? ((summary[key] - previous[key]) / Math.abs(previous[key])) * 100
                              : null;
                        const hasTrend = key === 'savings' ? true : previous[key] !== 0;
                        const positive =
                          key === 'expenses' ? (change ?? 0) <= 0 : (change ?? 0) >= 0;
                        const values = sparklines[key];
                        return (
                          <motion.button
                            className="kpi-card"
                            key={key}
                            onClick={() => setModal({ type: 'metric', metric: key })}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.06, duration: 0.35 }}
                          >
                            <div className="kpi-top">
                              <span>{METRIC_LABELS[key]}</span>
                              <span className={`kpi-icon kpi-icon-${key}`}>
                                <Icon size={17} strokeWidth={1.7} />
                              </span>
                            </div>
                            <div
                              className="kpi-value"
                              key={`${range.start}-${account}-${summary[key]}`}
                            >
                              {key === 'savings'
                                ? `${summary.savings.toFixed(1)}%`
                                : money(summary[key])}
                            </div>
                            <div className="kpi-bottom">
                              <div>
                                <span
                                  className={`trend ${positive ? 'trend-positive' : 'trend-negative'}`}
                                >
                                  {hasComparison && hasTrend ? (
                                    <>
                                      {(change ?? 0) >= 0 ? (
                                        <ArrowUp size={11} />
                                      ) : (
                                        <ArrowDown size={11} />
                                      )}
                                      {Math.abs(change ?? 0).toFixed(1)}
                                      {key === 'savings' ? ' pts' : '%'}
                                    </>
                                  ) : (
                                    'N/A'
                                  )}
                                </span>
                                <span className="comparison-label">
                                  {hasComparison ? 'vs. previous period' : 'No prior period'}
                                </span>
                              </div>
                              <Sparkline
                                values={values}
                                color={key === 'expenses' ? '#929d8b' : '#4b926c'}
                                id={key}
                              />
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                    <div className="primary-chart-grid">
                      <BalanceChart {...sharedChartProps} />
                      <SpendingChart {...sharedChartProps} onCategory={selectCategory} />
                    </div>
                    {page === 'Overview' ? (
                      <div className="secondary-grid">
                        <CashFlowChart {...sharedChartProps} />
                        <TransactionsTable
                          transactions={filtered}
                          onSelect={transaction => setModal({ type: 'transaction', transaction })}
                          onViewAll={() => navigate('Transactions')}
                        />
                      </div>
                    ) : (
                      <div className="report-bottom-grid">
                        <CashFlowChart {...sharedChartProps} />
                        <section className="report-summary">
                          <span className="report-icon">
                            <Leaf size={25} />
                          </span>
                          <div className="eyebrow">YOUR PERIOD IN PERSPECTIVE</div>
                          <h2>
                            {summary.net >= 0
                              ? "You're making room for more."
                              : 'A little awareness goes a long way.'}
                          </h2>
                          <p>
                            {summary.net >= 0
                              ? `You saved ${money(summary.net)} this period. That's ${summary.savings.toFixed(1)}% of everything you earned, ready for whatever comes next.`
                              : `You spent ${money(-summary.net)} more than you earned this period. Your budget is a good place to find a little breathing room.`}
                          </p>
                          <button className="button primary" onClick={download}>
                            <Download size={16} />
                            Download your transactions
                          </button>
                          <small>
                            {filtered.length} transactions across{' '}
                            {account === 'all' ? '3 accounts' : '1 account'}
                            <span />
                            {rangeLabel(range)}
                          </small>
                        </section>
                      </div>
                    )}
                  </>
                )}
                {page === 'Transactions' && (
                  <>
                    <div className="transaction-summary">
                      <span>
                        <i className="summary-icon income">
                          <ArrowDownLeft size={17} />
                        </i>
                        <span>
                          Money in<strong>{money(summary.income)}</strong>
                        </span>
                      </span>
                      <span>
                        <i className="summary-icon expense">
                          <ArrowUpRight size={17} />
                        </i>
                        <span>
                          Money out<strong>{money(summary.expenses)}</strong>
                        </span>
                      </span>
                      <span>
                        <i className="summary-icon">
                          <ArrowRight size={17} />
                        </i>
                        <span>
                          Net cash flow
                          <strong className={summary.net >= 0 ? 'text-green' : 'text-red'}>
                            {summary.net >= 0 ? '+' : ''}
                            {money(summary.net)}
                          </strong>
                        </span>
                      </span>
                    </div>
                    <TransactionsTable
                      transactions={filtered}
                      onSelect={transaction => setModal({ type: 'transaction', transaction })}
                      full
                      initialCategory={categoryFilter}
                      onClearCategory={() => setCategoryFilter('all')}
                      onAdd={() => setModal({ type: 'add-transaction' })}
                    />
                  </>
                )}
                {page === 'Accounts' && (
                  <>
                    <div className="section-intro">
                      <div>
                        <span className="eyebrow">YOUR COMBINED BALANCE</span>
                        <h2>{money(summary.balance)}</h2>
                        <p>Assets minus credit card balances. A more complete picture.</p>
                      </div>
                      <span className="demo-indicator">
                        <span />3 demo accounts
                      </span>
                    </div>
                    <div className="account-list">
                      {ACCOUNTS.filter(a => account === 'all' || a.id === account).map(a => (
                        <section className="account-row" key={a.id}>
                          <span className={`large-bank-mark bank-${a.id}`}>
                            {a.id === 'checking' ? (
                              <Landmark size={26} />
                            ) : a.id === 'savings' ? (
                              <PiggyBank size={26} />
                            ) : (
                              <CreditCard size={26} />
                            )}
                          </span>
                          <div className="account-row-title">
                            <h2>{a.name}</h2>
                            <p>
                              {a.bank}
                              <span className="dot-separator" />
                              Ending in {a.number}
                            </p>
                          </div>
                          <SmallLine
                            values={getBalanceSeries(transactions, range, a.id).map(s => s.balance)}
                            color={a.color}
                          />
                          <div className="account-row-balance">
                            <strong>{money(accountBalance(transactions, range.end, a.id))}</strong>
                            <span>
                              {a.id === 'credit' ? 'Outstanding balance' : 'Available balance'}
                            </span>
                          </div>
                          <button
                            className="button"
                            onClick={() => {
                              setAccount(a.id);
                              navigate('Transactions');
                            }}
                          >
                            Transactions
                            <ArrowUpRight size={14} />
                          </button>
                        </section>
                      ))}
                    </div>
                    <div className="account-disclaimer">
                      <ShieldCheck size={18} />
                      <p>
                        A safe place to explore. These are sample accounts, not live bank
                        connections. Your changes stay in this browser.
                      </p>
                    </div>
                    <BalanceChart {...sharedChartProps} />
                  </>
                )}
                {page === 'Budgets' && (
                  <>
                    <div className="budget-intro">
                      <div>
                        <div className="eyebrow">YOUR SPENDING PLAN</div>
                        <h2>
                          {money(summary.expenses)}
                          <span>
                            {' '}
                            /{' '}
                            {money(
                              Object.values(budgets).reduce((s, b) => s + b, 0) *
                                budgetPeriodMultiplier,
                              0
                            )}
                          </span>
                        </h2>
                        <p>
                          {money(
                            Math.max(
                              0,
                              Object.values(budgets).reduce((s, b) => s + b, 0) *
                                budgetPeriodMultiplier -
                                summary.expenses
                            )
                          )}{' '}
                          of breathing room this period.
                        </p>
                      </div>
                      <span className="budget-note">
                        <CalendarDays size={16} />
                        Limits adjust to your selected dates
                      </span>
                    </div>
                    <div className="budget-grid">
                      {CATEGORIES.map(category => {
                        const spent = -filtered
                          .filter(t => t.category === category.name && t.kind === 'expense')
                          .reduce((s, t) => s + t.amount, 0);
                        const limit = budgets[category.name] * budgetPeriodMultiplier;
                        const percentage = limit ? (spent / limit) * 100 : spent ? 100 : 0;
                        const overBudget = spent > limit;
                        return (
                          <section className="budget-item" key={category.name}>
                            <div className="budget-item-heading">
                              <span style={{ background: category.color }} />
                              <h2>{category.name}</h2>
                              <button
                                className="icon-button"
                                aria-label={`Edit ${category.name} budget`}
                                onClick={() =>
                                  setModal({
                                    type: 'budget',
                                    category: category.name,
                                  })
                                }
                              >
                                <Settings2 size={16} />
                              </button>
                            </div>
                            <strong>
                              {money(spent)}
                              <small>of {money(limit, 0)}</small>
                            </strong>
                            <div className="progress-track">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{
                                  width: `${Math.min(percentage, 100)}%`,
                                }}
                                transition={{ duration: 0.65 }}
                                style={{
                                  background: overBudget ? 'var(--red)' : category.color,
                                }}
                              />
                            </div>
                            <div className="budget-item-footer">
                              <span className={overBudget ? 'text-red' : ''}>
                                {overBudget
                                  ? `${money(spent - limit, 0)} over budget`
                                  : `${money(limit - spent, 0)} left to spend`}
                              </span>
                              <span>{percentage.toFixed(0)}%</span>
                            </div>
                            <button
                              className="text-button"
                              onClick={() => selectCategory(category.name)}
                            >
                              See transactions
                              <ArrowRight size={13} />
                            </button>
                          </section>
                        );
                      })}
                    </div>
                  </>
                )}
                {page === 'Savings goals' && (
                  <>
                    <div className="section-intro">
                      <div>
                        <span className="eyebrow">SMALL STEPS, BIG POSSIBILITIES</span>
                        <h2>
                          {money(goals.reduce((s, g) => s + g.saved, 0))}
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
                        const Icon =
                          goal.icon === 'shield'
                            ? ShieldCheck
                            : goal.icon === 'home'
                              ? House
                              : Plane;
                        return (
                          <section className={`goal-item goal-color-${index % 3}`} key={goal.id}>
                            <div className="goal-icon">
                              <Icon size={27} strokeWidth={1.5} />
                            </div>
                            <h2>{goal.name}</h2>
                            <p>
                              {goal.saved >= goal.target
                                ? 'You made it. Take a moment to celebrate.'
                                : `${money(Math.max(0, goal.target - goal.saved), 0)} closer to something good.`}
                            </p>
                            <div className="goal-amount">
                              <strong>{money(goal.saved, 0)}</strong>
                              <span>of {money(goal.target, 0)}</span>
                            </div>
                            <div className="progress-track">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{
                                  width: `${Math.min(100, (goal.saved / goal.target) * 100)}%`,
                                }}
                                transition={{ duration: 0.8 }}
                              />
                            </div>
                            <div className="goal-percent">
                              {((goal.saved / goal.target) * 100).toFixed(0)}% of the way there
                            </div>
                            <button
                              className="button"
                              onClick={() => setModal({ type: 'contribute', goal })}
                            >
                              <Plus size={15} />
                              Add a contribution
                            </button>
                          </section>
                        );
                      })}
                    </div>
                    <div className="account-disclaimer">
                      <CircleHelp size={17} />
                      <p>
                        Goals are your own personal tracker. Adding a contribution doesn't move
                        money between accounts.
                      </p>
                    </div>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
            <footer className="page-footer">
              <span>
                <ShieldCheck size={13} />A little clarity. A lot of peace of mind.
              </span>
              <span>
                <i />
                Demo workspace
                <span className="footer-divider" />
                All amounts in USD
              </span>
            </footer>
          </main>
        </div>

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
              key={modal.type}
              modal={modal}
              onClose={() => setModal(null)}
              onModal={setModal}
              onExplore={() => navigate('Transactions')}
              onReset={resetDemo}
              onDownloadBackup={downloadBackup}
              onRestoreBackup={restoreBackup}
              notify={setToast}
              transactions={transactions}
              setTransactions={setTransactions}
              setGoals={setGoals}
              budgets={budgets}
              setBudgets={setBudgets}
              range={range}
              account={account}
              name={name}
              setName={setName}
              theme={theme}
              setTheme={setTheme}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
