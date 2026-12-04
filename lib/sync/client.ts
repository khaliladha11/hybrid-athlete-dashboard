"use client";

/**
 * Klien sinkron di browser: pemicu (buka, kembali terlihat, online, perubahan lokal dengan jeda 2 detik,
 * tombol manual), meta di localStorage, dan status untuk UI. Logika ada di `engine.ts` (murni).
 */
import { useSyncExternalStore } from "react";
import { onLocalChange, withoutLocalChange } from "@/lib/local-change";
import { PREF_KEYS } from "@/lib/preference-keys";
import { applyTheme, readStored, writeStored } from "@/lib/preferences";
import { baseProfile } from "@/lib/profile";
import { prStore } from "@/lib/pr-store";
import { stSessionStore } from "@/lib/st-session-store";
import { checkinStore } from "@/lib/checkin-store";
import { trainingLog } from "@/lib/training-log";
import { todayWib } from "@/lib/date";
import { parseProgramSettings } from "@/lib/program/settings";
import { switchNotice } from "@/lib/program/status";
import { emptyMeta, markDirty, syncOnce, type GetResponse, type PostResult, type SyncIO, type SyncMeta } from "./engine";
import { localFromParts, partsFromLocal, PART_NAMES, type PartData } from "./parts";
import { classifyProbe, type ProbeResult } from "./probe";

export const SYNC_META_KEY = "hybrid-athlete.sync.v1";
export const DEBOUNCE_MS = 2000;

/** Key localStorage yang termasuk data sinkron. */
const SYNCED_KEYS = new Set<string>([PREF_KEYS.settings, PREF_KEYS.program, PREF_KEYS.theme, PREF_KEYS.blockEnabled, PREF_KEYS.lang, PREF_KEYS.onboarding, PREF_KEYS.log, PREF_KEYS.prs, PREF_KEYS.sessions, PREF_KEYS.checkins]);

// ---------- Meta & status (localStorage langsung, tanpa memicu perubahan lokal) ----------

let metaCache: SyncMeta | null = null;
const statusListeners = new Set<() => void>();

function getMeta(): SyncMeta {
  if (metaCache) return metaCache;
  try {
    const raw = JSON.parse(localStorage.getItem(SYNC_META_KEY) ?? "null") as SyncMeta | null;
    metaCache = raw && typeof raw === "object" && raw.parts ? raw : emptyMeta();
  } catch {
    metaCache = emptyMeta();
  }
  return metaCache;
}

function setMeta(m: SyncMeta) {
  metaCache = m;
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(m));
  } catch {
    // Penyimpanan penuh/diblokir: meta hanya di memori sesi ini.
  }
  statusListeners.forEach((l) => l());
}

// ---------- Data perangkat ----------

function readLocal(): PartData {
  return partsFromLocal(
    {
      settings: readStored(PREF_KEYS.settings),
      program: readStored(PREF_KEYS.program),
      theme: readStored(PREF_KEYS.theme),
      blockEnabled: readStored(PREF_KEYS.blockEnabled),
      onboarding: readStored(PREF_KEYS.onboarding),
      lang: readStored(PREF_KEYS.lang),
    },
    trainingLog.all(),
    baseProfile,
    prStore.all(),
    stSessionStore.all(),
    checkinStore.all(),
  );
}

let known: PartData | null = null;

/** Program aktif di perangkat ini dinonaktifkan oleh aktivasi di perangkat lain → simpan notice sekali (1.4.0). */
function noteProgramSwitch(prevRaw: string | null, nextRaw: string | null) {
  const today = todayWib();
  const read = (raw: string | null) => (raw ? parseProgramSettings(raw, today) : null);
  const n = switchNotice(read(prevRaw), read(nextRaw), today);
  if (n) writeStored(PREF_KEYS.programSwitchNotice, JSON.stringify(n));
}

function applyLocal(changes: Partial<PartData>) {
  const before = readLocal();
  const next = { ...before, ...changes };
  const raw = localFromParts(next, baseProfile);
  withoutLocalChange(() => {
    if ("profile" in changes || "settings" in changes) writeStored(PREF_KEYS.settings, raw.settings);
    if ("program" in changes) {
      noteProgramSwitch(before.program, raw.program);
      writeStored(PREF_KEYS.program, raw.program);
    }
    if ("onboarding" in changes) writeStored(PREF_KEYS.onboarding, raw.onboarding);
    if ("preferences" in changes) {
      writeStored(PREF_KEYS.theme, raw.theme);
      writeStored(PREF_KEYS.blockEnabled, raw.blockEnabled);
      // Bahasa: LocaleProvider memantau kunci ini, lalu memperbarui cookie dan merender ulang.
      writeStored(PREF_KEYS.lang, raw.lang ?? null);
      applyTheme(next.preferences.theme ?? "system");
    }
    if (changes.log) trainingLog.replaceAll(changes.log);
    if (changes.prs) prStore.replaceAll(changes.prs);
    if (changes.sessions) stSessionStore.replaceAll(changes.sessions);
    if (changes.checkins) checkinStore.replaceAll(changes.checkins);
  });
  known = readLocal();
}

