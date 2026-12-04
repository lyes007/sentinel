"use client";

import { useMemo } from "react";
import { fetchAnalytics, fetchRecentEvents } from "@/lib/queries";
import { rangeWindow } from "@/lib/range";
import type { EventRow } from "@/lib/types";
import { useQuery } from "@/lib/use-query";
import { useRange } from "./range-provider";
import { useRealtime, useThrottledVersion } from "./realtime-provider";

/** Aggregates for the selected range; refetched on new traffic (throttled) and every minute. */
export function useAnalytics() {
  const { range } = useRange();
  const version = useThrottledVersion();
  return useQuery(
    () => {
      const { from, to } = rangeWindow(range);
      return fetchAnalytics(from, to, range.bucket);
    },
    [range.key, version],
    60_000,
  );
}

/**
 * Latest events: an initial page from the database, with Realtime arrivals
 * merged in front (deduplicated, newest first).
 */
export function useLatestEvents(limit: number) {
  const { liveEvents } = useRealtime();
  const initial = useQuery(() => fetchRecentEvents(limit), [limit]);

  const rows = useMemo(() => {
    const seen = new Set<string>();
    const merged: EventRow[] = [];
    for (const e of [...liveEvents, ...(initial.data ?? [])]) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      merged.push(e);
    }
    merged.sort((a, b) => b.observed_at.localeCompare(a.observed_at));
    return merged.slice(0, limit);
  }, [liveEvents, initial.data, limit]);

  const liveIds = useMemo(() => new Set(liveEvents.map((e) => e.id)), [liveEvents]);
  return { rows, liveIds, error: initial.error, loading: initial.loading && !initial.data, reload: initial.reload };
}
