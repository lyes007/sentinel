"use client";

import { Empty, ErrorNote, PageHeader, Panel } from "@/components/ui";
import { formatFullTimestamp, formatInt, formatRatio, formatScore } from "@/lib/format";
import { fetchActiveModel } from "@/lib/queries";
import type { Metrics } from "@/lib/types";
import { useQuery } from "@/lib/use-query";

const EVAL_SETS: { key: "test" | "test_at_threshold_high" | "test_unique_requests" | "minishop_controlled"; name: string; note: string }[] = [
  { key: "test", name: "CSIC 2010 test", note: "Held-out requests, group split (no shared request between train and test)" },
  { key: "test_at_threshold_high", name: "CSIC 2010 test, high-risk cut", note: "Same test set at the high-risk threshold" },
  { key: "test_unique_requests", name: "CSIC 2010 test, unique requests", note: "Each distinct request counted once" },
  { key: "minishop_controlled", name: "MiniShop controlled set", note: "Hand-written MiniShop traffic: normal browsing + known attacks" },
];

function Fact({ label, children, mono = true }: { label: string; children: React.ReactNode; mono?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className={`mt-0.5 break-words text-sm text-ink-strong ${mono ? "font-mono" : ""}`}>{children}</dd>
    </div>
  );
}

function Confusion({ m }: { m: Metrics }) {
  const c = m.confusion_matrix;
  const cell = (v: number, label: string, correct: boolean) => (
    <td className={`border border-line px-4 py-3 text-center ${correct ? "bg-g5/30" : ""}`}>
      <div className="num text-lg font-semibold text-ink-strong">{formatInt(v)}</div>
      <div className="text-[11px] text-muted">
        {correct ? "✓" : "✕"} {label}
      </div>
    </td>
  );
  return (
    <table className="w-full border-collapse text-xs">
      <caption className="mb-2 text-left text-xs text-muted">Rows: actual class · Columns: predicted class</caption>
      <thead>
        <tr>
          <th />
          <th className="px-4 py-2 font-medium text-muted">Predicted normal</th>
          <th className="px-4 py-2 font-medium text-muted">Predicted anomalous</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th className="pr-3 text-right font-medium text-muted">Actual normal</th>
          {cell(c.tn, "true negatives", true)}
          {cell(c.fp, "false positives", false)}
        </tr>
        <tr>
          <th className="pr-3 text-right font-medium text-muted">Actual anomalous</th>
          {cell(c.fn, "false negatives", false)}
          {cell(c.tp, "true positives", true)}
        </tr>
      </tbody>
    </table>
  );
}

