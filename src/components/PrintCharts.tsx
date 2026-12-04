import { useId } from 'react';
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
  XAxis,
  YAxis,
} from 'recharts';
import {
  daysInRange,
  getBalanceSeries,
  getCashFlow,
  spendingByCategory,
  spendingTrendByCategory,
  type Account,
  type Category,
  type DateRange,
  type Transaction,
} from '../data';
import { useMoney } from '../hooks/useMoney';

/*
 * Charts for the printable report.
 *
 * These deliberately avoid <ResponsiveContainer>: it measures its parent at render time, and during
 * a print that measurement is unreliable (often 0), which produces blank or clipped charts. Fixed
 * width/height render deterministically, and animation is off so the chart is complete in the very
 * first paint rather than mid-transition when print captures it.
 */

const WIDTH = 640;
const HEIGHT = 190;

const INK = {
  income: '#2d8760',
  expense: '#b8cbb2',
  grid: '#dddddd',
  axis: '#666666',
  line: '#32835e',
};

function NoData({ label }: { label: string }) {
  return <p className="print-chart-empty">{label}</p>;
}

export function PrintBalanceChart({
  transactions,
  accounts,
  range,
  account,
}: {
  transactions: Transaction[];
  accounts: Account[];
  range: DateRange;
  account: string;
}) {
  const { format, compact } = useMoney();
  const id = useId().replace(/:/g, '');
  const series = getBalanceSeries(transactions, accounts, range, account);
  if (!series.length) return <NoData label="No balance movement in this period." />;
  const data = series.map(point => ({ label: point.label, balance: point.balance }));
  const last = data[data.length - 1]?.balance ?? 0;

  return (
    <figure className="print-chart">
      <figcaption>
        <strong>Balance over time</strong>
        <span>Ended at {format(last)}</span>
      </figcaption>
      <AreaChart
        width={WIDTH}
        height={HEIGHT}
        data={data}
        margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id={`print-balance-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={INK.line} stopOpacity={0.28} />
            <stop offset="100%" stopColor={INK.line} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke={INK.grid} vertical={false} strokeDasharray="3 4" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 10, fill: INK.axis }}
          axisLine={false}
          tickLine={false}
          minTickGap={32}
        />
        <YAxis
          tickFormatter={compact}
          tick={{ fontSize: 10, fill: INK.axis }}
          axisLine={false}
          tickLine={false}
          width={62}
          tickCount={4}
          // Pad the domain so a nearly-flat line still produces distinct tick labels.
          domain={[
            (min: number) => min - Math.max(1, Math.abs(min) * 0.02),
            (max: number) => max + Math.max(1, Math.abs(max) * 0.02),
          ]}
        />
        <Area
          type="monotone"
          dataKey="balance"
          stroke={INK.line}
          strokeWidth={2}
          fill={`url(#print-balance-${id})`}
          isAnimationActive={false}
        />
      </AreaChart>
    </figure>
  );
}

export function PrintCashFlowChart({
  transactions,
  range,
  account,
}: {
  transactions: Transaction[];
  range: DateRange;
  account: string;
}) {
  const { compact } = useMoney();
  const monthly = daysInRange(range) > 63;
  const data = getCashFlow(transactions, range, account, monthly);
  const hasValues = data.some(point => point.income || point.expenses);
  if (!hasValues) return <NoData label="No income or spending in this period." />;

  return (
    <figure className="print-chart">
      <figcaption>
        <strong>Cash flow</strong>
        <span>{monthly ? 'Monthly' : 'Weekly'} · money in and out</span>
      </figcaption>
      <BarChart
        width={WIDTH}
        height={HEIGHT}
        data={data}
        barGap={4}
        margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
      >
        <CartesianGrid stroke={INK.grid} vertical={false} strokeDasharray="3 4" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 10, fill: INK.axis }}
          axisLine={false}
          tickLine={false}
          minTickGap={4}
        />
        <YAxis
          tickFormatter={compact}
          tick={{ fontSize: 10, fill: INK.axis }}
          axisLine={false}
          tickLine={false}
          width={58}
          tickCount={4}
        />
        <Bar
          dataKey="income"
          name="Income"
          fill={INK.income}
          radius={[3, 3, 0, 0]}
          isAnimationActive={false}
        />
        <Bar
          dataKey="expenses"
          name="Expenses"
          fill={INK.expense}
          radius={[3, 3, 0, 0]}
          isAnimationActive={false}
        />
      </BarChart>
    </figure>
  );
}

