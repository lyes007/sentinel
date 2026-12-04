"use client";

/*
 * Chart components. Form and color follow the dataviz rules:
 *  - two series (normal / anomalous) use validated slots #63AD58 / #9887EF on the panel surface;
 *  - single-series charts use one color (slot 1) for every mark, no value ramp on nominal categories;
 *  - one y-axis per chart: volume and anomaly rate are two charts, never a dual axis;
 *  - bars <= 24px, 4px rounded data end, 2px surface gap; lines 2px; hairline solid grid;
 *  - text in text colors, legend for >= 2 series, hover tooltip, and a table view for every chart.
 */
import { useId, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatBucket, formatBucketFull, formatInt, formatPercent } from "@/lib/format";
import type { Analytics, KeyCount, Risk } from "@/lib/types";
import { ViewToggle } from "./ui";

const C = {
  surface: "#0f140f",
  grid: "#1e2a1e",
  axis: "#3b4b33",
  tick: "#8daa8d",
  normal: "#63ad58",
  anomalous: "#9887ef",
  cursor: "rgba(200, 230, 201, 0.06)",
};

const AXIS_TICK = { fill: C.tick, fontSize: 11, fontFamily: "var(--font-mono)" };

function TooltipBox({ title, rows }: { title: string; rows: { key: string; color?: string; value: string }[] }) {
  return (
    <div className="rounded-md border border-line bg-bg/95 px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 text-muted">{title}</div>
      {rows.map((r) => (
        <div key={r.key} className="flex items-center gap-2">
          {r.color && <span aria-hidden="true" className="inline-block h-0.5 w-3" style={{ background: r.color }} />}
          <span className="num font-semibold text-ink-strong">{r.value}</span>
          <span className="text-muted">{r.key}</span>
        </div>
      ))}
    </div>
  );
}