export function ModelView() {
  const model = useQuery(fetchActiveModel, []);
  const m = model.data;

  return (
    <>
      <PageHeader
        title="Model"
        description="The active classifier, its decision thresholds and how it was evaluated. Read from the model registry the API writes at startup."
      />

      {model.error && <ErrorNote message={model.error} onRetry={model.reload} />}
      {!m && !model.error && <Empty>{model.loading ? "Loading…" : "No active model registered. Is the API running?"}</Empty>}

      {m && (
        <div className="space-y-4">
          <Panel title="Active model">
            <dl className="grid grid-cols-2 gap-4 md:grid-cols-3">
              <Fact label="Version">{m.version}</Fact>
              <Fact label="Algorithm" mono={false}>
                {m.model_type}
              </Fact>
              <Fact label="Training data" mono={false}>
                {m.dataset}
              </Fact>
              <Fact label="Feature schema">
                {m.feature_schema_version} · {m.feature_names.length} features
              </Fact>
              <Fact label="Trained">{new Date(m.trained_at).toLocaleDateString("en-GB", { dateStyle: "medium" })}</Fact>
              <Fact label="Deployed">{new Date(m.deployed_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Fact>
            </dl>
          </Panel>

          <div className="grid gap-4 xl:grid-cols-3">
            <Panel title="Decision policy">
              <ul className="space-y-3 text-sm">
                <li>
                  <span className="font-mono text-ink-strong">score &lt; {formatScore(m.threshold)}</span>
                  <span className="text-muted"> → normal, </span>
                  <span className="text-ink">✓ low risk</span>
                </li>
                <li>
                  <span className="font-mono text-ink-strong">
                    {formatScore(m.threshold)} ≤ score &lt; {formatScore(m.threshold_high)}
                  </span>
                  <span className="text-muted"> → anomalous, </span>
                  <span className="text-ink">! medium risk</span>
                  <span className="text-muted">, alert</span>
                </li>
                <li>
                  <span className="font-mono text-ink-strong">score ≥ {formatScore(m.threshold_high)}</span>
                  <span className="text-muted"> → anomalous, </span>
                  <span className="text-ink">✕ high risk</span>
                  <span className="text-muted">, alert</span>
                </li>
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-muted">
                The threshold maximises F2 (recall-weighted) while keeping the validation false-positive rate at or
                below 2%. The high-risk threshold is the lowest score with at least 98% validation precision.
              </p>
            </Panel>

            <Panel className="xl:col-span-2" title="Evaluation" subtitle="Anomalous is the positive class" bodyClassName="">
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Evaluation set</th>
                      <th className="right">Precision</th>
                      <th className="right">Recall</th>
                      <th className="right">F1</th>
                      <th className="right">False-positive rate</th>
                      <th className="right">Accuracy</th>
                      <th className="right">ROC-AUC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {EVAL_SETS.map((s) => {
                      const r = m.metrics[s.key];
                      if (!r) return null;
                      return (
                        <tr key={s.key}>
                          <td>
                            <div className="text-ink-strong">{s.name}</div>
                            <div className="text-[11px] text-muted">{s.note}</div>
                          </td>
                          <td className="right font-mono">{formatRatio(r.precision)}</td>
                          <td className="right font-mono">{formatRatio(r.recall)}</td>
                          <td className="right font-mono">{formatScore(r.f1)}</td>
                          <td className="right font-mono">{formatRatio(r.false_positive_rate, 2)}</td>
                          <td className="right font-mono">{formatRatio(r.accuracy)}</td>
                          <td className="right font-mono">{r.roc_auc != null ? formatScore(r.roc_auc) : "–"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            {m.metrics.test && (
              <Panel title="Confusion matrix" subtitle="CSIC 2010 test set">
                <Confusion m={m.metrics.test} />
              </Panel>
            )}

            <Panel title="Recall by attack type" subtitle="CSIC 2010 test set, share of attacks detected" bodyClassName="">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Attack type</th>
                    <th className="right">Attacks</th>
                    <th className="right">Recall</th>
                  </tr>
                </thead>
                <tbody>
                  {(m.metrics.test_recall_by_family ?? [])
                    .filter((f) => f.family !== "none")
                    .map((f) => (
                      <tr key={f.family}>
                        <td className="font-mono text-xs">{f.family}</td>
                        <td className="right">{formatInt(f.count)}</td>
                        <td className="right font-mono">{formatRatio(f.recall)}</td>
                      </tr>
                    ))}
                  {Object.entries(m.metrics.test_no_pattern_anomalies ?? {}).map(([name, v]) => (
                    <tr key={name}>
                      <td className="text-xs">{name}</td>
                      <td className="right">{formatInt(v.count)}</td>
                      <td className="right font-mono">{formatRatio(v.recall)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>

            <Panel title="Limitations">
              <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-muted">
                <li>
                  Trained on CSIC 2010 (synthetic traffic to a Spanish e-commerce app), not on real MiniShop traffic.
                </li>
                <li>
                  Injection attacks (SQLi, XSS) are detected reliably. Parameter tampering that uses only normal-looking
                  values (wrong price, swapped IDs) is mostly missed: it has no technical signature in the URL.
                </li>
                <li>Only the path and query string are analysed. Request bodies are never collected.</li>
                <li>
                  A flagged request is a signal for review, not proof of an attack, and the attack family is a
                  pattern-based heuristic.
                </li>
              </ul>
            </Panel>
          </div>

          <Panel title="Features" subtitle={`Schema ${m.feature_schema_version}: evidence of attack techniques only, in model input order`}>
            <ol className="grid list-decimal gap-x-8 gap-y-1 pl-6 font-mono text-xs text-ink sm:grid-cols-2 lg:grid-cols-4">
              {m.feature_names.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ol>
          </Panel>

          <p className="text-xs text-muted">Registry row written {formatFullTimestamp(m.deployed_at)}.</p>
        </div>
      )}
    </>
  );
}
