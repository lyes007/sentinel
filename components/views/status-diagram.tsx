"use client";

import { formatMs } from "@/lib/format";

export type Level = "ok" | "warn" | "down" | "pending";

export interface Check {
  id: string;
  name: string;
  level: Level;
  summary: string;
  detail?: string;
  latencyMs?: number;
}

export const LEVEL: Record<Level, { icon: string; text: string; cls: string }> = {
  ok: { icon: "✓", text: "Operational", cls: "text-good" },
  warn: { icon: "!", text: "Degraded", cls: "text-warning" },
  down: { icon: "✕", text: "Down", cls: "text-critical" },
  pending: { icon: "…", text: "Checking", cls: "text-muted" },
};

const RANK: Record<Level, number> = { ok: 0, pending: 1, warn: 2, down: 3 };

export function worstOf(levels: Level[]): Level {
  return levels.reduce<Level>((w, l) => (RANK[l] > RANK[w] ? l : w), "ok");
}

const STROKE: Record<Level, string> = {
  ok: "var(--color-good)",
  warn: "var(--color-warning)",
  down: "var(--color-critical)",
  pending: "var(--color-axis)",
};

const BORDER: Record<Level, string> = {
  ok: "border-good/50",
  warn: "border-warning/60",
  down: "border-critical/70",
  pending: "border-line",
};

/* Canvas geometry (px). Four platform columns, two rows of services. */
const NODE_W = 192;
const NODE_H = 104;
const COL = [0, 1, 2, 3].map((i) => 17 + i * 290);
const W = COL[3] + NODE_W + 18;
const H = 380;
const ROW = [72, 248];

interface NodeSpec {
  id: string;
  name: string;
  role: string;
  col: number;
  row: number;
  level: Level;
  summary: string;
  latencyMs?: number;
}

interface EdgeSpec {
  id: string;
  from: string;
  to: string;
  what: string;
  /** SVG polyline points, arrow at the last point. */
  points: [number, number][];
  /** Where the status chip sits. */
  chip: [number, number];
  level: Level;
  chipText: string;
}

interface ZoneSpec {
  name: string;
  host: string;
  col: number;
  rows: number;
  nodes: string[];
}

function cx(col: number) {
  return COL[col] + NODE_W / 2;
}
function cy(row: number) {
  return ROW[row] + NODE_H / 2;
}

