import { useMemo, useState, useEffect } from "react";
import {
  ArrowDown,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Banknote,
  BookOpen,
  Building2,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  CreditCard,
  Fuel,
  House,
  Landmark,
  Leaf,
  Music2,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Utensils,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import {
  ACCOUNTS,
  CATEGORIES,
  formatDate,
  money,
  type Transaction,
} from "../data";

export function MerchantIcon({
  logo,
  name,
  small = false,
}: {
  logo: string;
  name?: string;
  small?: boolean;
}) {
  const icons: Record<string, React.ReactNode> = {
    home: <House />,
    wholefoods: <Leaf />,
    groceries: <ShoppingBag />,
    coffee: <Coffee />,
    food: <Utensils />,
    amazon: <span className="amazon-letter">a</span>,
    uniqlo: (
      <span className="uniqlo-letter">
        UNI
        <br />
        QLO
      </span>
    ),
    apple: (
      <svg viewBox="0 0 24 24" fill="currentColor" stroke="none">
        <path d="M17.4 12.8c0-2 1.6-3 1.7-3.1-1-1.4-2.4-1.6-3-1.6-1.3-.1-2.6.8-3.2.8-.7 0-1.7-.8-2.8-.7-1.5 0-2.9.9-3.7 2.2-1.6 2.7-.4 6.7 1.1 8.9.8 1 1.6 2.1 2.8 2 .9 0 1.4-.6 2.8-.6s1.8.6 3 .6c1.1 0 1.8-1 2.5-2 .9-1.2 1.3-2.5 1.3-2.5-.1-.1-2.5-1-2.5-4zM15.3 6.7c.6-.8 1-1.8.9-2.9-.9 0-2.1.6-2.8 1.3-.6.7-1.2 1.8-1 2.8 1 .1 2.1-.5 2.9-1.2z" />
      </svg>
    ),
    book: <BookOpen />,
    uber: <span className="uber-letter">Uber</span>,
    fuel: <Fuel />,
    transit: <CreditCard />,
    phone: <Smartphone />,
    energy: <Zap />,
    wifi: <Wifi />,
    spotify: <Music2 />,
    netflix: <b className="netflix-letter">N</b>,
    figma: (
      <span className="figma-mark">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    ),
    adobe: <b>A</b>,
    linear: <span className="linear-mark" />,
    paypal: <b className="paypal-letter">P</b>,
    sale: <ShoppingBag />,
    bank: <Landmark />,
    transfer: <ArrowLeftRight />,
    custom: <Banknote />,
  };
  return (
    <span
      className={`merchant-icon merchant-${logo} ${small ? "small" : ""}`}
      aria-hidden="true"
      title={name}
    >
      {icons[logo] || <Building2 />}
    </span>
  );
}

type Props = {
  transactions: Transaction[];
  onSelect: (transaction: Transaction) => void;
  onViewAll?: () => void;
  full?: boolean;
  initialCategory?: string;
  onClearCategory?: () => void;
  onAdd?: () => void;
};

export function TransactionsTable({
  transactions,
  onSelect,
  onViewAll,
  full = false,
  initialCategory = "all",
  onClearCategory,
  onAdd,
}: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [kind, setKind] = useState("all");
  const [showFilters, setShowFilters] = useState(full);
  const [sortKey, setSortKey] = useState<
    "date" | "name" | "category" | "amount"
  >("date");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(0);
  const pageSize = full ? 10 : 5;

  useEffect(() => {
    setCategory(initialCategory);
    if (initialCategory !== "all") setShowFilters(true);
  }, [initialCategory]);
  useEffect(() => {
    setPage(0);
  }, [query, category, kind, transactions, pageSize]);
  const filtered = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            (category === "all" || t.category === category) &&
            (kind === "all" || t.kind === kind) &&
            `${t.name} ${t.description} ${t.category} ${t.amount}`
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((a, b) => {
          const comparison =
            sortKey === "amount"
              ? a.amount - b.amount
              : String(a[sortKey]).localeCompare(String(b[sortKey]));
          return comparison * (sortDirection === "asc" ? 1 : -1);
        }),
    [transactions, category, kind, query, sortKey, sortDirection],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pages - 1);
  const sort = (key: typeof sortKey) => {
    setSortKey(key);
    setSortDirection(
      sortKey === key && sortDirection === "desc" ? "asc" : "desc",
    );
  };
  const reset = () => {
    setQuery("");
    setCategory("all");
    setKind("all");
    onClearCategory?.();
  };
  const sortIcon = (key: typeof sortKey) =>
    sortKey === key ? (
      <ArrowDown
        size={11}
        className={sortDirection === "asc" ? "sort-up" : ""}
      />
    ) : (
      <ArrowUpDown size={10} />
    );

  return (
    <section
      className={`panel transactions-panel ${full ? "full-table" : ""}`}
      aria-label="Transactions"
    >
      <div className="panel-heading">
        <div>
          <h2>
            {full ? "Your transactions" : "Recent transactions"}
            <span className="count-label">{filtered.length}</span>
          </h2>
          {full && <p>Every little detail, in one place.</p>}
        </div>
        <div className="table-actions">
          <button
            className={`icon-button small-button ${showFilters ? "active-filter" : ""}`}
            onClick={() => setShowFilters(!showFilters)}
            aria-label="Filter transactions"
            title="Filter transactions"
          >
            <SlidersHorizontal size={15} />
          </button>
          {full && onAdd ? (
            <button className="button primary small-button" onClick={onAdd}>
              Add transaction
            </button>
          ) : (
            <button className="text-button" onClick={onViewAll}>
              View all
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
      {showFilters && (
        <div className="table-filters">
          <div className="table-search">
            <Search size={14} />
            <input
              aria-label="Search transactions in table"
              placeholder="Search transactions..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button aria-label="Clear search" onClick={() => setQuery("")}>
                <X size={13} />
              </button>
            )}
          </div>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All categories</option>
            {[
              ...CATEGORIES.map((c) => c.name),
              "Salary",
              "Freelance",
              "Interest",
              "Other income",
              "Transfer",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Filter by transaction type"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="all">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expenses</option>
            <option value="transfer">Transfers</option>
          </select>
          {(query || category !== "all" || kind !== "all") && (
            <button
              className="reset-filters"
              onClick={reset}
              title="Reset table filters"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {(["name", "category", "date", "amount"] as const).map((key) => (
                <th
                  key={key}
                  className={key === "amount" ? "amount-cell" : ""}
                  aria-sort={
                    sortKey === key
                      ? sortDirection === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                  }
                >
                  <button onClick={() => sort(key)}>
                    {key === "name"
                      ? "Transaction"
                      : key.charAt(0).toUpperCase() + key.slice(1)}
                    {sortIcon(key)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered
              .slice(currentPage * pageSize, (currentPage + 1) * pageSize)
              .map((transaction) => (
                <tr
                  key={transaction.id}
                  onClick={() => onSelect(transaction)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") onSelect(transaction);
                  }}
                  aria-label={`View ${transaction.name}, ${money(transaction.amount)}`}
                >
                  <td>
                    <div className="merchant-cell">
                      <MerchantIcon
                        logo={transaction.logo}
                        name={transaction.name}
                      />
                      <span>
                        <strong>{transaction.name}</strong>
                        <small>
                          {full
                            ? ACCOUNTS.find((a) => a.id === transaction.account)
                                ?.name
                            : transaction.description}
                        </small>
                      </span>
                    </div>
                  </td>
                  <td>
                    <span
                      className={`category-tag category-${transaction.kind}`}
                    >
                      <i />
                      {transaction.category}
                    </span>
                  </td>
                  <td className="date-cell">
                    {formatDate(transaction.date, {
                      month: "short",
                      day: "numeric",
                    })}
                    {full && (
                      <span className="date-year">
                        , {transaction.date.slice(0, 4)}
                      </span>
                    )}
                  </td>
                  <td
                    className={`amount-cell ${transaction.kind === "income" ? "income-amount" : ""}`}
                  >
                    {transaction.amount > 0 ? "+" : "-"}
                    {money(Math.abs(transaction.amount))}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && (
        <div className="table-empty">
          <Search size={25} />
          <strong>No transactions found</strong>
          <p>Try another search or adjust your filters.</p>
          <button className="text-button" onClick={reset}>
            Clear table filters
            <ArrowRight size={14} />
          </button>
        </div>
      )}
      <div className="table-footer">
        <span>
          {filtered.length
            ? `${currentPage * pageSize + 1}-${Math.min((currentPage + 1) * pageSize, filtered.length)} of ${filtered.length} transactions`
            : "0 transactions"}
        </span>
        <div className="pagination">
          <button
            disabled={currentPage === 0}
            onClick={() => setPage(currentPage - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
          </button>
          {full && (
            <span>
              {currentPage + 1} / {pages}
            </span>
          )}
          <button
            disabled={currentPage >= pages - 1}
            onClick={() => setPage(currentPage + 1)}
            aria-label="Next page"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </section>
  );
}

export function TransactionDetail({
  transaction,
  onSave,
}: {
  transaction: Transaction;
  onSave: (note: string) => void;
}) {
  const [note, setNote] = useState(transaction.note || "");
  const [saved, setSaved] = useState(false);
  return (
    <div className="transaction-detail">
      <div className="detail-merchant">
        <MerchantIcon logo={transaction.logo} />
        <div>
          <h3>{transaction.name}</h3>
          <p>{transaction.description}</p>
        </div>
      </div>
      <div
        className={`detail-amount ${transaction.kind === "income" ? "text-green" : ""}`}
      >
        {transaction.amount >= 0 ? "+" : "-"}
        {money(Math.abs(transaction.amount))}
        <span className="status-label">
          <Check size={12} />
          {transaction.status}
        </span>
      </div>
      <dl className="detail-list">
        <div>
          <dt>Date</dt>
          <dd>{formatDate(transaction.date)}</dd>
        </div>
        <div>
          <dt>Account</dt>
          <dd>{ACCOUNTS.find((a) => a.id === transaction.account)?.name}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{transaction.category}</dd>
        </div>
        <div>
          <dt>Transaction type</dt>
          <dd className="capitalize">
            {transaction.kind === "income" ? (
              <ArrowDownLeft size={14} />
            ) : (
              <ArrowUpRight size={14} />
            )}
            {transaction.kind}
          </dd>
        </div>
        <div>
          <dt>Reference</dt>
          <dd className="reference">FL-{transaction.id.toUpperCase()}</dd>
        </div>
      </dl>
      <label className="field-label" htmlFor="transaction-note">
        A note for future you
      </label>
      <textarea
        id="transaction-note"
        placeholder="What was this for?"
        value={note}
        onChange={(e) => {
          setNote(e.target.value);
          setSaved(false);
        }}
        rows={3}
      />
      <button
        className="button primary full-width"
        onClick={() => {
          onSave(note);
          setSaved(true);
        }}
      >
        {saved ? (
          <>
            <Check size={16} />
            Note saved
          </>
        ) : (
          "Save note"
        )}
      </button>
    </div>
  );
}
