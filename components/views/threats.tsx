"use client";

import { useState } from "react";
import { RankedBars } from "@/components/charts";
import { EventDialog } from "@/components/event-dialog";
import { RangePicker, useRange } from "@/components/range-provider";
import { useThrottledVersion } from "@/components/realtime-provider";
import { AlertStatusBadge, Button, Empty, ErrorNote, PageHeader, Panel, RiskBadge, Select } from "@/components/ui";
import { useAnalytics } from "@/components/use-dashboard-data";
import {
  attackTagLabel,
  displayUrl,
  formatInt,
  formatRatio,
  formatScore,
  formatTimestamp,
} from "@/lib/format";
import { ATTACK_TAGS, fetchAlerts, fetchEventById } from "@/lib/queries";
import type { EventRow } from "@/lib/types";
import { useQuery } from "@/lib/use-query";

const PAGE = 20;

export function ThreatsView() {
  const { range } = useRange();
  const version = useThrottledVersion();
  const analytics = useAnalytics();
  const [severity, setSeverity] = useState("");
  const [status, setStatus] = useState("");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<EventRow | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  const alerts = useQuery(
    () => fetchAlerts({ severity, status, attackTag: tag }, { offset: page * PAGE, limit: PAGE }),
    [severity, status, tag, page, version],
    60_000,
  );
  const total = alerts.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  function filter(set: (v: string) => void) {
    return (v: string) => {
      set(v);
      setPage(0);
    };
  }

  async function openEvent(requestEventId: string) {
    try {
      setOpenError(null);
      const row = await fetchEventById(requestEventId);
      if (row) setSelected(row);
      else setOpenError("The request for this alert no longer exists (retention).");
    } catch (e) {
      setOpenError(e instanceof Error ? e.message : "Request failed");
    }
  }

  return (
    <>
      <PageHeader
        title="Threat detection"
        description="An alert is raised for every request the model scores as anomalous with medium or high risk. Alerts are signals for review, not proof of an attack."
        actions={<RangePicker />}
      />

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Suspected attack families" subtitle={`Rule-based tags on anomalous requests, ${range.label.toLowerCase()}`}>
          {analytics.error ? (
            <ErrorNote message={analytics.error} onRetry={analytics.reload} />
          ) : analytics.data ? (
            <RankedBars
              data={analytics.data.attack_tags}
              keyHeader="Attack family"
              labelFor={attackTagLabel}
              busy={analytics.loading}
              emptyText="No anomalous requests in this period."
            />
          ) : (
            <p className="py-6 text-center text-sm text-muted">Loading…</p>
          )}
          <p className="mt-4 text-[11px] leading-relaxed text-muted">
            Families come from pattern rules applied after the model flags a request (SQL keywords, script tags,
            ../ sequences, shell metacharacters). “Other” means the model flagged it without a known pattern, e.g.
            probes for admin pages or backup files.
          </p>
        </Panel>

        <Panel
          className="xl:col-span-2"
          title="Alerts"
          subtitle={`${formatInt(total)} matching, newest first`}
          bodyClassName=""
        >
          <div className="flex flex-wrap items-end gap-3 border-b border-line px-4 py-3">
            <Select
              label="Severity"
              value={severity}
              onChange={filter(setSeverity)}
              options={[
                { value: "", label: "All" },
                { value: "high", label: "High" },
                { value: "medium", label: "Medium" },
              ]}
            />
            <Select
              label="Status"
              value={status}
              onChange={filter(setStatus)}
              options={[
                { value: "", label: "All" },
                { value: "open", label: "Open" },
                { value: "reviewing", label: "Reviewing" },
                { value: "resolved", label: "Resolved" },
                { value: "dismissed", label: "Dismissed" },
              ]}
            />
            <Select
              label="Attack family"
              value={tag}
              onChange={filter(setTag)}
              options={[{ value: "", label: "All" }, ...ATTACK_TAGS.map((t) => ({ value: t, label: attackTagLabel(t) }))]}
            />
          </div>

          {(alerts.error || openError) && (
            <div className="p-4">
              <ErrorNote message={(alerts.error ?? openError) as string} onRetry={alerts.error ? alerts.reload : undefined} />
            </div>
          )}

          {alerts.data && alerts.data.rows.length === 0 ? (
            <Empty>No alerts match these filters.</Empty>
          ) : (
            <ul className={`divide-y divide-line ${alerts.loading && alerts.data ? "refetching" : ""}`}>
              {(alerts.data?.rows ?? []).map((al) => (
                <li key={al.id} className="px-4 py-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskBadge risk={al.severity} />
                    <AlertStatusBadge status={al.status} />
                    <h3 className="text-sm font-medium text-ink-strong">{al.title}</h3>
                    <span className="ml-auto font-mono text-[11px] text-muted">{formatTimestamp(al.created_at)}</span>
                  </div>
                  <p
                    className="mt-2 break-all rounded border border-line bg-bg px-2 py-1.5 font-mono text-xs text-ink-strong"
                    title={displayUrl(al.path, al.query_redacted)}
                  >
                    <span className="mr-2 text-g1">{al.method}</span>
                    {displayUrl(al.path, al.query_redacted)}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{al.description}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
                    <span>
                      family <span className="text-ink">{attackTagLabel(al.attack_tag)}</span>
                    </span>
                    <span>
                      score <span className="font-mono text-ink">{formatScore(al.anomaly_score)}</span>
                    </span>
                    <span>
                      confidence <span className="font-mono text-ink">{formatRatio(al.confidence)}</span>
                    </span>
                    <span>
                      status code <span className="font-mono text-ink">{al.status_code ?? "–"}</span>
                    </span>
                    <span className="font-mono">{al.model_version}</span>
                    <button
                      type="button"
                      onClick={() => void openEvent(al.request_event_id)}
                      className="ml-auto text-g1 hover:underline"
                    >
                      View request →
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {!alerts.data && !alerts.error && <Empty>Loading…</Empty>}

          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-muted">
            <span>
              Page {page + 1} of {pages}
            </span>
            <div className="flex gap-2">
              <Button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                ← Newer
              </Button>
              <Button disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
                Older →
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      <EventDialog event={selected} onClose={() => setSelected(null)} />
    </>
  );
}
