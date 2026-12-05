"use client";

import type { LiveStatus } from "./realtime-provider";
import type { Label, Risk } from "@/lib/types";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-mono text-xl font-semibold text-ink-strong">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

export function Panel({
  title,
  subtitle,
  actions,
  children,
  className = "",
  bodyClassName = "p-4",
}: {
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={`min-w-0 rounded-lg border border-line bg-panel ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-4 py-3">
          <div>
            {title && <h2 className="text-sm font-medium text-ink-strong">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function StatTile({
  label,
  value,
  hint,
  hero = false,
}: {
  label: string;
  value: string;
  hint?: React.ReactNode;
  hero?: boolean;
}) {
  return (
    <div className="rounded-lg border border-line bg-panel px-4 py-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`mt-1 font-semibold text-ink-strong ${hero ? "text-5xl" : "text-3xl"}`}>{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

/** Identity dot + text in a text color (the dot carries the series color). */
export function LabelBadge({ label }: { label: Label | null }) {
  if (!label) return <span className="text-muted">unclassified</span>;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        aria-hidden="true"
        className={`inline-block h-2 w-2 rounded-full ${label === "anomalous" ? "bg-anomalous" : "bg-normal"}`}
      />
      <span className={label === "anomalous" ? "text-ink-strong" : "text-ink"}>{label}</span>
    </span>
  );
}

const RISK_STYLE: Record<Risk, { icon: string; cls: string; text: string }> = {
  low: { icon: "✓", cls: "border-good/50 bg-good/10", text: "Low" },
  medium: { icon: "!", cls: "border-warning/60 bg-warning/10", text: "Medium" },
  high: { icon: "✕", cls: "border-critical/70 bg-critical/15", text: "High" },
};

const RISK_ICON_COLOR: Record<Risk, string> = {
  low: "text-good",
  medium: "text-warning",
  high: "text-critical",
};

/** Status color + icon + label: never color alone. */
export function RiskBadge({ risk }: { risk: Risk | null }) {
  if (!risk) return <span className="text-muted">–</span>;
  const s = RISK_STYLE[risk];
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded border px-1.5 py-0.5 font-mono text-[11px] text-ink-strong ${s.cls}`}
    >
      <span aria-hidden="true" className={`font-bold ${RISK_ICON_COLOR[risk]}`}>
        {s.icon}
      </span>
      {s.text}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: "medium" | "high" }) {
  return <RiskBadge risk={severity} />;
}

export function AlertStatusBadge({ status }: { status: string }) {
  const open = status === "open" || status === "reviewing";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[11px] ${
        open ? "border-g3 text-ink-strong" : "border-line text-muted"
      }`}
    >
      <span aria-hidden="true">{open ? "●" : "○"}</span>
      {status}
    </span>
  );
}

export function LiveBadge({ status }: { status: LiveStatus }) {
  const map: Record<LiveStatus, { dot: string; text: string; pulse: boolean }> = {
    live: { dot: "bg-accent", text: "Live", pulse: true },
    connecting: { dot: "bg-warning", text: "Connecting…", pulse: true },
    disconnected: { dot: "bg-critical", text: "Disconnected, retrying", pulse: false },
    unconfigured: { dot: "bg-critical", text: "Not configured", pulse: false },
  };
  const s = map[status];
  return (
    <span
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3 py-1 font-mono text-xs text-ink"
    >
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${s.dot} ${s.pulse ? "pulse" : ""}`} />
      {s.text}
    </span>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-critical/60 bg-critical/10 px-3 py-2 text-sm">
      <span aria-hidden="true" className="font-bold text-critical">
        ✕
      </span>
      <span className="text-ink">{message}</span>
      {onRetry && (
        <button type="button" onClick={onRetry} className="ml-auto rounded border border-line px-2 py-0.5 text-xs hover:bg-panel-2">
          Retry
        </button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-8 text-center text-sm text-muted">{children}</p>;
}

export function Button({
  children,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={`rounded-md border border-line bg-panel px-3 py-1.5 text-xs text-ink transition-colors hover:bg-panel-2 disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

export function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-line bg-panel px-2 py-1.5 font-mono text-xs text-ink"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Toggle between the chart and its table twin. */
export function ViewToggle({ table, onChange }: { table: boolean; onChange: (table: boolean) => void }) {
  return (
    <div role="group" aria-label="Display" className="inline-flex rounded border border-line text-[11px]">
      <button
        type="button"
        aria-pressed={!table}
        onClick={() => onChange(false)}
        className={`px-2 py-0.5 ${!table ? "bg-panel-2 text-ink-strong" : "text-muted"}`}
      >
        Chart
      </button>
      <button
        type="button"
        aria-pressed={table}
        onClick={() => onChange(true)}
        className={`px-2 py-0.5 ${table ? "bg-panel-2 text-ink-strong" : "text-muted"}`}
      >
        Table
      </button>
    </div>
  );
}