function Legend({ items }: { items: { label: string; color: string; shape: "rect" | "line" }[] }) {
  return (
    <ul className="flex flex-wrap gap-4 text-xs text-ink" aria-label="Legend">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={i.shape === "rect" ? "inline-block h-2.5 w-2.5 rounded-sm" : "inline-block h-0.5 w-3.5"}
            style={{ background: i.color }}
          />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

function ChartFrame({
  legend,
  table,
  chart,
  busy,
}: {
  legend?: React.ReactNode;
  table: React.ReactNode;
  chart: React.ReactNode;
  busy?: boolean;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <div className={busy ? "refetching" : ""}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>{legend}</div>
        <ViewToggle table={showTable} onChange={setShowTable} />
      </div>
      {showTable ? <div className="max-h-72 overflow-auto">{table}</div> : chart}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Traffic volume: stacked columns, normal + anomalous per bucket.
// ---------------------------------------------------------------------------
export function TrafficChart({
  timeline,
  longRange,
  bucketLabel,
  busy,
  height = 240,
}: {
  timeline: Analytics["timeline"];
  longRange: boolean;
  bucketLabel: string;
  busy?: boolean;
  height?: number;
}) {
  const data = timeline.map((t) => ({
    bucket: t.bucket,
    normal: Math.max(0, t.total - t.anomalous),
    anomalous: t.anomalous,
    total: t.total,
  }));
  const titleId = useId();

  return (
    <ChartFrame
      busy={busy}
      legend={
        <Legend
          items={[
            { label: "Normal", color: C.normal, shape: "rect" },
            { label: "Anomalous", color: C.anomalous, shape: "rect" },
          ]}
        />
      }
      table={
        <table className="data-table">
          <caption className="sr-only">Requests per {bucketLabel} bucket</caption>
          <thead>
            <tr>
              <th>Bucket start</th>
              <th className="right">Normal</th>
              <th className="right">Anomalous</th>
              <th className="right">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.bucket}>
                <td>{formatBucketFull(d.bucket)}</td>
                <td className="right">{formatInt(d.normal)}</td>
                <td className="right">{formatInt(d.anomalous)}</td>
                <td className="right">{formatInt(d.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      chart={
        <div role="img" aria-labelledby={titleId}>
          <span id={titleId} className="sr-only">
            Stacked columns of normal and anomalous requests per {bucketLabel} bucket. Use the Table view for values.
          </span>
          <BarChart
            responsive
            style={{ width: "100%", height }}
            data={data}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
            barCategoryGap={2}
          >
            <CartesianGrid vertical={false} stroke={C.grid} strokeWidth={1} />
            <XAxis
              dataKey="bucket"
              tickFormatter={(v: string) => formatBucket(v, longRange)}
              tick={AXIS_TICK}
              axisLine={{ stroke: C.axis }}
              tickLine={false}
              minTickGap={28}
            />
            <YAxis
              allowDecimals={false}
              tick={AXIS_TICK}
              axisLine={false}
              tickLine={false}
              width={44}
              tickFormatter={(v: number) => (v >= 10_000 ? `${Math.round(v / 1000)}K` : formatInt(v))}
            />
            <Tooltip
              cursor={{ fill: C.cursor }}
              content={(p: TooltipContentProps) => {
                if (!p.active || !p.payload?.length) return null;
                const d = p.payload[0].payload as (typeof data)[number];
                return (
                  <TooltipBox
                    title={`${formatBucketFull(d.bucket)} · ${bucketLabel}`}
                    rows={[
                      { key: "anomalous", color: C.anomalous, value: formatInt(d.anomalous) },
                      { key: "normal", color: C.normal, value: formatInt(d.normal) },
                      { key: "total", value: formatInt(d.total) },
                    ]}
                  />
                );
              }}
            />
            <Bar dataKey="normal" stackId="t" fill={C.normal} maxBarSize={24} stroke={C.surface} strokeWidth={1} isAnimationActive={false} />
            <Bar
              dataKey="anomalous"
              stackId="t"
              fill={C.anomalous}
              maxBarSize={24}
              radius={[4, 4, 0, 0]}
              stroke={C.surface}
              strokeWidth={1}
              isAnimationActive={false}
            />
          </BarChart>
        </div>
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Anomaly rate over time: one series, 2px line + 10% wash, own y-axis (%).
// ---------------------------------------------------------------------------
export function AnomalyRateChart({
  timeline,
  longRange,
  bucketLabel,
  busy,
}: {
  timeline: Analytics["timeline"];
  longRange: boolean;
  bucketLabel: string;
  busy?: boolean;
}) {
  // A bucket with no traffic has no rate: leave a gap instead of drawing 0%.
  const data = timeline.map((t) => ({ ...t, rate: t.total > 0 ? t.anomaly_rate : null }));
  const gradientId = useId().replace(/:/g, "");
  const titleId = useId();

  return (
    <ChartFrame
      busy={busy}
      table={
        <table className="data-table">
          <caption className="sr-only">Anomaly rate per {bucketLabel} bucket</caption>
          <thead>
            <tr>
              <th>Bucket start</th>
              <th className="right">Requests</th>
              <th className="right">Anomalous</th>
              <th className="right">Anomaly rate</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.bucket}>
                <td>{formatBucketFull(d.bucket)}</td>
                <td className="right">{formatInt(d.total)}</td>
                <td className="right">{formatInt(d.anomalous)}</td>
                <td className="right">{d.rate == null ? "no traffic" : formatPercent(d.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      chart={
        <div role="img" aria-labelledby={titleId}>
          <span id={titleId} className="sr-only">
            Line chart of the share of requests classified anomalous per {bucketLabel} bucket. Use the Table view for values.
          </span>
          <AreaChart responsive style={{ width: "100%", height: 220 }} data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={C.anomalous} stopOpacity={0.12} />
                <stop offset="100%" stopColor={C.anomalous} stopOpacity={0.04} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke={C.grid} strokeWidth={1} />
            <XAxis
              dataKey="bucket"
              tickFormatter={(v: string) => formatBucket(v, longRange)}
              tick={AXIS_TICK}
              axisLine={{ stroke: C.axis }}
              tickLine={false}
              minTickGap={28}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v: number) => `${v}%`}
              tick={AXIS_TICK}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip
              cursor={{ stroke: C.tick, strokeWidth: 1 }}
              content={(p: TooltipContentProps) => {
                if (!p.active || !p.payload?.length) return null;
                const d = p.payload[0].payload as (typeof data)[number];
                return (
                  <TooltipBox
                    title={`${formatBucketFull(d.bucket)} · ${bucketLabel}`}
                    rows={[
                      {
                        key: "anomaly rate",
                        color: C.anomalous,
                        value: d.rate == null ? "no traffic" : formatPercent(d.rate),
                      },
                      { key: `of ${formatInt(d.total)} requests`, value: formatInt(d.anomalous) },
                    ]}
                  />
                );
              }}
            />
            <Area
              type="monotone"
              dataKey="rate"
              stroke={C.anomalous}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill={`url(#${gradientId})`}
              connectNulls={false}
              dot={(props: { cx?: number; cy?: number; index?: number }) => {
                const i = props.index ?? -1;
                const isolated =
                  data[i]?.rate != null && data[i - 1]?.rate == null && data[i + 1]?.rate == null;
                if (!isolated || props.cx == null || props.cy == null) return <g key={`d${i}`} />;
                return (
                  <circle key={`d${i}`} cx={props.cx} cy={props.cy} r={4} fill={C.anomalous} stroke={C.surface} strokeWidth={2} />
                );
              }}
              activeDot={{ r: 4, fill: C.anomalous, stroke: C.surface, strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </AreaChart>
        </div>
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Ranked horizontal bars for one nominal dimension (methods, status codes, tags).
// One series -> one color; value printed at the bar tip.
// ---------------------------------------------------------------------------
export function RankedBars({
  data,
  keyHeader,
  labelFor = (k) => k,
  busy,
  emptyText = "No data in this period.",
}: {
  data: KeyCount[];
  keyHeader: string;
  labelFor?: (key: string) => string;
  busy?: boolean;
  emptyText?: string;
}) {
  const total = data.reduce((s, d) => s + d.count, 0);
  const max = Math.max(1, ...data.map((d) => d.count));
  if (!data.length) return <p className="py-6 text-center text-sm text-muted">{emptyText}</p>;

  return (
    <ChartFrame
      busy={busy}
      table={
        <table className="data-table">
          <thead>
            <tr>
              <th>{keyHeader}</th>
              <th className="right">Requests</th>
              <th className="right">Share</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}>
                <td className="font-mono">{labelFor(d.key)}</td>
                <td className="right">{formatInt(d.count)}</td>
                <td className="right">{formatPercent((d.count / Math.max(1, total)) * 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      chart={
        // Plain HTML bars: exact label placement, focusable rows, native title tooltips.
        <ul className="space-y-2" aria-label={`${keyHeader} by request count`}>
          {data.map((d) => {
            const pct = (d.count / max) * 100;
            const share = formatPercent((d.count / Math.max(1, total)) * 100);
            return (
              <li
                key={d.key}
                tabIndex={0}
                title={`${labelFor(d.key)}: ${formatInt(d.count)} requests (${share})`}
                aria-label={`${labelFor(d.key)}: ${formatInt(d.count)} requests, ${share}`}
                className="group grid grid-cols-[minmax(0,42%)_minmax(2.5rem,1fr)_auto] items-center gap-2 rounded focus-visible:bg-panel-2"
              >
                <span className="truncate font-mono text-xs text-ink">{labelFor(d.key)}</span>
                <span className="block">
                  <span
                    className="block h-3.5 rounded-r-[4px] bg-g2 transition-[filter] group-hover:brightness-125"
                    style={{ width: `${pct}%`, minWidth: 2 }}
                  />
                </span>
                <span className="num min-w-[2ch] text-right text-xs text-ink">{formatInt(d.count)}</span>
              </li>
            );
          })}
        </ul>
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Risk split: tall segmented bar (one whole, three ordered parts), status colors
// with icon + label, legend in block order, table view.
// ---------------------------------------------------------------------------
const RISK_ORDER: Risk[] = ["low", "medium", "high"];
const RISK_META: Record<Risk, { name: string; icon: string; fill: string; ink: string }> = {
  low: { name: "Low", icon: "✓", fill: "#0aac23", ink: "#ffffff" },
  medium: { name: "Medium", icon: "!", fill: "#fbb315", ink: "#0b0b0b" },
  high: { name: "High", icon: "✕", fill: "#dc3c3d", ink: "#ffffff" },
};

export function RiskSplit({ data, busy }: { data: KeyCount[]; busy?: boolean }) {
  const counts = RISK_ORDER.map((r) => ({ risk: r, count: data.find((d) => d.key === r)?.count ?? 0 }));
  const total = counts.reduce((s, c) => s + c.count, 0);
  if (!total) return <p className="py-6 text-center text-sm text-muted">No classified requests in this period.</p>;

  return (
    <ChartFrame
      busy={busy}
      legend={
        <ul className="flex flex-wrap gap-4 text-xs text-ink" aria-label="Legend">
          {counts.map((c) => (
            <li key={c.risk} className="flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: RISK_META[c.risk].fill }} />
              <span aria-hidden="true">{RISK_META[c.risk].icon}</span>
              {RISK_META[c.risk].name}
            </li>
          ))}
        </ul>
      }
      table={
        <table className="data-table">
          <thead>
            <tr>
              <th>Risk level</th>
              <th className="right">Requests</th>
              <th className="right">Share</th>
            </tr>
          </thead>
          <tbody>
            {counts.map((c) => (
              <tr key={c.risk}>
                <td>
                  {RISK_META[c.risk].icon} {RISK_META[c.risk].name}
                </td>
                <td className="right">{formatInt(c.count)}</td>
                <td className="right">{formatPercent((c.count / total) * 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
      chart={
        <div
          className="flex h-7 w-full gap-0.5"
          role="img"
          aria-label={counts.map((c) => `${RISK_META[c.risk].name} ${formatInt(c.count)} (${formatPercent((c.count / total) * 100)})`).join(", ")}
        >
          {counts
            .filter((c) => c.count > 0)
            .map((c) => {
              const share = (c.count / total) * 100;
              const m = RISK_META[c.risk];
              return (
                <div
                  key={c.risk}
                  title={`${m.name}: ${formatInt(c.count)} requests (${formatPercent(share)})`}
                  className="flex items-center overflow-visible rounded px-2 text-[11px] font-semibold"
                  style={{ width: `${share}%`, minWidth: 4, background: m.fill, color: m.ink }}
                >
                  {/* Only print the share when it fits (>= 9% of the bar). */}
                  {share >= 9 && (
                    <span className="num whitespace-nowrap">
                      {m.icon} {formatPercent(share, 0)}
                    </span>
                  )}
                </div>
              );
            })}
        </div>
      }
    />
  );
}
