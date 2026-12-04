"use client";

import { useEffect, useRef } from "react";
import {
  attackTagLabel,
  displayUrl,
  formatFullTimestamp,
  formatInt,
  formatMs,
  formatRatio,
  formatScore,
} from "@/lib/format";
import type { EventRow } from "@/lib/types";
import { StatusCode } from "./events-table";
import { AlertStatusBadge, LabelBadge, RiskBadge } from "./ui";

/** Feature descriptions (feature schema f1, sentinel_features/extract.py). */
const FEATURE_HELP: Record<string, string> = {
  path_backup_ext: "Backup, config or secret file extension (.bak, .old, .env, .sql, ~ …)",
  path_exec_ext: "Path ends in a server-side script extension (.php, .asp, .jsp …)",
  path_file_then_path: "A file extension followed by more path (e.g. /a.php/x)",
  path_probe_word: "Path contains a known probe word (admin, wp-login, .env, .git …)",
  path_special_char_count: "Characters outside the normal path alphabet",
  path_traversal: "Path contains a traversal sequence (../)",
  path_is_long: "Path longer than 100 characters",
  path_double_encoded: "Path needed more than one URL-decoding round",
  param_duplicate_names: "Parameter names repeated in the query",
  param_name_anomalies: "Parameter names with unusual characters",
  long_value_count: "Parameter values longer than 100 characters (overflow-style payloads)",
  value_attack_char_count: "Attack-relevant characters in values (< > ' \" ; | $ …)",
  params_double_encoded: "Values that needed more than one decoding round",
  sql_keyword_count: "SQL keywords in values (UNION, SELECT, OR 1=1 …)",
  sql_meta_count: "SQL comment / quote / terminator patterns",
  xss_pattern_count: "Script / event-handler / javascript: patterns",
  traversal_pattern_count: "Traversal patterns in values",
  cmd_injection_count: "Shell metacharacters followed by commands",
  crlf_count: "CR/LF injection sequences",
  control_char_count: "Control characters (NUL and friends)",
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="mt-0.5 break-all font-mono text-xs text-ink">{children}</dd>
    </div>
  );
}

