"use client";

import { useCallback, useEffect, useState } from "react";
import { probeServer } from "@/lib/sync/client";
import type { ProbeResult } from "@/lib/sync/probe";

/**
 * Bertanya ke server sinkron (read-only) saat dibuka, tiap `trigger` berubah, dan saat tab kembali terlihat (1.4.1).
 * `null` = belum ada jawaban. Tanpa sinkron aktif tidak bertanya sama sekali.
 */
export function useServerProbe(enabled: boolean, trigger?: unknown): { result: ProbeResult | null; retry: () => void } {
  const [result, setResult] = useState<ProbeResult | null>(null);
  const run = useCallback(() => {
    let alive = true;
    void probeServer().then((r) => alive && setResult(r));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!enabled) return;
    const stop = run();
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, trigger, run]);
  const retry = useCallback(() => {
    setResult(null);
    run();
  }, [run]);
  return { result: enabled ? result : null, retry };
}