// ---------- Jaringan ----------

async function getParts(): Promise<GetResponse> {
  const res = await fetch("/api/sync", { cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as GetResponse;
}

async function postParts(writes: Parameters<SyncIO["post"]>[0]): Promise<PostResult[]> {
  const res = await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ writes }), cache: "no-store" });
  if (!res.ok) throw new Error(String(res.status));
  const body = (await res.json()) as { results?: PostResult[] };
  if (!Array.isArray(body.results)) throw new Error("invalid");
  return body.results;
}

const io: SyncIO = { get: getParts, post: postParts, readLocal, applyLocal, getMeta, setMeta, now: () => new Date().toISOString() };

// ---------- Penjadwalan ----------

let running: Promise<SyncMeta> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Jalankan sinkron sekarang; bila sedang berjalan, satu putaran lagi dijadwalkan sesudahnya. */
export function syncNow(): Promise<SyncMeta> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (running) {
    again = true;
    return running;
  }
  running = syncOnce(io).finally(() => {
    running = null;
    if (again) {
      again = false;
      void syncNow();
    }
  });
  return running;
}

function scheduleSync() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, DEBOUNCE_MS);
}

function handleLocalChange(key: string) {
  if (!SYNCED_KEYS.has(key)) return;
  const next = readLocal();
  setMeta(markDirty(getMeta(), known ?? next, next, io.now()));
  known = next;
  scheduleSync();
}

let stopFn: (() => void) | null = null;

/** Pasang pemicu sinkron (sekali per halaman). */
export function startSync(): () => void {
  if (stopFn) return stopFn;
  known = readLocal();
  if (getMeta().state === "off") setMeta({ ...getMeta(), state: "ok" });
  const offChange = onLocalChange(handleLocalChange);
  const onVisible = () => {
    if (document.visibilityState === "visible") void syncNow();
  };
  const onOnline = () => void syncNow();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", onOnline);
  void syncNow();
  stopFn = () => {
    offChange();
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", onOnline);
    if (timer) clearTimeout(timer);
    stopFn = null;
  };
  return stopFn;
}

/** Sinkron tidak aktif di deploy ini (tanpa sandi atau database). */
export function markSyncOff() {
  if (getMeta().state !== "off") setMeta({ ...getMeta(), state: "off" });
}

const EMPTY_STATUS: SyncMeta = { parts: {}, state: "off" };

export function useSyncStatus(): SyncMeta {
  return useSyncExternalStore(
    (l) => {
      statusListeners.add(l);
      const onStorage = (e: StorageEvent) => {
        if (e.key === SYNC_META_KEY) {
          metaCache = null;
          l();
        }
      };
      window.addEventListener("storage", onStorage);
      return () => {
        statusListeners.delete(l);
        window.removeEventListener("storage", onStorage);
      };
    },
    getMeta,
    () => EMPTY_STATUS,
  );
}

// ---------- Perangkat baru (1.4.1) ----------

/**
 * Tarik data server ke perangkat ini sebagai pemulihan sengaja (perangkat belum mapan baru boleh menarik lewat sini).
 * Menunggu sinkron yang sedang berjalan supaya dua putaran tidak saling menimpa.
 */
export async function restoreFromServer(): Promise<SyncMeta> {
  if (timer) {
    clearTimeout(timer);
    timer = null;
  }
  if (running) await running.catch(() => {});
  if (getMeta().state === "off") setMeta({ ...getMeta(), state: "ok" });
  const p = syncOnce(io, { restore: true }).finally(() => {
    if (running === p) running = null;
  });
  running = p;
  return p;
}

/** Tanya server tanpa menerapkan atau menulis apa pun. Batas waktu 4 detik; gagal = "unreachable". */
export async function probeServer(): Promise<ProbeResult> {
  const ctl = new AbortController();
  const timeout = setTimeout(() => ctl.abort(), 4000);
  try {
    const res = await fetch("/api/sync", { cache: "no-store", signal: ctl.signal });
    if (!res.ok) return "unreachable";
    return classifyProbe(await res.json());
  } catch {
    return "unreachable";
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Ganti data di server dengan data perangkat ini (server mengambil snapshot dulu). `onboarding` menggantikan
 * state lokal di payload supaya server menerima onboarding yang selesai. Berhasil → perangkat mengadopsi hasilnya.
 */
export async function replaceServer(onboarding: PartData["onboarding"]): Promise<boolean> {
  const local = readLocal();
  const parts = Object.fromEntries(PART_NAMES.map((p) => [p, p === "onboarding" ? onboarding : local[p]]));
  try {
    const res = await fetch("/api/sync/replace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ parts }), cache: "no-store" });
    if (!res.ok) return false;
  } catch {
    return false;
  }
  return !!(await restoreFromServer()).lastSyncAt;
}
