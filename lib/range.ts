/*
 * Time-range presets. Each bucket keeps the timeline between 24 and 96 points,
 * well inside dashboard_analytics() limits (<= 90 days, <= 2000 buckets).
 */
export type RangeKey = "1h" | "24h" | "7d" | "30d";

export interface RangePreset {
  key: RangeKey;
  label: string;
  ms: number;
  bucket: string; // Postgres interval passed to dashboard_analytics
  bucketLabel: string;
  longRange: boolean;
}

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export const RANGES: RangePreset[] = [
  { key: "1h", label: "Last hour", ms: HOUR, bucket: "2 minutes", bucketLabel: "2-minute", longRange: false },
  { key: "24h", label: "Last 24 hours", ms: DAY, bucket: "30 minutes", bucketLabel: "30-minute", longRange: false },
  { key: "7d", label: "Last 7 days", ms: 7 * DAY, bucket: "4 hours", bucketLabel: "4-hour", longRange: true },
  { key: "30d", label: "Last 30 days", ms: 30 * DAY, bucket: "12 hours", bucketLabel: "12-hour", longRange: true },
];

export function getRange(key: RangeKey): RangePreset {
  return RANGES.find((r) => r.key === key) ?? RANGES[1];
}

/**
 * [from, to) aligned to the bucket size so bucket boundaries are stable
 * between refreshes (the last bucket is the one in progress).
 */
export function rangeWindow(preset: RangePreset, now = Date.now()): { from: Date; to: Date } {
  const step = bucketMs(preset.bucket);
  const to = new Date(Math.ceil((now + 1) / step) * step);
  const from = new Date(to.getTime() - Math.ceil(preset.ms / step) * step);
  return { from, to };
}

function bucketMs(bucket: string): number {
  const [n, unit] = bucket.split(" ");
  const v = Number(n);
  if (unit.startsWith("minute")) return v * MIN;
  if (unit.startsWith("hour")) return v * HOUR;
  return v * DAY;
}
