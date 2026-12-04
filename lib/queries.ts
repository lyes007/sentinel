import { getSupabase } from "./supabase";
import type { AlertRow, Analytics, EventRow, ModelRow } from "./types";

/*
 * All reads go through the anon role, which can only SELECT the dashboard
 * views and call dashboard_analytics(). Errors are rethrown with a short
 * message; the UI shows them in place of the data.
 */

export class QueryError extends Error {}

function fail(what: string, error: { message?: string } | null): never {
  throw new QueryError(`${what}: ${error?.message ?? "request failed"}`);
}

export interface EventFilters {
  method?: string;
  label?: string;
  risk?: string;
  status?: string; // exact code, e.g. "404"
  attackTag?: string;
  path?: string; // substring
  from?: string; // ISO
  to?: string; // ISO
}

export const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];
export const LABELS = ["normal", "anomalous"];
export const RISKS = ["low", "medium", "high"];
export const ATTACK_TAGS = ["sqli", "xss", "traversal", "cmd_injection", "other"];

/** Escape LIKE wildcards so user input is matched literally. */
function likeLiteral(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function fetchEvents(
  filters: EventFilters,
  page: { offset: number; limit: number },
): Promise<{ rows: EventRow[]; total: number }> {
  let q = getSupabase()
    .from("v_events")
    .select("*", { count: "exact" })
    .order("observed_at", { ascending: false })
    .range(page.offset, page.offset + page.limit - 1);

  if (filters.method && METHODS.includes(filters.method)) q = q.eq("method", filters.method);
  if (filters.label && LABELS.includes(filters.label)) q = q.eq("predicted_label", filters.label);
  if (filters.risk && RISKS.includes(filters.risk)) q = q.eq("risk_level", filters.risk);
  if (filters.attackTag && ATTACK_TAGS.includes(filters.attackTag)) q = q.eq("attack_tag", filters.attackTag);
  if (filters.status && /^[1-5]\d\d$/.test(filters.status)) q = q.eq("status_code", Number(filters.status));
  const path = filters.path?.trim().slice(0, 100);
  if (path) q = q.ilike("path", `%${likeLiteral(path)}%`);
  if (filters.from) q = q.gte("observed_at", filters.from);
  if (filters.to) q = q.lt("observed_at", filters.to);

  const { data, error, count } = await q;
  if (error) fail("events", error);
  return { rows: (data ?? []) as EventRow[], total: count ?? 0 };
}

/** Latest events, newest first (Live view and overview). */
export async function fetchRecentEvents(limit: number, before?: string): Promise<EventRow[]> {
  let q = getSupabase().from("v_events").select("*").order("observed_at", { ascending: false }).limit(limit);
  if (before) q = q.lt("observed_at", before);
  const { data, error } = await q;
  if (error) fail("events", error);
  return (data ?? []) as EventRow[];
}

export async function fetchEventByPrediction(predictionId: string): Promise<EventRow | null> {
  const { data, error } = await getSupabase()
    .from("v_events")
    .select("*")
    .eq("prediction_id", predictionId)
    .maybeSingle();
  if (error) fail("event", error);
  return (data as EventRow) ?? null;
}

export async function fetchEventById(id: string): Promise<EventRow | null> {
  const { data, error } = await getSupabase().from("v_events").select("*").eq("id", id).maybeSingle();
  if (error) fail("event", error);
  return (data as EventRow) ?? null;
}

export interface AlertFilters {
  severity?: string;
  status?: string;
  attackTag?: string;
}

export async function fetchAlerts(
  filters: AlertFilters,
  page: { offset: number; limit: number },
): Promise<{ rows: AlertRow[]; total: number }> {
  let q = getSupabase()
    .from("v_alerts")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(page.offset, page.offset + page.limit - 1);
  if (filters.severity === "medium" || filters.severity === "high") q = q.eq("severity", filters.severity);
  if (filters.status && ["open", "reviewing", "resolved", "dismissed"].includes(filters.status))
    q = q.eq("status", filters.status);
  if (filters.attackTag && ATTACK_TAGS.includes(filters.attackTag)) q = q.eq("attack_tag", filters.attackTag);
  const { data, error, count } = await q;
  if (error) fail("alerts", error);
  return { rows: (data ?? []) as AlertRow[], total: count ?? 0 };
}

export async function fetchAlertById(id: string): Promise<AlertRow | null> {
  const { data, error } = await getSupabase().from("v_alerts").select("*").eq("id", id).maybeSingle();
  if (error) fail("alert", error);
  return (data as AlertRow) ?? null;
}

export async function fetchAnalytics(from: Date, to: Date, bucket: string): Promise<Analytics> {
  const { data, error } = await getSupabase().rpc("dashboard_analytics", {
    p_from: from.toISOString(),
    p_to: to.toISOString(),
    p_bucket: bucket,
  });
  if (error) fail("analytics", error);
  return data as Analytics;
}

export async function fetchActiveModel(): Promise<ModelRow | null> {
  const { data, error } = await getSupabase().from("model_registry").select("*").eq("is_active", true).maybeSingle();
  if (error) fail("model registry", error);
  return (data as ModelRow) ?? null;
}

/** Cheapest possible round trip, used by the status page. */
export async function pingDatabase(): Promise<number> {
  const started = performance.now();
  const { error } = await getSupabase().from("websites").select("id", { head: true, count: "exact" });
  if (error) fail("database", error);
  return performance.now() - started;
}

export async function fetchLastEventTime(): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from("v_events")
    .select("observed_at")
    .order("observed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) fail("events", error);
  return (data as { observed_at: string } | null)?.observed_at ?? null;
}
