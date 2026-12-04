"use client";

import { useState } from "react";
import { EventDialog } from "@/components/event-dialog";
import { EventsTable } from "@/components/events-table";
import { Button, Empty, ErrorNote, PageHeader, Panel, Select } from "@/components/ui";
import { attackTagLabel, formatInt } from "@/lib/format";
import { ATTACK_TAGS, fetchEvents, METHODS, type EventFilters } from "@/lib/queries";
import type { EventRow } from "@/lib/types";
import { useQuery } from "@/lib/use-query";

const PAGE_SIZES = [25, 50, 100];

const EMPTY: Required<Record<keyof EventFilters, string>> = {
  method: "",
  label: "",
  risk: "",
  status: "",
  attackTag: "",
  path: "",
  from: "",
  to: "",
};

/** datetime-local value (local time) -> ISO string, or undefined. */
function toIso(local: string): string | undefined {
  if (!local) return undefined;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** CSV cell, quoted; a leading = + - @ is neutralised so spreadsheets don't run it as a formula. */
function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function downloadCsv(rows: EventRow[]) {
  const cols: (keyof EventRow)[] = [
    "observed_at",
    "event_id",
    "method",
    "path",
    "query_redacted",
    "status_code",
    "response_time_ms",
    "predicted_label",
    "anomaly_score",
    "confidence",
    "risk_level",
    "attack_tag",
    "model_version",
  ];
  const lines = [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))];
  const blob = new Blob([lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sentinel-events-${new Date().toISOString().slice(0, 19).replace(/:/g, "")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExplorerView() {
  const [draft, setDraft] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(25);
  const [selected, setSelected] = useState<EventRow | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const result = useQuery(
    () =>
      fetchEvents(
        { ...applied, from: toIso(applied.from), to: toIso(applied.to) },
        { offset: page * size, limit: size },
      ),
    [JSON.stringify(applied), page, size],
  );

  const total = result.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));

  function set<K extends keyof typeof EMPTY>(k: K) {
    return (v: string) => setDraft((d) => ({ ...d, [k]: v }));
  }

  function apply(e: React.FormEvent) {
    e.preventDefault();
    if (draft.status && !/^[1-5]\d\d$/.test(draft.status)) {
      setFormError("Status code must be a 3-digit HTTP code (100–599).");
      return;
    }
    if (draft.from && draft.to && new Date(draft.from) >= new Date(draft.to)) {
      setFormError("“From” must be before “To”.");
      return;
    }
    setFormError(null);
    setApplied(draft);
    setPage(0);
  }

  function reset() {
    setDraft(EMPTY);
    setApplied(EMPTY);
    setFormError(null);
    setPage(0);
  }

  return (
    <>
      <PageHeader
        title="Event explorer"
        description="Search every stored request. Query strings are shown as redacted by the MiniShop agent; request bodies are never collected."
      />

      <Panel className="mb-4">
        <form onSubmit={apply} className="flex flex-wrap items-end gap-3" aria-label="Event filters">
          <Select
            label="Method"
            value={draft.method}
            onChange={set("method")}
            options={[{ value: "", label: "Any" }, ...METHODS.map((m) => ({ value: m, label: m }))]}
          />
          <Select
            label="Prediction"
            value={draft.label}
            onChange={set("label")}
            options={[
              { value: "", label: "Any" },
              { value: "normal", label: "Normal" },
              { value: "anomalous", label: "Anomalous" },
            ]}
          />
          <Select
            label="Risk"
            value={draft.risk}
            onChange={set("risk")}
            options={[
              { value: "", label: "Any" },
              { value: "low", label: "Low" },
              { value: "medium", label: "Medium" },
              { value: "high", label: "High" },
            ]}
          />
          <Select
            label="Attack family"
            value={draft.attackTag}
            onChange={set("attackTag")}
            options={[{ value: "", label: "Any" }, ...ATTACK_TAGS.map((t) => ({ value: t, label: attackTagLabel(t) }))]}
          />
          <label className="flex flex-col gap-1 text-xs text-muted">
            Status code
            <input
              value={draft.status}
              onChange={(e) => set("status")(e.target.value.replace(/\D/g, "").slice(0, 3))}
              inputMode="numeric"
              placeholder="e.g. 404"
              className="w-24 rounded-md border border-line bg-panel px-2 py-1.5 font-mono text-xs text-ink placeholder:text-muted/60"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            Path contains
            <input
              value={draft.path}
              onChange={(e) => set("path")(e.target.value.slice(0, 100))}
              placeholder="/api/search"
              className="w-48 rounded-md border border-line bg-panel px-2 py-1.5 font-mono text-xs text-ink placeholder:text-muted/60"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            From
            <input
              type="datetime-local"
              value={draft.from}
              onChange={(e) => set("from")(e.target.value)}
              className="rounded-md border border-line bg-panel px-2 py-1.5 font-mono text-xs text-ink"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-muted">
            To
            <input
              type="datetime-local"
              value={draft.to}
              onChange={(e) => set("to")(e.target.value)}
              className="rounded-md border border-line bg-panel px-2 py-1.5 font-mono text-xs text-ink"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-md border border-g3 bg-g4 px-3 py-1.5 text-xs font-medium text-ink-strong hover:bg-g3"
            >
              Apply
            </button>
            <Button onClick={reset}>Reset</Button>
          </div>
        </form>
        {formError && (
          <div className="mt-3">
            <ErrorNote message={formError} />
          </div>
        )}
      </Panel>

      <Panel
        title="Results"
        subtitle={result.data ? `${formatInt(total)} matching requests` : undefined}
        actions={
          <Button disabled={!result.data?.rows.length} onClick={() => result.data && downloadCsv(result.data.rows)}>
            ⇩ Export page as CSV
          </Button>
        }
        bodyClassName=""
      >
        {result.error && (
          <div className="p-4">
            <ErrorNote message={result.error} onRetry={result.reload} />
          </div>
        )}
        {result.data && result.data.rows.length === 0 ? (
          <Empty>No requests match these filters.</Empty>
        ) : result.data ? (
          <div className={result.loading ? "refetching" : ""}>
            <EventsTable rows={result.data.rows} onSelect={setSelected} caption="Filtered requests" />
          </div>
        ) : (
          !result.error && <Empty>Loading…</Empty>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 text-xs text-muted">
          <div className="flex items-center gap-3">
            <span>
              Page {page + 1} of {pages}
            </span>
            <label className="flex items-center gap-1.5">
              Rows
              <select
                value={size}
                onChange={(e) => {
                  setSize(Number(e.target.value));
                  setPage(0);
                }}
                className="rounded border border-line bg-panel px-1.5 py-0.5 font-mono text-xs text-ink"
              >
                {PAGE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            <Button disabled={page === 0} onClick={() => setPage(0)}>
              « First
            </Button>
            <Button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              ← Newer
            </Button>
            <Button disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
              Older →
            </Button>
          </div>
        </div>
      </Panel>

      <EventDialog event={selected} onClose={() => setSelected(null)} />
    </>
  );
}
