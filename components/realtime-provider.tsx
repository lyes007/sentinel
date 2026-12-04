"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { fetchEventByPrediction } from "@/lib/queries";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import type { EventRow } from "@/lib/types";

export type LiveStatus = "connecting" | "live" | "disconnected" | "unconfigured";

interface RealtimeState {
  status: LiveStatus;
  /** Events received over Realtime since the page loaded, newest first. */
  liveEvents: EventRow[];
  /** Increments on every new prediction or alert; pages use it to refetch aggregates. */
  version: number;
  /** When the channel last changed state (for the status page). */
  statusSince: number | null;
  lastMessageAt: number | null;
}

const RealtimeContext = createContext<RealtimeState | null>(null);

const KEEP = 200;

/*
 * One Realtime channel for the whole app. It listens to INSERTs on
 * predictions (one per classified request) and security_alerts, then reads
 * the joined row from v_events, so every view shows the same shape of data.
 * Realtime respects RLS: the anon role receives only rows it may SELECT.
 */
export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<LiveStatus>(supabaseConfigured ? "connecting" : "unconfigured");
  const [statusSince, setStatusSince] = useState<number | null>(null);
  const [liveEvents, setLiveEvents] = useState<EventRow[]>([]);
  const [version, setVersion] = useState(0);
  const [lastMessageAt, setLastMessageAt] = useState<number | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const statusRef = useRef(status);
  const updateStatus = useCallback((next: LiveStatus) => {
    if (statusRef.current === next) return;
    statusRef.current = next;
    setStatus(next);
    setStatusSince(Date.now());
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;
    const supabase = getSupabase();

    const channel = supabase
      .channel("sentinel-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "predictions" }, async (payload) => {
        setLastMessageAt(Date.now());
        const predictionId = (payload.new as { id?: string }).id;
        if (!predictionId) return;
        try {
          const row = await fetchEventByPrediction(predictionId);
          if (row) {
            setLiveEvents((prev) => (prev.some((e) => e.id === row.id) ? prev : [row, ...prev].slice(0, KEEP)));
          }
        } catch {
          // The aggregate refetch below still picks the event up.
        }
        setVersion((v) => v + 1);
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "security_alerts" }, () => {
        setLastMessageAt(Date.now());
        setVersion((v) => v + 1);
      })
      .subscribe((state) => {
        if (state === "SUBSCRIBED") updateStatus("live");
        else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") updateStatus("disconnected");
      });
    channelRef.current = channel;

    return () => {
      channelRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [updateStatus]);

  const value = useMemo(
    () => ({ status, liveEvents, version, statusSince, lastMessageAt }),
    [status, liveEvents, version, statusSince, lastMessageAt],
  );
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime(): RealtimeState {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error("useRealtime must be used inside <RealtimeProvider>");
  return ctx;
}

/**
 * The Realtime version, throttled: at most one change per `ms`, so a burst of
 * traffic triggers one aggregate refetch instead of one per request.
 */
export function useThrottledVersion(ms = 4000): number {
  const { version } = useRealtime();
  const [throttled, setThrottled] = useState(version);
  const last = useRef(0);

  useEffect(() => {
    if (version === throttled) return;
    const wait = Math.max(0, last.current + ms - Date.now());
    const t = setTimeout(() => {
      last.current = Date.now();
      setThrottled(version);
    }, wait);
    return () => clearTimeout(t);
  }, [version, throttled, ms]);

  return throttled;
}
