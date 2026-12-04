"use client";

import { parseOnboardingState, restoredState } from "@/lib/onboarding";
import { PREF_KEYS } from "@/lib/preference-keys";
import { readStored, writeStored } from "@/lib/preferences";
import { restoreFromServer } from "@/lib/sync/client";

/**
 * Pulihkan data dari server lalu tandai perangkat selesai onboarding (1.4.1). Mengembalikan false bila sinkron
 * tidak berhasil: perangkat TIDAK ditandai selesai supaya pengguna tidak melompat ke aplikasi tanpa data.
 */
export async function restoreAndFinish(): Promise<boolean> {
  const t0 = Date.now() - 1000;
  const meta = await restoreFromServer();
  if (!meta.lastSyncAt || Date.parse(meta.lastSyncAt) < t0) return false;
  const st = parseOnboardingState(readStored(PREF_KEYS.onboarding) ?? "");
  if (!st?.completedAt) writeStored(PREF_KEYS.onboarding, JSON.stringify(restoredState(st, new Date().toISOString())));
  writeStored(PREF_KEYS.restoredNotice, "1");
  return true;
}
