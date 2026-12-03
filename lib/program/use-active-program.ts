"use client";

/** Id program aktif di perangkat ini (1.4.0), untuk generator yang dibuka dari sesi program. */
import { useMemo, useSyncExternalStore } from "react";
import { todayWib } from "@/lib/date";
import { PREF_KEYS } from "@/lib/preference-keys";
import { useStoredString } from "@/lib/preferences";
import { prefillLive } from "./consumer";
import { parseProgramSettings } from "./settings";
import { activeProgramId } from "./status";

const noop = () => () => {};

/** `undefined` selama render server/hidrasi (belum bisa membaca perangkat), `null` bila tidak ada program aktif. */
export function useActiveProgramId(): string | null | undefined {
  const [raw] = useStoredString(PREF_KEYS.program, "");
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  return useMemo(() => {
    if (!hydrated) return undefined;
    if (!raw) return null;
    const today = todayWib();
    return activeProgramId(parseProgramSettings(raw, today), true, today);
  }, [raw, hydrated]);
}

/** Isian dari sesi program hanya bila program sumbernya masih aktif. */
export function useLivePrefill<T extends { sessionId?: string }>(prefill: T | null | undefined): T | null {
  const id = useActiveProgramId();
  if (!prefill) return null;
  if (id === undefined) return prefill;
  return prefillLive(prefill.sessionId, id) ? prefill : null;
}