/** Builds the diagram from the same checks the table shows; nothing here is hard-coded state. */
function buildModel(get: (id: string) => Check) {
  const api = get("api");
  const model = get("model");
  const registry = get("registry");
  const apiDb = get("api-db");
  const dashDb = get("dash-db");
  const ingestion = get("ingestion");
  const freshness = get("freshness");
  const realtime = get("realtime");

  const nodes: NodeSpec[] = [
    {
      id: "minishop",
      name: "MiniShop",
      role: "Store · Next.js agent",
      col: 0,
      row: 0,
      level: freshness.level,
      summary: freshness.summary,
    },
    {
      id: "api",
      name: "Sentinel API",
      role: "FastAPI · Docker",
      col: 1,
      row: 0,
      level: api.level,
      summary: api.summary,
      latencyMs: api.latencyMs,
    },
    {
      id: "model",
      name: "Detection model",
      role: "HistGradientBoosting",
      col: 1,
      row: 1,
      level: worstOf([model.level, registry.level]),
      summary: registry.level === "ok" && model.level === "ok" ? registry.summary : model.level !== "ok" ? `Model: ${model.summary}` : registry.summary,
    },
    {
      id: "db",
      name: "PostgreSQL",
      role: "Events · predictions · alerts",
      col: 2,
      row: 0,
      level: worstOf([apiDb.level, dashDb.level]),
      summary: dashDb.level === "down" ? dashDb.summary : apiDb.level === "down" ? "API cannot reach it" : "Reachable from API and dashboard",
      latencyMs: dashDb.latencyMs,
    },
    {
      id: "realtime",
      name: "Realtime",
      role: "Change stream",
      col: 2,
      row: 1,
      level: realtime.level,
      summary: realtime.summary,
    },
    {
      id: "dashboard",
      name: "Sentinel dashboard",
      role: "Next.js · read-only",
      col: 3,
      row: 0,
      level: "ok",
      summary: "You are viewing it",
    },
  ];

  const top = ROW[0];
  const edges: EdgeSpec[] = [
    {
      id: "ingest",
      from: "MiniShop",
      to: "Sentinel API",
      what: "signed request events (HMAC)",
      points: [
        [COL[0] + NODE_W, cy(0)],
        [COL[1], cy(0)],
      ],
      chip: [(COL[0] + NODE_W + COL[1]) / 2, cy(0)],
      level: worstOf([ingestion.level, freshness.level]),
      chipText: ingestion.level === "down" ? "no secret" : freshness.level === "ok" ? "events" : freshness.level === "warn" ? "idle" : LEVEL[freshness.level].text.toLowerCase(),
    },
    {
      id: "score",
      from: "Sentinel API",
      to: "Detection model",
      what: "scores each request in process",
      points: [
        [cx(1), ROW[0] + NODE_H],
        [cx(1), ROW[1]],
      ],
      chip: [cx(1), (ROW[0] + NODE_H + ROW[1]) / 2],
      level: model.level,
      chipText: model.level === "ok" ? "loaded" : LEVEL[model.level].text.toLowerCase(),
    },
    {
      id: "write",
      from: "Sentinel API",
      to: "PostgreSQL",
      what: "writes events, predictions and alerts",
      points: [
        [COL[1] + NODE_W, cy(0)],
        [COL[2], cy(0)],
      ],
      chip: [(COL[1] + NODE_W + COL[2]) / 2, cy(0)],
      level: apiDb.level,
      chipText: apiDb.level === "ok" ? "writes" : LEVEL[apiDb.level].text.toLowerCase(),
    },
    {
      id: "changes",
      from: "PostgreSQL",
      to: "Realtime",
      what: "publishes new rows",
      points: [
        [cx(2), ROW[0] + NODE_H],
        [cx(2), ROW[1]],
      ],
      chip: [cx(2), (ROW[0] + NODE_H + ROW[1]) / 2],
      level: realtime.level,
      chipText: realtime.level === "ok" ? "publishing" : LEVEL[realtime.level].text.toLowerCase(),
    },
    {
      id: "push",
      from: "Realtime",
      to: "Sentinel dashboard",
      what: "pushes new rows over a websocket",
      points: [
        [COL[2] + NODE_W, cy(1)],
        [cx(3), cy(1)],
        [cx(3), ROW[0] + NODE_H],
      ],
      chip: [(COL[2] + NODE_W + cx(3)) / 2, cy(1)],
      level: realtime.level,
      chipText: realtime.level === "ok" ? "live" : realtime.level === "pending" ? "connecting" : "offline",
    },
    {
      id: "read",
      from: "Sentinel dashboard",
      to: "PostgreSQL",
      what: "read-only queries",
      points: [
        [COL[3], cy(0)],
        [COL[2] + NODE_W, cy(0)],
      ],
      chip: [(COL[2] + NODE_W + COL[3]) / 2, cy(0)],
      level: dashDb.level,
      chipText: dashDb.latencyMs != null ? formatMs(dashDb.latencyMs) : LEVEL[dashDb.level].text.toLowerCase(),
    },
    {
      id: "health",
      from: "Sentinel dashboard",
      to: "Sentinel API",
      what: "health checks through the dashboard server",
      // Vertical legs sit near the right edge of each node so they clear the zone labels.
      points: [
        [COL[3] + NODE_W - 24, top],
        [COL[3] + NODE_W - 24, 18],
        [COL[1] + NODE_W - 24, 18],
        [COL[1] + NODE_W - 24, top],
      ],
      chip: [(COL[1] + COL[3]) / 2 + NODE_W - 24, 18],
      level: api.level,
      chipText: api.latencyMs != null ? `health · ${formatMs(api.latencyMs)}` : `health · ${LEVEL[api.level].text.toLowerCase()}`,
    },
  ];

  const zones: ZoneSpec[] = [
    { name: "Vercel", host: "store", col: 0, rows: 1, nodes: ["minishop"] },
    { name: "Railway", host: "API container", col: 1, rows: 2, nodes: ["api", "model"] },
    { name: "Supabase", host: "database", col: 2, rows: 2, nodes: ["db", "realtime"] },
    { name: "Vercel", host: "dashboard", col: 3, rows: 1, nodes: ["dashboard"] },
  ];

  return { nodes, edges, zones };
}