/** Score vs decision threshold on a 0..1 scale. */
function ScoreMeter({ score, threshold }: { score: number; threshold: number }) {
  const over = score >= threshold;
  return (
    <div>
      <div className="relative h-2 w-full rounded-full bg-g5/60" aria-hidden="true">
        <div
          className={`absolute inset-y-0 left-0 rounded-full ${over ? "bg-anomalous" : "bg-normal"}`}
          style={{ width: `${score * 100}%` }}
        />
        <div className="absolute -top-1 h-4 w-0.5 bg-ink-strong" style={{ left: `${threshold * 100}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-muted">
        Anomaly score <span className="font-mono text-ink-strong">{formatScore(score)}</span>{" "}
        {over ? "≥" : "<"} threshold <span className="font-mono text-ink-strong">{formatScore(threshold)}</span>
      </p>
    </div>
  );
}

export function EventDialog({ event, onClose }: { event: EventRow | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (event && !d.open) d.showModal();
    if (!event && d.open) d.close();
  }, [event]);

  // JSONB does not keep key order: show features in model input order (FEATURE_HELP follows schema f1).
  const order = Object.keys(FEATURE_HELP);
  const rank = (k: string) => (order.includes(k) ? order.indexOf(k) : order.length);
  const features = event
    ? Object.entries(event.features ?? {}).sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    : [];
  const active = features.filter(([, v]) => Number(v) !== 0);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby="event-dialog-title"
      className="m-auto max-h-[90vh] w-[min(56rem,94vw)] overflow-y-auto rounded-lg border border-line bg-panel p-0 text-ink backdrop:bg-black/70"
    >
      {event && (
        <div>
          <div className="sticky top-0 flex items-start justify-between gap-4 border-b border-line bg-panel px-5 py-4">
            <div className="min-w-0">
              <p className="text-xs text-muted">Request event</p>
              <h2 id="event-dialog-title" className="mt-0.5 break-all font-mono text-sm text-ink-strong">
                <span className="mr-2 text-g1">{event.method}</span>
                {displayUrl(event.path, event.query_redacted)}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-line px-2 py-1 text-xs hover:bg-panel-2"
              aria-label="Close details"
            >
              Close ✕
            </button>
          </div>

          <div className="grid gap-6 px-5 py-5 md:grid-cols-2">
            <section>
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">Prediction</h3>
              {event.prediction_id ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <LabelBadge label={event.predicted_label} />
                    <RiskBadge risk={event.risk_level} />
                    <span className="text-xs text-muted">
                      confidence <span className="font-mono text-ink">{formatRatio(event.confidence)}</span>
                    </span>
                  </div>
                  {event.anomaly_score != null && event.threshold != null && (
                    <ScoreMeter score={event.anomaly_score} threshold={event.threshold} />
                  )}
                  <dl className="grid grid-cols-2 gap-3">
                    <Field label="Model version">{event.model_version}</Field>
                    <Field label="Inference time">{formatMs(event.processing_time_ms)}</Field>
                    <Field label="Attack tag (rule-based)">{attackTagLabel(event.attack_tag)}</Field>
                    <Field label="Alert">
                      {event.alert_id ? (
                        <span className="inline-flex items-center gap-2">
                          <RiskBadge risk={event.alert_severity} />
                          <AlertStatusBadge status={event.alert_status ?? "open"} />
                        </span>
                      ) : (
                        "none"
                      )}
                    </Field>
                  </dl>
                  {event.attack_tag && (
                    <p className="text-xs text-muted">
                      The attack tag comes from pattern rules, not from the model. A prediction is a signal for
                      review, not proof of an attack.
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-warning">… This event has no stored prediction.</p>
              )}
            </section>

            <section>
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">Request</h3>
              <dl className="grid grid-cols-2 gap-3">
                <Field label="Observed at">{formatFullTimestamp(event.observed_at)}</Field>
                <Field label="Event ID">{event.event_id}</Field>
                <Field label="Website">{event.website}</Field>
                <Field label="Captured by">{event.source === "route" ? "API route wrapper" : "proxy"}</Field>
                <Field label="Status code">
                  <StatusCode code={event.status_code} />
                </Field>
                <Field label="Response time">{formatMs(event.response_time_ms)}</Field>
                <Field label="Body size">{formatInt(event.request_body_size)} B</Field>
                <Field label="Content type">{event.content_type_category}</Field>
                <Field label="Path / query / URL length">
                  {event.path_length} / {event.query_length} / {event.url_length}
                </Field>
                <Field label="Query parameters">{event.query_parameter_count}</Field>
              </dl>
              <p className="mt-3 text-xs text-muted">
                Sensitive query values (passwords, tokens…) are replaced with [REDACTED] by the MiniShop agent before
                sending. Request bodies are never collected.
              </p>
            </section>
          </div>

          <section className="border-t border-line px-5 py-5">
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted">
                Model features ({event.feature_schema_version})
              </h3>
              <span className="text-xs text-muted">
                {active.length} of {features.length} non-zero
              </span>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Feature</th>
                  <th className="right">Value</th>
                  <th>Meaning</th>
                </tr>
              </thead>
              <tbody>
                {features.map(([name, value]) => {
                  const on = Number(value) !== 0;
                  return (
                    <tr key={name}>
                      <td className={`font-mono text-xs ${on ? "text-ink-strong" : "text-muted"}`}>
                        {on && (
                          <span aria-label="non-zero" className="mr-1 text-g1">
                            ▸
                          </span>
                        )}
                        {name}
                      </td>
                      <td className={`right font-mono text-xs ${on ? "text-ink-strong" : "text-muted"}`}>{value}</td>
                      <td className="text-xs text-muted">{FEATURE_HELP[name] ?? ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </dialog>
  );
}
