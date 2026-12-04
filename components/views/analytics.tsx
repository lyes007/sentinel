"use client";

import { AnomalyRateChart, RankedBars, RiskSplit, TrafficChart } from "@/components/charts";
import { RangePicker, useRange } from "@/components/range-provider";
import { Empty, ErrorNote, PageHeader, Panel, StatTile } from "@/components/ui";
import { useAnalytics } from "@/components/use-dashboard-data";
import { attackTagLabel, formatCompact, formatInt, formatPercent } from "@/lib/format";
import { ChartPlaceholder } from "./overview";

export function AnalyticsView() {
  const { range } = useRange();
  const analytics = useAnalytics();
  const a = analytics.data;
  const busy = analytics.loading && !!a;

  const statusClasses = a
    ? ["2", "3", "4", "5"].map((c) => ({
        key: `${c}xx`,
        count: a.statuses.filter((s) => s.key.startsWith(c)).reduce((n, s) => n + s.count, 0),
      }))
    : [];
  const errorRate = a && a.summary.total > 0
    ? ((statusClasses[2].count + statusClasses[3].count) / a.summary.total) * 100
    : null;

  return (
    <>
      <PageHeader
        title="Analytics"
        description="Distributions and trends for the selected period. All panels use the same period, so their numbers agree."
        actions={<RangePicker />}
      />

      {analytics.error && (
        <div className="mb-4">
          <ErrorNote message={`Could not load analytics. ${analytics.error}`} onRetry={analytics.reload} />
        </div>
      )}

      <div className={`grid grid-cols-2 gap-3 lg:grid-cols-4 ${busy ? "refetching" : ""}`}>
        <StatTile label="Requests" value={formatCompact(a?.summary.total)} hint={range.label} />
        <StatTile label="Anomaly rate" value={a ? formatPercent(a.summary.anomaly_rate) : "–"} hint="anomalous ÷ classified" />
        <StatTile label="Client / server errors" value={errorRate == null ? "–" : formatPercent(errorRate)} hint="4xx + 5xx responses" />
        <StatTile label="Distinct top routes" value={a ? formatInt(a.top_paths.length) : "–"} hint="up to 10 shown below" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel title="Request volume" subtitle={`Normal and anomalous requests per ${range.bucketLabel} bucket`}>
          {a ? (
            <TrafficChart timeline={a.timeline} longRange={range.longRange} bucketLabel={range.bucketLabel} busy={busy} />
          ) : (
            <ChartPlaceholder loading={analytics.loading} />
          )}
        </Panel>
        <Panel title="Anomaly rate" subtitle={`Share of requests classified anomalous, per ${range.bucketLabel} bucket`}>
          {a ? (
            <AnomalyRateChart timeline={a.timeline} longRange={range.longRange} bucketLabel={range.bucketLabel} busy={busy} />
          ) : (
            <ChartPlaceholder loading={analytics.loading} />
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
        <Panel title="Risk levels">
          {a ? <RiskSplit data={a.risk_levels} busy={busy} /> : <ChartPlaceholder loading={analytics.loading} small />}
        </Panel>
        <Panel title="HTTP methods">
          {a ? <RankedBars data={a.methods} keyHeader="Method" busy={busy} /> : <ChartPlaceholder loading={analytics.loading} small />}
        </Panel>
        <Panel title="Status codes">
          {a ? <RankedBars data={a.statuses} keyHeader="Status code" busy={busy} /> : <ChartPlaceholder loading={analytics.loading} small />}
        </Panel>
        <Panel title="Suspected attack families" subtitle="Rule-based, anomalous requests only">
          {a ? (
            <RankedBars
              data={a.attack_tags}
              keyHeader="Attack family"
              labelFor={attackTagLabel}
              busy={busy}
              emptyText="No anomalous requests in this period."
            />
          ) : (
            <ChartPlaceholder loading={analytics.loading} small />
          )}
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Panel title="Most requested paths" bodyClassName="">
          {a && a.top_paths.length ? (
            <table className={`data-table ${busy ? "refetching" : ""}`}>
              <thead>
                <tr>
                  <th>Path</th>
                  <th className="right">Requests</th>
                  <th className="right">Anomalous</th>
                </tr>
              </thead>
              <tbody>
                {a.top_paths.map((p) => (
                  <tr key={p.path}>
                    <td className="max-w-[24rem] truncate font-mono text-xs text-ink-strong" title={p.path}>
                      {p.path}
                    </td>
                    <td className="right">{formatInt(p.count)}</td>
                    <td className="right">{formatInt(p.anomalous)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>{analytics.loading ? "Loading…" : "No traffic in this period."}</Empty>
          )}
        </Panel>
        <Panel title="Most targeted paths" subtitle="Paths with the most anomalous requests" bodyClassName="">
          {a && a.top_suspicious_paths.length ? (
            <table className={`data-table ${busy ? "refetching" : ""}`}>
              <thead>
                <tr>
                  <th>Path</th>
                  <th className="right">Anomalous requests</th>
                </tr>
              </thead>
              <tbody>
                {a.top_suspicious_paths.map((p) => (
                  <tr key={p.path}>
                    <td className="max-w-[24rem] truncate font-mono text-xs text-ink-strong" title={p.path}>
                      {p.path}
                    </td>
                    <td className="right">{formatInt(p.anomalous)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>{analytics.loading ? "Loading…" : "No anomalous requests in this period."}</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}