function Arrow({ edge }: { edge: EdgeSpec }) {
  const d = edge.points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  const flowing = edge.level === "ok";
  return (
    <path
      d={d}
      fill="none"
      stroke={STROKE[edge.level]}
      strokeWidth={2}
      strokeLinejoin="round"
      strokeDasharray={edge.level === "ok" ? "6 5" : edge.level === "down" ? "2 5" : "6 5"}
      markerEnd={`url(#arrow-${edge.level})`}
      className={flowing ? "flow-dash" : undefined}
      opacity={edge.level === "pending" ? 0.7 : 1}
    />
  );
}

export function ArchitectureDiagram({ checks }: { checks: Check[] | null }) {
  const byId = new Map((checks ?? []).map((c) => [c.id, c]));
  const readiness = byId.get("ready");
  const get = (id: string): Check =>
    byId.get(id) ??
    (readiness && ["model", "api-db", "ingestion"].includes(id)
      ? { ...readiness, id }
      : { id, name: id, level: "pending", summary: "Checking…" });

  const { nodes, edges, zones } = buildModel(get);
  const nodeLevel = new Map(nodes.map((n) => [n.id, n.level]));

  return (
    <div className="overflow-x-auto">
      <div className="relative mx-auto" style={{ width: W, height: H }}>
        <svg width={W} height={H} className="absolute inset-0" aria-hidden="true">
          <defs>
            {(Object.keys(STROKE) as Level[]).map((l) => (
              <marker
                key={l}
                id={`arrow-${l}`}
                viewBox="0 0 10 10"
                refX="9"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0 0 L10 5 L0 10 Z" fill={STROKE[l]} />
              </marker>
            ))}
          </defs>
          {zones.map((z) => (
            <rect
              key={`${z.name}-${z.col}`}
              x={COL[z.col] - 16}
              y={36}
              width={NODE_W + 32}
              height={z.rows === 2 ? ROW[1] + NODE_H + 16 - 36 : ROW[0] + NODE_H + 16 - 36}
              rx={12}
              fill="var(--color-bg)"
              stroke="var(--color-axis)"
              strokeDasharray="4 4"
            />
          ))}
          {edges.map((e) => (
            <Arrow key={e.id} edge={e} />
          ))}
        </svg>

        {zones.map((z) => {
          const lvl = worstOf(z.nodes.map((id) => nodeLevel.get(id) ?? "pending"));
          return (
            <div
              key={`label-${z.name}-${z.col}`}
              className="absolute flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted"
              style={{ left: COL[z.col] - 6, top: 42 }}
            >
              <span aria-hidden="true" className={`font-bold ${LEVEL[lvl].cls}`}>
                {LEVEL[lvl].icon}
              </span>
              <span className="text-ink">{z.name}</span>
              <span className="normal-case tracking-normal">· {z.host}</span>
            </div>
          );
        })}

        {nodes.map((n) => (
          <div
            key={n.id}
            className={`absolute flex flex-col rounded-lg border-2 bg-panel px-3 py-2 ${BORDER[n.level]}`}
            style={{ left: COL[n.col], top: ROW[n.row], width: NODE_W, height: NODE_H }}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-semibold text-ink-strong">{n.name}</span>
              {n.latencyMs != null && <span className="shrink-0 font-mono text-[11px] text-muted">{formatMs(n.latencyMs)}</span>}
            </div>
            <div className="truncate text-[11px] text-muted">{n.role}</div>
            <div className="mt-1.5 flex items-center gap-1.5 text-xs">
              <span aria-hidden="true" className={`font-bold ${LEVEL[n.level].cls}`}>
                {LEVEL[n.level].icon}
              </span>
              <span className="text-ink">{LEVEL[n.level].text}</span>
            </div>
            <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted" title={n.summary}>
              {n.summary}
            </div>
          </div>
        ))}

        {edges.map((e) => (
          <div
            key={`chip-${e.id}`}
            title={`${e.from} → ${e.to}: ${e.what}`}
            className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-line bg-panel-2 px-2 py-0.5 font-mono text-[10.5px] text-ink"
            style={{ left: e.chip[0], top: e.chip[1] }}
          >
            <span aria-hidden="true" className={`font-bold ${LEVEL[e.level].cls}`}>
              {LEVEL[e.level].icon}
            </span>
            {e.chipText}
            <span className="sr-only">
              {" "}
              {e.from} to {e.to}, {e.what}: {LEVEL[e.level].text}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