export function PrintSpendingTrendChart({
  transactions,
  categories,
  range,
  account,
}: {
  transactions: Transaction[];
  categories: Category[];
  range: DateRange;
  account: string;
}) {
  const { format, compact } = useMoney();
  const trend = spendingTrendByCategory(transactions, categories, range, account);
  if (!trend.series.length) return <NoData label="No spending recorded in this period." />;
  const data = trend.buckets.map((bucket, index) => {
    const row: Record<string, string | number> = { label: bucket.label };
    for (const series of trend.series) row[series.id] = series.values[index] ?? 0;
    return row;
  });

  return (
    <figure className="print-chart print-chart-trend">
      <figcaption>
        <strong>Spending by category</strong>
        <span>One line per category</span>
      </figcaption>
      <LineChart
        width={WIDTH}
        height={HEIGHT}
        data={data}
        margin={{ top: 6, right: 8, left: 0, bottom: 0 }}
      >
        <CartesianGrid stroke={INK.grid} vertical={false} strokeDasharray="3 4" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 10, fill: INK.axis }}
          axisLine={false}
          tickLine={false}
          minTickGap={28}
        />
        <YAxis
          tickFormatter={compact}
          tick={{ fontSize: 10, fill: INK.axis }}
          axisLine={false}
          tickLine={false}
          width={62}
          tickCount={4}
        />
        {trend.series.map(series => (
          <Line
            key={series.id}
            type="monotone"
            dataKey={series.id}
            stroke={series.color}
            strokeWidth={1.8}
            dot={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
      <ul className="print-legend print-legend-inline">
        {trend.series.map(series => (
          <li key={series.id}>
            <i style={{ background: series.color }} />
            <span>{series.name}</span>
            <strong>{format(series.total)}</strong>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function PrintSpendingChart({
  transactions,
  categories,
  range,
  account,
}: {
  transactions: Transaction[];
  categories: Category[];
  range: DateRange;
  account: string;
}) {
  const { format } = useMoney();
  const data = spendingByCategory(transactions, categories, range, account);
  if (!data.length) return <NoData label="No spending in this period." />;
  const total = data.reduce((sum, entry) => sum + entry.value, 0);
  // Cap the legend at a readable length; the table below carries the complete breakdown.
  const shown = data.slice(0, 6);

  return (
    <figure className="print-chart print-chart-donut">
      <figcaption>
        <strong>Where the money went</strong>
        <span>
          {format(total)} across {data.length} categor{data.length === 1 ? 'y' : 'ies'}
        </span>
      </figcaption>
      <div className="print-donut-row">
        <PieChart width={200} height={200}>
          <Pie
            data={shown}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={86}
            paddingAngle={data.length > 1 ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {shown.map(entry => (
              <Cell key={entry.id} fill={entry.color} />
            ))}
          </Pie>
        </PieChart>
        <ul className="print-legend">
          {shown.map(entry => (
            <li key={entry.id}>
              <i style={{ background: entry.color }} />
              <span>{entry.name}</span>
              <strong>{Math.round((entry.value / total) * 100)}%</strong>
            </li>
          ))}
          {data.length > shown.length && (
            <li className="print-legend-more">+{data.length - shown.length} more in the table</li>
          )}
        </ul>
      </div>
    </figure>
  );
}
