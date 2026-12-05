"use client";

import Link from "next/link";
import { useState } from "react";
import { AnomalyRateChart, RiskSplit, TrafficChart } from "@/components/charts";
import { EventDialog } from "@/components/event-dialog";
import { EventsTable } from "@/components/events-table";
import { RangePicker, useRange } from "@/components/range-provider";
import { useThrottledVersion } from "@/components/realtime-provider";
import { Empty, ErrorNote, PageHeader, Panel, RiskBadge, StatTile } from "@/components/ui";
import { useAnalytics, useLatestEvents } from "@/components/use-dashboard-data";
import { attackTagLabel, formatCompact, formatInt, formatPercent, formatTimestamp } from "@/lib/format";
import { fetchAlerts } from "@/lib/queries";
import type { EventRow } from "@/lib/types";
import { useQuery } from "@/lib/use-query";

export function OverviewView() {
  const { range } = useRange();
  const analytics = useAnalytics();
  const latest = useLatestEvents(10);
  const version = useThrottledVersion();
  const alerts = useQuery(() => fetchAlerts({}, { offset: 0, limit: 6 }), [version], 60_000);
  const [selected, setSelected] = useState<EventRow | null>(null);

  const a = analytics.data;
  const s = a?.summary;
  const busy = analytics.loading && !!a;

  return (
    <>
      <PageHeader
        title="Overview"
        description="MiniShop traffic as seen by Sentinel: every request is classified by the ML model in real time."
        actions={<RangePicker />}
      />

      {analytics.error && (
        <div className="mb-4">
          <ErrorNote message={`Could not load analytics. ${analytics.error}`} onRetry={analytics.reload} />
        </div>
      )}

      <div className={`grid grid-cols-2 gap-3 lg:grid-cols-5 ${busy ? "refetching" : ""}`}>
        <div className="col-span-2 lg:col-span-1">
          <StatTile hero label="Requests" value={formatCompact(s?.total)} hint={range.label} />
        </div>
        <StatTile label="Normal" value={formatCompact(s?.normal)} hint={<Dot className="bg-normal" text="classified normal" />} />
        <StatTile
          label="Anomalous"
          value={formatCompact(s?.anomalous)}
          hint={<Dot className="bg-anomalous" text="classified anomalous" />}
        />
        <StatTile label="Anomaly rate" value={s ? formatPercent(s.anomaly_rate) : "–"} hint="anomalous ÷ classified" />
        <StatTile label="Open alerts" value={formatCompact(s?.open_alerts)} hint="open or reviewing, all time" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Traffic"
          subtitle={`Requests per ${range.bucketLabel} bucket, ${range.label.toLowerCase()}`}
        >
          {a ? (
            <TrafficChart
              timeline={a.timeline}
              longRange={range.longRange}
              bucketLabel={range.bucketLabel}
              busy={busy}
              height={380}
            />
          ) : (
            <ChartPlaceholder loading={analytics.loading} />
          )}
        </Panel>

        <div className="grid min-w-0 content-start gap-4">
          <Panel title="Risk levels" subtitle="Share of classified requests">
            {a ? <RiskSplit data={a.risk_levels} busy={busy} /> : <ChartPlaceholder loading={analytics.loading} small />}
          </Panel>
          <Panel
            title="Recent alerts"
            actions={
              <Link href="/threats" className="text-xs text-g1 hover:underline">
                All threats →
              </Link>
            }
            bodyClassName=""
          >
            {alerts.error ? (
              <div className="p-4">
                <ErrorNote message={alerts.error} onRetry={alerts.reload} />
              </div>
            ) : alerts.data && alerts.data.rows.length === 0 ? (
              <Empty>No alerts yet.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {(alerts.data?.rows ?? []).map((al) => (
                  <li key={al.id} className="flex items-start gap-3 px-4 py-2.5">
                    <RiskBadge risk={al.severity} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-mono text-xs text-ink-strong" title={al.path}>
                        {al.method} {al.path}
                      </p>
                      <p className="text-[11px] text-muted">
                        {attackTagLabel(al.attack_tag)} · {formatTimestamp(al.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Latest requests"
          subtitle="Updates live as MiniShop receives traffic"
          actions={
            <Link href="/live" className="text-xs text-g1 hover:underline">
              Live view →
            </Link>
          }
          bodyClassName=""
        >
          {latest.error ? (
            <div className="p-4">
              <ErrorNote message={latest.error} onRetry={latest.reload} />
            </div>
          ) : latest.rows.length === 0 ? (
            <Empty>{latest.loading ? "Loading…" : "No requests recorded yet."}</Empty>
          ) : (
            <EventsTable compact rows={latest.rows} newIds={latest.liveIds} onSelect={setSelected} caption="Latest requests" />
          )}
        </Panel>

        <Panel title="Anomaly rate" subtitle={`Per ${range.bucketLabel} bucket`}>
          {a ? (
            <AnomalyRateChart timeline={a.timeline} longRange={range.longRange} bucketLabel={range.bucketLabel} busy={busy} />
          ) : (
            <ChartPlaceholder loading={analytics.loading} />
          )}
        </Panel>
      </div>

      <div className="mt-4">
        <Panel title="Top routes" subtitle={range.label} bodyClassName="">
          {a && a.top_paths.length > 0 ? (
            <div className={`overflow-x-auto ${busy ? "refetching" : ""}`}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Path</th>
                    <th className="right">Requests</th>
                    <th className="right">Anomalous</th>
                    <th className="right">Anomalous share</th>
                  </tr>
                </thead>
                <tbody>
                  {a.top_paths.map((p) => (
                    <tr key={p.path}>
                      <td className="max-w-[32rem] truncate font-mono text-xs text-ink-strong" title={p.path}>
                        {p.path}
                      </td>
                      <td className="right">{formatInt(p.count)}</td>
                      <td className="right">{formatInt(p.anomalous)}</td>
                      <td className="right">{formatPercent((p.anomalous / Math.max(1, p.count)) * 100)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>{analytics.loading ? "Loading…" : "No traffic in this period."}</Empty>
          )}
        </Panel>
      </div>

      <EventDialog event={selected} onClose={() => setSelected(null)} />
    </>
  );
}

function Dot({ className, text }: { className: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className={`inline-block h-2 w-2 rounded-full ${className}`} />
      {text}
    </span>
  );
}

export function ChartPlaceholder({ loading, small = false }: { loading: boolean; small?: boolean }) {
  return (
    <div className={`flex items-center justify-center text-sm text-muted ${small ? "h-16" : "h-60"}`}>
      {loading ? "Loading…" : "No data."}
    </div>
  );
}
