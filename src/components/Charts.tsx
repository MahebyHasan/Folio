import { useEffect, useId, useMemo, useState } from "react";
import { useReducedMotion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  CircleHelp,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  CATEGORIES,
  accountBalance,
  getBalanceSeries,
  getCashFlow,
  isoDate,
  money,
  parseDate,
  previousRange,
  shortMoney,
  type Transaction,
  type DateRange,
} from "../data";

type ChartProps = {
  transactions: Transaction[];
  range: DateRange;
  account: string;
};
type TooltipEntry = {
  name?: string;
  value?: number;
  color?: string;
  payload?: { fullLabel?: string; name?: string };
};

const EMPTY_SPENDING = [
  { name: "No spending", value: 1, color: "var(--border)" },
];

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="tooltip-label">
        {payload[0]?.payload?.fullLabel || label || payload[0]?.name}
      </div>
      {payload
        .filter((p) => p.value !== undefined)
        .map((entry, i) => (
          <div className="tooltip-row" key={i}>
            <span>
              <i style={{ background: entry.color }} />
              {entry.name}
            </span>
            <strong>{money(Number(entry.value))}</strong>
          </div>
        ))}
    </div>
  );
}

export function Sparkline({
  values,
  color = "#2d8760",
  id,
}: {
  values: number[];
  color?: string;
  id: string;
}) {
  const reduceMotion = useReducedMotion();
  const data = useMemo(
    () =>
      (values.length > 1 ? values : [0, ...values]).map((value) => ({ value })),
    [values],
  );
  return (
    <div className="sparkline" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 4, right: 0, left: 0, bottom: 1 }}
        >
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.16} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={["dataMin - 5", "dataMax + 5"]} />
          <Area
            dataKey="value"
            type="monotone"
            stroke={color}
            strokeWidth={1.8}
            fill={`url(#spark-${id})`}
            isAnimationActive={!reduceMotion}
            animationDuration={1000}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function BalanceChart({ transactions, range, account }: ChartProps) {
  const [compare, setCompare] = useState(true);
  const [view, setView] = useState<"balance" | "change">("balance");
  const id = useId().replace(/:/g, "");
  const series = useMemo(
    () => getBalanceSeries(transactions, range, account),
    [transactions, range, account],
  );
  const hasComparison = previousRange(range).start >= "2025-10-01";
  const openingDate = parseDate(range.start);
  openingDate.setDate(openingDate.getDate() - 1);
  const previousOpeningDate = parseDate(previousRange(range).start);
  previousOpeningDate.setDate(previousOpeningDate.getDate() - 1);
  const opening = accountBalance(transactions, isoDate(openingDate), account);
  const previousOpening = accountBalance(
    transactions,
    isoDate(previousOpeningDate),
    account,
  );
  const data = useMemo(
    () =>
      series.map((point) => ({
        ...point,
        balance: view === "balance" ? point.balance : point.balance - opening,
        previous:
          view === "balance"
            ? point.previous
            : point.previous - previousOpening,
      })),
    [series, view, opening, previousOpening],
  );
  const current = series[series.length - 1]?.balance || 0;
  const gain = current - opening;

  return (
    <section
      className="panel balance-panel"
      aria-label="Balance overview chart"
    >
      <div className="panel-heading">
        <div>
          <h2>
            Balance overview{" "}
            <span
              className="heading-info"
              title="Your combined account balance, including credit card liabilities."
            >
              <CircleHelp size={14} />
            </span>
          </h2>
          <p>A little progress, every day.</p>
        </div>
        <div className="segmented-control">
          <button
            className={view === "balance" ? "selected" : ""}
            onClick={() => setView("balance")}
          >
            Balance
          </button>
          <button
            className={view === "change" ? "selected" : ""}
            onClick={() => setView("change")}
          >
            Growth
          </button>
        </div>
      </div>
      <div className="balance-subhead">
        <div className="chart-total">
          {money(view === "balance" ? current : gain)}
          <span className={`subtle-positive ${gain < 0 ? "text-red" : ""}`}>
            {gain >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {gain >= 0 ? "+" : ""}
            {money(gain, 0)} this period
          </span>
        </div>
        <div className="chart-legend">
          <span>
            <i className="legend-dot green" />
            This period
          </span>
          <button
            aria-label="Toggle previous period comparison"
            aria-pressed={compare && hasComparison}
            disabled={!hasComparison}
            className={!compare || !hasComparison ? "muted-series" : ""}
            onClick={() => setCompare(!compare)}
            title={
              hasComparison
                ? "Toggle previous period comparison"
                : "No complete previous period in the sample data"
            }
          >
            <i className="legend-dot grey" />
            Previous period
          </button>
        </div>
      </div>
      <div className="balance-chart chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 7, left: -9, bottom: 0 }}
          >
            <defs>
              <linearGradient
                id={`balance-gradient-${id}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#55a279" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#55a279" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="var(--chart-grid)"
              vertical={false}
              strokeDasharray="3 4"
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 10, fill: "var(--text-faint)" }}
              axisLine={false}
              tickLine={false}
              minTickGap={40}
              tickMargin={12}
            />
            <YAxis
              tickFormatter={shortMoney}
              tick={{ fontSize: 10, fill: "var(--text-faint)" }}
              axisLine={false}
              tickLine={false}
              width={55}
              tickCount={5}
              domain={["auto", "auto"]}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{
                stroke: "var(--text-faint)",
                strokeDasharray: "4 4",
                strokeWidth: 1,
              }}
            />
            {compare && hasComparison && (
              <Area
                type="monotone"
                dataKey="previous"
                name="Previous period"
                stroke="var(--comparison-line)"
                strokeWidth={1.7}
                strokeDasharray="5 5"
                fill="transparent"
                animationDuration={700}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--surface)" }}
              />
            )}
            <Area
              type="monotone"
              dataKey="balance"
              name="This period"
              stroke="var(--chart-accent)"
              strokeWidth={2.5}
              dot={data.length === 1 ? { r: 4 } : false}
              fill={`url(#balance-gradient-${id})`}
              animationDuration={950}
              activeDot={{ r: 5, stroke: "var(--surface)", strokeWidth: 3 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function SpendingChart({
  transactions,
  range,
  account,
  onCategory,
}: ChartProps & { onCategory: (category: string) => void }) {
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const selected = useMemo(
    () =>
      transactions.filter(
        (t) =>
          t.date >= range.start &&
          t.date <= range.end &&
          t.kind === "expense" &&
          (account === "all" || account === t.account),
      ),
    [transactions, range, account],
  );
  const data = useMemo(
    () =>
      CATEGORIES.map((c) => ({
        ...c,
        value: -selected
          .filter((t) => t.category === c.name)
          .reduce((sum, t) => sum + t.amount, 0),
      })),
    [selected],
  );
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const hovered = data.find((c) => c.name === activeCategory);

  return (
    <section
      className="panel spending-panel"
      aria-label="Spending by category chart"
    >
      <div className="panel-heading">
        <div>
          <h2>Spending breakdown</h2>
          <p>A closer look at where it goes.</p>
        </div>
        <span
          className="heading-info"
          title="Hover to explore. Click a category to see its transactions."
        >
          <CircleHelp size={15} />
        </span>
      </div>
      <div className="donut-chart">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={total ? data : EMPTY_SPENDING}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={61}
              outerRadius={82}
              paddingAngle={total ? 3 : 0}
              cornerRadius={3}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              animationDuration={850}
              onMouseEnter={(_, index) =>
                setActiveCategory(total ? data[index]?.name || null : null)
              }
              onMouseLeave={() => setActiveCategory(null)}
              onClick={(_, index) => total && onCategory(data[index].name)}
            >
              {(total ? data : EMPTY_SPENDING).map((entry) => (
                <Cell
                  key={entry.name}
                  fill={entry.color}
                  opacity={
                    activeCategory && activeCategory !== entry.name ? 0.45 : 1
                  }
                  style={{
                    cursor: total ? "pointer" : "default",
                    transition: "opacity 180ms",
                  }}
                />
              ))}
            </Pie>
            {total > 0 && <Tooltip content={<ChartTooltip />} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <span>{hovered ? hovered.name : "Total spent"}</span>
          <strong>{money(hovered ? hovered.value : total)}</strong>
          <small>
            {hovered && total
              ? `${((hovered.value / total) * 100).toFixed(1)}% of spending`
              : `${selected.length} transactions`}
          </small>
        </div>
      </div>
      <div className="category-legend">
        {data.map((category) => (
          <button
            key={category.name}
            onClick={() => onCategory(category.name)}
            onMouseEnter={() => setActiveCategory(category.name)}
            onMouseLeave={() => setActiveCategory(null)}
            title={`${category.name}: ${money(category.value)}. View transactions.`}
          >
            <i style={{ background: category.color }} />
            <span>{category.name}</span>
            <strong>
              {total ? Math.round((category.value / total) * 100) : 0}%
            </strong>
          </button>
        ))}
      </div>
    </section>
  );
}

export function CashFlowChart({ transactions, range, account }: ChartProps) {
  const longRange =
    (parseDate(range.end).getTime() - parseDate(range.start).getTime()) /
      86400000 >
    62;
  const [monthly, setMonthly] = useState(longRange);
  useEffect(() => {
    setMonthly(longRange);
  }, [longRange]);
  const [showIncome, setShowIncome] = useState(true);
  const [showExpenses, setShowExpenses] = useState(true);
  const data = useMemo(
    () => getCashFlow(transactions, range, account, monthly),
    [transactions, range, account, monthly],
  );
  const income = data.reduce((sum, d) => sum + d.income, 0);
  const expenses = data.reduce((sum, d) => sum + d.expenses, 0);
  const net = income - expenses;
  return (
    <section
      className="panel cashflow-panel"
      aria-label="Income and expenses chart"
    >
      <div className="panel-heading">
        <div>
          <h2>Cash flow</h2>
          <p>In and out. All in perspective.</p>
        </div>
        <button
          className="plain-select"
          onClick={() => setMonthly(!monthly)}
          aria-label="Change cash flow grouping"
        >
          {monthly ? "Monthly" : "Weekly"}
          <ChevronDown size={13} />
        </button>
      </div>
      <div className="chart-legend cashflow-legend">
        <button
          onClick={() => setShowIncome(!showIncome)}
          className={showIncome ? "" : "muted-series"}
        >
          <i className="legend-dot green" />
          Income
        </button>
        <button
          onClick={() => setShowExpenses(!showExpenses)}
          className={showExpenses ? "" : "muted-series"}
        >
          <i className="legend-dot pale-green" />
          Expenses
        </button>
      </div>
      <div className="cashflow-chart chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            barGap={5}
            margin={{ top: 8, right: 1, left: -17, bottom: 0 }}
          >
            <CartesianGrid
              stroke="var(--chart-grid)"
              vertical={false}
              strokeDasharray="3 4"
            />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 9, fill: "var(--text-faint)" }}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              minTickGap={5}
            />
            <YAxis
              tickFormatter={shortMoney}
              tick={{ fontSize: 9, fill: "var(--text-faint)" }}
              axisLine={false}
              tickLine={false}
              width={48}
              tickCount={4}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ fill: "var(--hover)" }}
            />
            {showIncome && (
              <Bar
                name="Income"
                dataKey="income"
                fill="var(--chart-accent)"
                radius={[4, 4, 0, 0]}
                maxBarSize={19}
                animationDuration={850}
              />
            )}
            {showExpenses && (
              <Bar
                name="Expenses"
                dataKey="expenses"
                fill="#cfdfb7"
                radius={[4, 4, 0, 0]}
                maxBarSize={19}
                animationDuration={850}
              />
            )}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="cashflow-footer">
        <span>
          {net >= 0 ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
          Net cash flow
        </span>
        <strong className={net >= 0 ? "text-green" : "text-red"}>
          {net >= 0 ? "+" : ""}
          {money(net)}
        </strong>
      </div>
    </section>
  );
}

export function SmallLine({
  values,
  color,
}: {
  values: number[];
  color: string;
}) {
  return (
    <div className="account-line">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={values.map((value) => ({ value }))}>
          <YAxis hide domain={["auto", "auto"]} />
          <Line
            dataKey="value"
            type="monotone"
            stroke={color}
            strokeWidth={2}
            dot={false}
            animationDuration={800}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
