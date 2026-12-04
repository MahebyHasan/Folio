import { useEffect, useId, useMemo, useState } from 'react';
import { useReducedMotion } from 'motion/react';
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
} from 'recharts';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  CircleHelp,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  accountBalance,
  addDays,
  daysInRange,
  getBalanceSeries,
  getCashFlow,
  previousRange,
  spendingByCategory,
  spendingTrendByCategory,
  type Account,
  type Category,
  type DateRange,
  type Transaction,
} from '../data';
import { useMoney } from '../hooks/useMoney';

type ChartProps = {
  transactions: Transaction[];
  accounts: Account[];
  range: DateRange;
  account: string;
};
type TooltipEntry = {
  name?: string;
  value?: number;
  color?: string;
  payload?: { fullLabel?: string; name?: string };
};

const EMPTY_SPENDING = [{ id: 'empty', name: 'No spending', value: 1, color: 'var(--border)' }];

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: readonly TooltipEntry[];
  label?: string | number;
}) {
  const { format } = useMoney();
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <div className="tooltip-label">
        {payload[0]?.payload?.fullLabel || label || payload[0]?.name}
      </div>
      {payload
        .filter(p => p.value !== undefined)
        .map((entry, i) => (
          <div className="tooltip-row" key={i}>
            <span>
              <i style={{ background: entry.color }} />
              {entry.name}
            </span>
            <strong>{format(Number(entry.value))}</strong>
          </div>
        ))}
    </div>
  );
}

export function Sparkline({
  values,
  color = '#2d8760',
  id,
}: {
  values: number[];
  color?: string;
  id: string;
}) {
  const reduceMotion = useReducedMotion();
  const data = useMemo(
    () => (values.length > 1 ? values : [0, ...values]).map(value => ({ value })),
    [values]
  );
  return (
    <div className="sparkline" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 1 }}>
          <defs>
            <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.16} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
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

