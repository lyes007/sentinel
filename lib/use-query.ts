"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface QueryState<T> {
  data: T | undefined;
  error: string | null;
  /** True while a request is in flight; `data` keeps the previous result meanwhile. */
  loading: boolean;
  reload: () => void;
}

type Settled<T> = { key: string; data?: T; error: string | null };

/**
 * Minimal client-side query hook: re-runs when `deps` change, every
 * `intervalMs` (if given, only while the tab is visible) and on reload().
 * `deps` must be primitives. Responses for an outdated key are dropped, and
 * `loading` is derived (settled key != requested key), so the effect never
 * sets state synchronously.
 */
export function useQuery<T>(
  fn: () => Promise<T>,
  deps: readonly (string | number | boolean | null | undefined)[],
  intervalMs?: number,
): QueryState<T> {
  const [nonce, setNonce] = useState(0);
  const [settled, setSettled] = useState<Settled<T>>({ key: "", error: null });
  const [lastData, setLastData] = useState<T>();
  const fnRef = useRef(fn);
  const key = JSON.stringify([...deps, nonce]);

  useEffect(() => {
    fnRef.current = fn;
  });

  useEffect(() => {
    let current = true;
    fnRef.current().then(
      (data) => {
        if (!current) return;
        setLastData(data);
        setSettled({ key, data, error: null });
      },
      (err: unknown) => {
        if (!current) return;
        setSettled({ key, error: err instanceof Error ? err.message : "Request failed" });
      },
    );
    return () => {
      current = false;
    };
  }, [key]);

  useEffect(() => {
    if (!intervalMs) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") setNonce((n) => n + 1);
    }, intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const loading = settled.key !== key;
  return { data: lastData, error: loading ? null : settled.error, loading, reload };
}
