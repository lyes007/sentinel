const intFmt = new Intl.NumberFormat("en-US");
const compactFmt = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export function formatInt(n: number | null | undefined): string {
  return n == null ? "–" : intFmt.format(n);
}

/** Stat-tile values: 1,284 / 12.9K / 4.2M. */
export function formatCompact(n: number | null | undefined): string {
  if (n == null) return "–";
  return Math.abs(n) < 10_000 ? intFmt.format(n) : compactFmt.format(n);
}

export function formatPercent(n: number | null | undefined, digits = 1): string {
  return n == null ? "–" : `${n.toFixed(digits)}%`;
}

/** 0..1 ratio shown as a percentage. */
export function formatRatio(n: number | null | undefined, digits = 1): string {
  return n == null ? "–" : `${(n * 100).toFixed(digits)}%`;
}

export function formatMs(n: number | null | undefined): string {
  if (n == null) return "–";
  return n < 10 ? `${n.toFixed(1)} ms` : `${Math.round(n)} ms`;
}

export function formatScore(n: number | null | undefined): string {
  return n == null ? "–" : n.toFixed(3);
}

const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const dayFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" });
const hourFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Local time, with the date only when it isn't today. */
export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "–";
  const d = new Date(iso);
  const sameDay = d.toDateString() === new Date().toDateString();
  return sameDay ? timeFmt.format(d) : dateTimeFmt.format(d);
}

export function formatFullTimestamp(iso: string | null | undefined): string {
  if (!iso) return "–";
  const d = new Date(iso);
  return `${d.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "medium" })} (${d.toISOString()})`;
}

/** Axis tick for a time bucket; days for long ranges, hours otherwise. */
export function formatBucket(iso: string, longRange: boolean): string {
  const d = new Date(iso);
  return longRange ? dayFmt.format(d) : hourFmt.format(d);
}

export function formatBucketFull(iso: string): string {
  return dateTimeFmt.format(new Date(iso));
}

export function formatAge(fromIso: string | null | undefined, now = Date.now()): string {
  if (!fromIso) return "never";
  const s = Math.max(0, Math.round((now - new Date(fromIso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}

export const ATTACK_TAG_LABEL: Record<string, string> = {
  sqli: "SQL injection",
  xss: "Cross-site scripting",
  traversal: "Path traversal",
  cmd_injection: "Command injection",
  other: "Other / unclassified",
};

export function attackTagLabel(tag: string | null | undefined): string {
  return tag ? (ATTACK_TAG_LABEL[tag] ?? tag) : "–";
}

/** path?query for display; the query is already redacted by the agent. */
export function displayUrl(path: string, query: string | null | undefined): string {
  return query ? `${path}?${query}` : path;
}
