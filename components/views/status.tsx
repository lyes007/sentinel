"use client";

import { useRealtime } from "@/components/realtime-provider";
import { Button, PageHeader, Panel } from "@/components/ui";
import { formatAge, formatMs } from "@/lib/format";
import { fetchActiveModel, fetchLastEventTime, pingDatabase } from "@/lib/queries";
import { useQuery } from "@/lib/use-query";

type Level = "ok" | "warn" | "down" | "pending";

interface Check {
  name: string;
  level: Level;
  summary: string;
  detail?: string;
  latencyMs?: number;
}

const LEVEL: Record<Level, { icon: string; text: string; cls: string }> = {
  ok: { icon: "✓", text: "Operational", cls: "text-good" },
  warn: { icon: "!", text: "Degraded", cls: "text-warning" },
  down: { icon: "✕", text: "Down", cls: "text-critical" },
  pending: { icon: "…", text: "Checking", cls: "text-muted" },
};

const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

/** GET through the same-origin rewrite to the Sentinel API (next.config.ts). */
async function apiGet(path: string): Promise<{ status: number; body: unknown; ms: number }> {
  const started = performance.now();
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`/sentinel-api${path}`, { cache: "no-store", signal: ctrl.signal });
    const ms = performance.now() - started;
    let body: unknown = null;
    if ((res.headers.get("content-type") ?? "").includes("application/json")) body = await res.json();
    return { status: res.status, body, ms };
  } finally {
    clearTimeout(t);
  }
}

function errText(e: unknown): string {
  if (e instanceof DOMException && e.name === "AbortError") return "timed out after 8 s";
  return e instanceof Error ? e.message : "request failed";
}

async function runChecks(): Promise<Check[]> {
  const [health, ready, db, lastEvent, registry] = await Promise.allSettled([
    apiGet("/health"),
    apiGet("/health/ready"),
    pingDatabase(),
    fetchLastEventTime(),
    fetchActiveModel(),
  ]);
  const checks: Check[] = [];

  // 1. API liveness
  let apiModel: string | null = null;
  if (health.status === "fulfilled" && health.value.status === 200) {
    apiModel = (health.value.body as { model_version?: string } | null)?.model_version ?? null;
    checks.push({
      name: "Sentinel API",
      level: "ok",
      summary: apiModel ? `Responding · model ${apiModel}` : "Responding",
      latencyMs: health.value.ms,
    });
  } else {
    checks.push({
      name: "Sentinel API",
      level: "down",
      summary:
        health.status === "fulfilled"
          ? health.value.status === 404
            ? "Not reachable: API URL not configured on the dashboard (SENTINEL_API_URL)"
            : `HTTP ${health.value.status}`
          : errText(health.reason),
    });
  }

  // 2. API readiness: model, database and ingestion as the API itself sees them
  if (ready.status === "fulfilled" && ready.value.body && typeof ready.value.body === "object") {
    const body = ready.value.body as { checks?: Record<string, { ok: boolean; detail?: string }> };
    const sub = body.checks ?? {};
    const names: Record<string, string> = {
      model: "Model loaded",
      database: "API → database",
      ingestion: "Ingestion secret configured",
    };
    for (const [key, label] of Object.entries(names)) {
      const c = sub[key];
      checks.push({
        name: label,
        level: !c ? "pending" : c.ok ? "ok" : "down",
        summary: !c ? "not reported" : c.ok ? "Ready" : "Not ready",
        detail: c?.detail,
      });
    }
  } else {
    checks.push({
      name: "API readiness",
      level: "down",
      summary: ready.status === "rejected" ? errText(ready.reason) : `HTTP ${ready.value.status}`,
    });
  }

  // 3. Dashboard → Supabase
  checks.push(
    db.status === "fulfilled"
      ? { name: "Dashboard → database", level: db.value > 1500 ? "warn" : "ok", summary: "Query round trip", latencyMs: db.value }
      : { name: "Dashboard → database", level: "down", summary: errText(db.reason) },
  );

  // 4. Data freshness
  if (lastEvent.status === "fulfilled") {
    const at = lastEvent.value;
    const stale = !at || Date.now() - new Date(at).getTime() > STALE_AFTER_MS;
    checks.push({
      name: "Latest stored event",
      level: stale ? "warn" : "ok",
      summary: at ? `Last request observed ${formatAge(at)}` : "No events stored yet",
      detail: stale ? "No MiniShop traffic in the last 24 hours. The pipeline may be idle or the agent disabled." : undefined,
    });
  } else {
    checks.push({ name: "Latest stored event", level: "down", summary: errText(lastEvent.reason) });
  }

  // 5. Model consistency between the running API and the registry
  if (registry.status === "fulfilled") {
    const reg = registry.value?.version ?? null;
    checks.push({
      name: "Model registry",
      level: !reg ? "warn" : apiModel && apiModel !== reg ? "warn" : "ok",
      summary: !reg
        ? "No active model registered"
        : apiModel && apiModel !== reg
          ? `Registry says ${reg}, API runs ${apiModel}`
          : `Active: ${reg}`,
    });
  } else {
    checks.push({ name: "Model registry", level: "down", summary: errText(registry.reason) });
  }

  return checks;
}

