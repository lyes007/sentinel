"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { getRange, RANGES, type RangeKey, type RangePreset } from "@/lib/range";

interface RangeState {
  range: RangePreset;
  setRange: (key: RangeKey) => void;
}

const RangeContext = createContext<RangeState | null>(null);

/** The selected time range is shared by Overview and Analytics so their numbers agree. */
export function RangeProvider({ children }: { children: React.ReactNode }) {
  const [key, setKey] = useState<RangeKey>("24h");
  const value = useMemo(() => ({ range: getRange(key), setRange: setKey }), [key]);
  return <RangeContext.Provider value={value}>{children}</RangeContext.Provider>;
}

export function useRange(): RangeState {
  const ctx = useContext(RangeContext);
  if (!ctx) throw new Error("useRange must be used inside <RangeProvider>");
  return ctx;
}

/** Filter row control: presets only (the analytics RPC is capped at 90 days). */
export function RangePicker() {
  const { range, setRange } = useRange();
  return (
    <div role="radiogroup" aria-label="Time range" className="inline-flex rounded-md border border-line bg-panel p-0.5">
      {RANGES.map((r) => {
        const active = r.key === range.key;
        return (
          <button
            key={r.key}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setRange(r.key)}
            className={`rounded px-3 py-1 font-mono text-xs transition-colors ${
              active ? "bg-g4 text-ink-strong" : "text-muted hover:bg-panel-2 hover:text-ink"
            }`}
          >
            {active && <span aria-hidden="true">✓ </span>}
            {r.label}
          </button>
        );
      })}
    </div>
  );
}