export function BalanceChart({
  transactions,
  accounts,
  range,
  account,
  hasComparison,
}: ChartProps & { hasComparison: boolean }) {
  const { format, compact } = useMoney();
  const [compare, setCompare] = useState(true);
  const [view, setView] = useState<'balance' | 'change'>('balance');
  const id = useId().replace(/:/g, '');
  const series = useMemo(
    () => getBalanceSeries(transactions, accounts, range, account),
    [transactions, accounts, range, account]
  );
  const opening = accountBalance(transactions, accounts, addDays(range.start, -1), account);
  const previousOpening = accountBalance(
    transactions,
    accounts,
    addDays(previousRange(range).start, -1),
    account
  );
  const data = useMemo(
    () =>
      series.map(point => ({
        ...point,
        balance: view === 'balance' ? point.balance : point.balance - opening,
        previous: view === 'balance' ? point.previous : point.previous - previousOpening,
      })),
    [series, view, opening, previousOpening]
  );
  const current = series[series.length - 1]?.balance ?? 0;
  const gain = current - opening;

  return (
    <section className="panel balance-panel" aria-label="Balance overview chart">
      <div className="panel-heading">
        <div>
          <h2>
            Balance overview{' '}
            <span
              className="heading-info"
              title="Your combined account balance. Credit card debt is subtracted."
            >
              <CircleHelp size={14} />
            </span>
          </h2>
          <p>How your balance moved through this period.</p>
        </div>
        <div className="segmented-control">
          <button
            className={view === 'balance' ? 'selected' : ''}
            aria-pressed={view === 'balance'}
            onClick={() => setView('balance')}
          >
            Balance
          </button>
          <button
            className={view === 'change' ? 'selected' : ''}
            aria-pressed={view === 'change'}
            onClick={() => setView('change')}
          >
            Growth
          </button>
        </div>
      </div>
      <div className="balance-subhead">
        <div className="chart-total">
          {format(view === 'balance' ? current : gain)}
          <span className={`subtle-positive ${gain < 0 ? 'text-red' : ''}`}>
            {gain >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
            {gain >= 0 ? '+' : ''}
            {format(gain, 0)} this period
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
            className={!compare || !hasComparison ? 'muted-series' : ''}
            onClick={() => setCompare(!compare)}
            title={
              hasComparison
                ? 'Toggle previous period comparison'
                : 'There are no transactions before this period yet'
            }
          >
            <i className="legend-dot grey" />
            Previous period
          </button>
        </div>
      </div>
      <div className="balance-chart chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 10, right: 7, left: -9, bottom: 0 }}>
            <defs>
              <linearGradient id={`balance-gradient-${id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#55a279" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#55a279" stopOpacity={0.015} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} strokeDasharray="3 4" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
              axisLine={false}
              tickLine={false}
              minTickGap={40}
              tickMargin={12}
            />
            <YAxis
              tickFormatter={compact}
              tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
              axisLine={false}
              tickLine={false}
              width={60}
              tickCount={5}
              domain={['auto', 'auto']}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ stroke: 'var(--text-faint)', strokeDasharray: '4 4', strokeWidth: 1 }}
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
                activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }}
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
              activeDot={{ r: 5, stroke: 'var(--surface)', strokeWidth: 3 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function SpendingChart({
  transactions,
  categories,
  range,
  account,
  onCategory,
}: Omit<ChartProps, 'accounts'> & {
  categories: Category[];
  onCategory: (categoryId: string) => void;
}) {
  const { format } = useMoney();
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const data = useMemo(
    () => spendingByCategory(transactions, categories, range, account),
    [transactions, categories, range, account]
  );
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const hovered = data.find(c => c.id === activeCategory);
  const count = data.length;

  return (
    <section className="panel spending-panel" aria-label="Spending by category chart">
      <div className="panel-heading">
        <div>
          <h2>Spending breakdown</h2>
          <p>Where your money went in this period.</p>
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
              paddingAngle={count > 1 ? 3 : 0}
              cornerRadius={3}
              stroke="none"
              startAngle={90}
              endAngle={-270}
              animationDuration={850}
              onMouseEnter={(_, index) => setActiveCategory(total ? data[index]?.id || null : null)}
              onMouseLeave={() => setActiveCategory(null)}
              onClick={(_, index) => total && onCategory(data[index].id)}
            >
              {(total ? data : EMPTY_SPENDING).map(entry => (
                <Cell
                  key={entry.id}
                  fill={entry.color}
                  opacity={activeCategory && activeCategory !== entry.id ? 0.45 : 1}
                  style={{ cursor: total ? 'pointer' : 'default', transition: 'opacity 180ms' }}
                />
              ))}
            </Pie>
            {total > 0 && <Tooltip content={<ChartTooltip />} />}
          </PieChart>
        </ResponsiveContainer>
        <div className="donut-center">
          <span>{hovered ? hovered.name : 'Total spent'}</span>
          <strong>{format(hovered ? hovered.value : total)}</strong>
          <small>
            {hovered && total
              ? `${((hovered.value / total) * 100).toFixed(1)}% of spending`
              : `${count} ${count === 1 ? 'category' : 'categories'}`}
          </small>
        </div>
      </div>
      <div className="category-legend">
        {data.map(category => (
          <button
            key={category.id}
            onClick={() => onCategory(category.id)}
            onMouseEnter={() => setActiveCategory(category.id)}
            onMouseLeave={() => setActiveCategory(null)}
            title={`${category.name}: ${format(category.value)}. View transactions.`}
          >
            <i style={{ background: category.color }} />
            <span>{category.name}</span>
            <strong>{total ? Math.round((category.value / total) * 100) : 0}%</strong>
          </button>
        ))}
        {!count && <p className="legend-empty">No spending recorded in this period.</p>}
      </div>
    </section>
  );
}

export function SpendingTrendChart({
  transactions,
  categories,
  range,
  account,
}: Omit<ChartProps, 'accounts'> & { categories: Category[] }) {
  const { compact, format } = useMoney();
  const trend = useMemo(
    () => spendingTrendByCategory(transactions, categories, range, account),
    [transactions, categories, range, account]
  );
  // Which series the user has switched off; empty means everything is shown.
  const [hidden, setHidden] = useState<string[]>([]);
  const visible = trend.series.filter(series => !hidden.includes(series.id));
  const toggle = (id: string) =>
    setHidden(current => (current.includes(id) ? current.filter(x => x !== id) : [...current, id]));

  // One row per bucket, with a key for each series so Recharts can read them.
  const data = trend.buckets.map((bucket, index) => {
    const row: Record<string, string | number> = {
      label: bucket.label,
      fullLabel: bucket.fullLabel,
    };
    for (const series of trend.series) row[series.id] = series.values[index] ?? 0;
    return row;
  });
  const singlePoint = data.length < 2;

  return (
    <section className="panel spending-trend-panel" aria-label="Spending by category chart">
      <div className="panel-heading">
        <div>
          <h2>Spending by category</h2>
          <p>How each category&apos;s spending moved through this period.</p>
        </div>
        <span
          className="heading-info"
          title="One line per category. Use the legend to hide a line."
        >
          <CircleHelp size={15} />
        </span>
      </div>

      {trend.series.length ? (
        <>
          <div className="spending-trend-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 10, right: 7, left: -9, bottom: 0 }}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} strokeDasharray="3 4" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={28}
                  tickMargin={10}
                />
                <YAxis
                  tickFormatter={compact}
                  tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
                  axisLine={false}
                  tickLine={false}
                  width={60}
                  tickCount={4}
                />
                <Tooltip
                  content={<ChartTooltip />}
                  cursor={{ stroke: 'var(--text-faint)', strokeDasharray: '4 4', strokeWidth: 1 }}
                />
                {visible.map(series => (
                  <Line
                    key={series.id}
                    type="monotone"
                    dataKey={series.id}
                    name={series.name}
                    stroke={series.color}
                    strokeWidth={1.8}
                    dot={singlePoint ? { r: 3.5 } : false}
                    activeDot={{ r: 4, strokeWidth: 2, stroke: 'var(--surface)' }}
                    isAnimationActive={false}
                    connectNulls={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="spending-trend-legend">
            {trend.series.map(series => {
              const on = !hidden.includes(series.id);
              return (
                <button
                  key={series.id}
                  aria-pressed={on}
                  onClick={() => toggle(series.id)}
                  title={`${series.name}: ${format(series.total)}. Click to ${
                    on ? 'hide' : 'show'
                  } this line.`}
                >
                  <i style={{ background: series.color }} />
                  <span>{series.name}</span>
                </button>
              );
            })}
          </div>
          {data.length === 1 && (
            <p className="spending-trend-hint">
              This period is a single day, so each category shows one point. Widen the date range to
              see a trend.
            </p>
          )}
        </>
      ) : (
        <div className="table-empty">
          <CircleHelp size={25} />
          <strong>No spending recorded in this period</strong>
          <p>Add an expense, or choose a wider date range to see the trend.</p>
        </div>
      )}
    </section>
  );
}

export function CashFlowChart({ transactions, range, account }: Omit<ChartProps, 'accounts'>) {
  const { format, compact } = useMoney();
  const longRange = daysInRange(range) > 63;
  const [monthly, setMonthly] = useState(longRange);
  useEffect(() => {
    setMonthly(longRange);
  }, [longRange]);
  const [showIncome, setShowIncome] = useState(true);
  const [showExpenses, setShowExpenses] = useState(true);
  const data = useMemo(
    () => getCashFlow(transactions, range, account, monthly),
    [transactions, range, account, monthly]
  );
  const income = data.reduce((sum, d) => sum + d.income, 0);
  const expenses = data.reduce((sum, d) => sum + d.expenses, 0);
  const net = income - expenses;
  return (
    <section className="panel cashflow-panel" aria-label="Income and expenses chart">
      <div className="panel-heading">
        <div>
          <h2>Cash flow</h2>
          <p>Money in and money out.</p>
        </div>
        <button
          className="plain-select"
          onClick={() => setMonthly(!monthly)}
          aria-label="Change cash flow grouping"
        >
          {monthly ? 'Monthly' : 'Weekly'}
          <ChevronDown size={13} />
        </button>
      </div>
      <div className="chart-legend cashflow-legend">
        <button
          onClick={() => setShowIncome(!showIncome)}
          aria-pressed={showIncome}
          className={showIncome ? '' : 'muted-series'}
        >
          <i className="legend-dot green" />
          Income
        </button>
        <button
          onClick={() => setShowExpenses(!showExpenses)}
          aria-pressed={showExpenses}
          className={showExpenses ? '' : 'muted-series'}
        >
          <i className="legend-dot pale-green" />
          Expenses
        </button>
      </div>
      <div className="cashflow-chart chart-container">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={5} margin={{ top: 8, right: 1, left: -12, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} strokeDasharray="3 4" />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
              axisLine={false}
              tickLine={false}
              tickMargin={10}
              minTickGap={5}
            />
            <YAxis
              tickFormatter={compact}
              tick={{ fontSize: 11, fill: 'var(--text-faint)' }}
              axisLine={false}
              tickLine={false}
              width={56}
              tickCount={4}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--hover)' }} />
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
        <strong className={net >= 0 ? 'text-green' : 'text-red'}>
          {net >= 0 ? '+' : ''}
          {format(net)}
        </strong>
      </div>
    </section>
  );
}

export function SmallLine({ values, color }: { values: number[]; color: string }) {
  return (
    <div className="account-line" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={values.map(value => ({ value }))}>
          <YAxis hide domain={['auto', 'auto']} />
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
