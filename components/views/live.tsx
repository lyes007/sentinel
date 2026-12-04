"use client";

import { useEffect, useMemo, useState } from "react";
import { EventDialog } from "@/components/event-dialog";
import { EventsTable } from "@/components/events-table";
import { useRealtime } from "@/components/realtime-provider";
import { Button, Empty, ErrorNote, LiveBadge, PageHeader, Panel } from "@/components/ui";
import { formatAge, formatInt } from "@/lib/format";
import { fetchRecentEvents } from "@/lib/queries";
import { useQuery } from "@/lib/use-query";
import type { EventRow } from "@/lib/types";

const PAGE = 50;

export function LiveView() {
  const { status, liveEvents, lastMessageAt } = useRealtime();
  // First page via the query hook; older pages are appended by "Load older".
  const first = useQuery(() => fetchRecentEvents(PAGE), []);
  const [older, setOlder] = useState<EventRow[]>([]);
  const [olderLoading, setOlderLoading] = useState(false);
  const [olderError, setOlderError] = useState<string | null>(null);
  const [olderExhausted, setOlderExhausted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [frozenAt, setFrozenAt] = useState<number>(0); // liveEvents.length when paused
  const [onlyAnomalous, setOnlyAnomalous] = useState(false);
  const [selected, setSelected] = useState<EventRow | null>(null);
  const [, setTick] = useState(0);

  const history = useMemo(() => [...(first.data ?? []), ...older], [first.data, older]);
  const loading = (first.loading && !first.data) || olderLoading;
  const error = first.error ?? olderError;
  const exhausted = olderExhausted || (first.data !== undefined && first.data.length < PAGE && older.length === 0);

  async function loadOlder(before: string) {
    setOlderLoading(true);
    try {
      const rows = await fetchRecentEvents(PAGE, before);
      setOlder((prev) => [...prev, ...rows]);
      setOlderExhausted(rows.length < PAGE);
      setOlderError(null);
    } catch (e) {
      setOlderError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setOlderLoading(false);
    }
  }

  // Re-render every 10 s so "last event … ago" stays current.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 10_000);
    return () => clearInterval(t);
  }, []);

  // While paused, show the live list as it was when paused; new arrivals wait.
  const visibleLive = paused ? liveEvents.slice(liveEvents.length - frozenAt) : liveEvents;
  const waiting = paused ? liveEvents.length - frozenAt : 0;

  const rows = useMemo(() => {
    const seen = new Set<string>();
    const out: EventRow[] = [];
    for (const e of [...visibleLive, ...history]) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      if (onlyAnomalous && e.predicted_label !== "anomalous") continue;
      out.push(e);
    }
    return out.sort((a, b) => b.observed_at.localeCompare(a.observed_at));
  }, [visibleLive, history, onlyAnomalous]);

  const liveIds = useMemo(() => new Set(liveEvents.map((e) => e.id)), [liveEvents]);
  const oldest = history.at(-1)?.observed_at;

  return (
    <>
      <PageHeader
        title="Live traffic"
        description="Requests from MiniShop appear here a moment after they happen: captured by the agent, classified by the API, stored in Supabase and pushed over Realtime."
        actions={<LiveBadge status={status} />}
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Button
          onClick={() => {
            if (paused) setPaused(false);
            else {
              setFrozenAt(liveEvents.length);
              setPaused(true);
            }
          }}
          aria-pressed={paused}
        >
          {paused ? "▶ Resume" : "❚❚ Pause"}
        </Button>
        {paused && waiting > 0 && (
          <span className="text-xs text-ink">
            {formatInt(waiting)} new request{waiting === 1 ? "" : "s"} waiting
          </span>
        )}
        <label className="flex items-center gap-2 text-xs text-ink">
          <input
            type="checkbox"
            checked={onlyAnomalous}
            onChange={(e) => setOnlyAnomalous(e.target.checked)}
            className="accent-[#63ad58]"
          />
          Anomalous only
        </label>
        <span className="ml-auto text-xs text-muted">
          {formatInt(liveEvents.length)} received live this session · last message{" "}
          {lastMessageAt ? formatAge(new Date(lastMessageAt).toISOString()) : "none yet"}
        </span>
      </div>

      {status === "disconnected" && (
        <div className="mb-4">
          <ErrorNote message="Realtime connection lost. Reconnecting automatically; the table below still shows stored events." />
        </div>
      )}

      <Panel bodyClassName="">
        {error && (
          <div className="p-4">
            <ErrorNote message={error} onRetry={first.reload} />
          </div>
        )}
        {rows.length === 0 && !error ? (
          <Empty>
            {loading
              ? "Loading…"
              : onlyAnomalous
                ? "No anomalous requests in the loaded window."
                : "No requests yet. Browse MiniShop and they will appear here."}
          </Empty>
        ) : (
          <EventsTable rows={rows} newIds={liveIds} onSelect={setSelected} caption="Live request stream, newest first" />
        )}
        <div className="flex items-center justify-between border-t border-line px-4 py-3">
          <span className="text-xs text-muted">{formatInt(rows.length)} shown</span>
          <Button disabled={loading || exhausted || !oldest} onClick={() => oldest && void loadOlder(oldest)}>
            {exhausted ? "No older requests" : loading ? "Loading…" : "Load older"}
          </Button>
        </div>
      </Panel>

      <EventDialog event={selected} onClose={() => setSelected(null)} />
    </>
  );
}