export function StatusView() {
  const realtime = useRealtime();
  const result = useQuery(async () => ({ checks: await runChecks(), at: new Date() }), [], 30_000);
  const checks = result.data?.checks ?? null;
  const checkedAt = result.data?.at ?? null;
  const running = result.loading;
  const refresh = result.reload;

  const realtimeCheck: Check = {
    name: "Realtime channel",
    level:
      realtime.status === "live" ? "ok" : realtime.status === "connecting" ? "pending" : "down",
    summary:
      realtime.status === "live"
        ? realtime.statusSince
          ? `Subscribed since ${new Date(realtime.statusSince).toLocaleTimeString("en-GB")}`
          : "Subscribed"
        : realtime.status === "connecting"
          ? "Connecting…"
          : realtime.status === "unconfigured"
            ? "Supabase is not configured on the dashboard"
            : "Disconnected, retrying automatically",
  };

  const all = checks ? [...checks, realtimeCheck] : null;
  const worst: Level = !all
    ? "pending"
    : all.some((c) => c.level === "down")
      ? "down"
      : all.some((c) => c.level === "warn")
        ? "warn"
        : "ok";
  const overall = {
    ok: "All systems operational",
    warn: "Operational with warnings",
    down: "Some components are down",
    pending: "Checking…",
  }[worst];

  return (
    <>
      <PageHeader
        title="System status"
        description="Live checks run from your browser against the Sentinel API (via this dashboard's server), Supabase and the Realtime channel. Nothing on this page is hard-coded."
        actions={
          <Button onClick={refresh} disabled={running}>
            {running ? "Checking…" : "↻ Run checks"}
          </Button>
        }
      />

      <Panel className="mb-4">
        <div className="flex flex-wrap items-center gap-3" role="status" aria-live="polite">
          <span aria-hidden="true" className={`text-2xl font-bold ${LEVEL[worst].cls}`}>
            {LEVEL[worst].icon}
          </span>
          <span className="text-lg font-medium text-ink-strong">{overall}</span>
          <span className="ml-auto text-xs text-muted">
            {checkedAt ? `Checked at ${checkedAt.toLocaleTimeString("en-GB")} · refreshes every 30 s` : "Running first check…"}
          </span>
        </div>
      </Panel>

      <Panel bodyClassName="">
        <table className="data-table">
          <caption className="sr-only">Component checks</caption>
          <thead>
            <tr>
              <th>Component</th>
              <th>State</th>
              <th>Result</th>
              <th className="right">Latency</th>
            </tr>
          </thead>
          <tbody className={running && checks ? "refetching" : ""}>
            {(all ?? []).map((c) => (
              <tr key={c.name}>
                <td className="text-ink-strong">{c.name}</td>
                <td>
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <span aria-hidden="true" className={`font-bold ${LEVEL[c.level].cls}`}>
                      {LEVEL[c.level].icon}
                    </span>
                    <span className="text-ink">{LEVEL[c.level].text}</span>
                  </span>
                </td>
                <td className="text-xs">
                  <div className="text-ink">{c.summary}</div>
                  {c.detail && <div className="mt-0.5 text-muted">{c.detail}</div>}
                </td>
                <td className="right font-mono text-xs">{c.latencyMs != null ? formatMs(c.latencyMs) : "–"}</td>
              </tr>
            ))}
            {!all && (
              <tr>
                <td colSpan={4} className="text-center text-muted">
                  Running checks…
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Panel>

      <p className="mt-4 max-w-3xl text-xs leading-relaxed text-muted">
        The MiniShop agent is fail-open: if the API is down, MiniShop keeps serving visitors and the events of that
        period are lost rather than delaying the store. API latency includes the hop through this dashboard&apos;s
        server.
      </p>
    </>
  );
}
