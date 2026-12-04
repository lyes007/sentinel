"use client";

import { attackTagLabel, displayUrl, formatMs, formatRatio, formatTimestamp } from "@/lib/format";
import type { EventRow } from "@/lib/types";
import { LabelBadge, RiskBadge } from "./ui";

export function StatusCode({ code }: { code: number | null }) {
  if (code == null) return <span className="text-muted">–</span>;
  const cls = code >= 500 ? "text-critical" : code >= 400 ? "text-warning" : "text-ink";
  return <span className={`font-mono ${cls}`}>{code}</span>;
}

/**
 * Request table shared by Overview, Live and Explorer. Paths and queries are
 * rendered as text (React escapes them): they are attacker-controlled input.
 */
export function EventsTable({
  rows,
  onSelect,
  newIds,
  compact = false,
  caption,
}: {
  rows: EventRow[];
  onSelect: (row: EventRow) => void;
  newIds?: Set<string>;
  compact?: boolean;
  caption: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <caption className="sr-only">{caption}. Select a row for details.</caption>
        <thead>
          <tr>
            <th>Time</th>
            <th>Method</th>
            <th>Path</th>
            <th>Status</th>
            <th>Prediction</th>
            {!compact && <th className="right">Confidence</th>}
            <th>Risk</th>
            {!compact && <th>Attack tag</th>}
            {!compact && <th className="right">Response</th>}
            {!compact && <th>Processing</th>}
            {!compact && <th>Model</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.id}
              tabIndex={0}
              className={`clickable ${newIds?.has(r.id) ? "row-new" : ""}`}
              onClick={() => onSelect(r)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelect(r);
                }
              }}
            >
              <td className="whitespace-nowrap font-mono text-xs text-muted">{formatTimestamp(r.observed_at)}</td>
              <td className="font-mono text-xs">{r.method}</td>
              <td className="max-w-[28rem] truncate font-mono text-xs text-ink-strong" title={displayUrl(r.path, r.query_redacted)}>
                {r.path}
                {r.query_redacted && <span className="text-muted">?{r.query_redacted}</span>}
              </td>
              <td>
                <StatusCode code={r.status_code} />
              </td>
              <td>
                <LabelBadge label={r.predicted_label} />
              </td>
              {!compact && <td className="right font-mono text-xs">{formatRatio(r.confidence)}</td>}
              <td>
                <RiskBadge risk={r.risk_level} />
              </td>
              {!compact && <td className="whitespace-nowrap text-xs">{r.attack_tag ? attackTagLabel(r.attack_tag) : <span className="text-muted">–</span>}</td>}
              {!compact && <td className="right font-mono text-xs">{formatMs(r.response_time_ms)}</td>}
              {!compact && (
                <td className="whitespace-nowrap text-xs">
                  {r.prediction_id ? <span>✓ processed</span> : <span className="text-warning">… pending</span>}
                </td>
              )}
              {!compact && <td className="whitespace-nowrap font-mono text-[11px] text-muted">{r.model_version ?? "–"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
