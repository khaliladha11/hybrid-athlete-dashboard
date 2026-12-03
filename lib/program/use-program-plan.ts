"use client";

/**
 * Program di perangkat + aktivitas dari server → sesi rencana & kepatuhan (docs/PROGRAM-HIDUP.md D3).
 * Halaman mengirim aktivitas yang sudah diambil server; bila program butuh data lebih lama (mulai program
 * − 30 hari untuk dasar long run), sisanya diambil sekali lewat `/api/activities`. Kepatuhan dihitung di client
 * dengan modul murni; API key tidak pernah keluar dari server.
 *
 * 1.4.0: program yang tidak aktif (nonaktif, diarsipkan, diakhiri) dibaca seperti tanpa program: `active` false dan
 * `sessions` hanya riwayat sampai jeda (`visibleSessions`). Program lain (`others`) ikut sebagai riwayat seperti arsip.
 */
import { useEffect, useMemo, useState } from "react";
import { addDays } from "@/lib/date";
import type { Activity, IntervalsError } from "@/lib/intervals/types";
import { PREF_KEYS } from "@/lib/preference-keys";
import { useStoredString } from "@/lib/preferences";
import { useLocale } from "@/lib/i18n/client";
import type { Program } from "@/lib/program";
import { useResolvedProfile } from "@/lib/settings-store";
import { useStSessions } from "@/lib/st-session-store";
import { useTrainingLog } from "@/lib/training-log";
import { evaluateCompliance, type SessionResult } from "./compliance";
import type { PlannedSession } from "./sessions";
import { buildPlan, historyCutoff, visibleSessions } from "./consumer";
import { statusOf, type ProgramStatus } from "./status";
import {
  baseLongRunKm,
  createProgram,
  isProgramActive,
  mergeOverrides,
  parseProgramSettings,
  programDataOldest,
  programIdOf,
  serializeProgramSettings,
  type ArchivedProgram,
  type ProgramDraft,
  type ProgramOverride,
  type ProgramSettings,
} from "./settings";

type Fetched = { ok: true; data: Activity[] } | { ok: false; error: IntervalsError };
const cache = new Map<string, Promise<Fetched>>();

function fetchSince(oldest: string): Promise<Fetched> {
  const hit = cache.get(oldest);
  if (hit) return hit;
  const p = fetch(`/api/activities?oldest=${oldest}`, { cache: "no-store" })
    .then((r) => r.json() as Promise<Fetched>)
    .catch((): Fetched => ({ ok: false, error: { code: "NETWORK", detail: "offline", title: "Tidak bisa terhubung", message: "Periksa koneksi lalu muat ulang halaman." } }));
  cache.set(oldest, p);
  // Gagal tidak disimpan supaya bisa dicoba lagi saat halaman dibuka ulang.
  void p.then((r) => !r.ok && cache.delete(oldest));
  return p;
}

export interface ProgramPlan {
  /** Pengaturan program pernah disimpan di perangkat ini (bukan pratinjau default). */
  saved: boolean;
  settings: ProgramSettings;
  /** Simpan perubahan pengaturan (override ikut dipertahankan). */
  save: (patch: Partial<ProgramSettings>) => void;
  /** Lewati satu sesi (0.13.2; sejak 0.14.3 hanya lewati); digabung per sesi, keputusan terbaru menang. */
  decide: (o: Pick<ProgramOverride, "sessionId" | "action">) => void;
  /** "Buat program" (0.13.3): program lama yang punya riwayat diarsipkan. */
  create: (draft: ProgramDraft) => void;
  /** Ganti seluruh pengaturan (aksi daftar program 1.4.0: aktifkan, nonaktifkan, arsipkan, program baru). */
  replace: (next: ProgramSettings) => void;
  /**
   * Riwayat: arsip lama 0.13.3 (`legacy`) dan program lain 1.4.0 (`other`), hanya sesi sebelum program itu berhenti;
   * statusnya ada di `results`.
   */
  archived: { archive: ArchivedProgram; source: "legacy" | "other"; program: Program; sessions: PlannedSession[]; allSessions: PlannedSession[] }[];
  reset: () => void;
  program: Program | null;
  /** Status program utama (1.4.0); `null` bila belum ada program tersimpan. */
  status: ProgramStatus | null;
  /** Program tersimpan, berstatus aktif, dan hari ini di rentangnya. */
  active: boolean;
  /** Sesi untuk konsumen: program tidak aktif = hanya riwayat sampai jeda. */
  sessions: PlannedSession[];
  /** Semua sesi program utama (untuk melihat rencana lengkap di halaman Program). */
  allSessions: PlannedSession[];
  results: Map<string, SessionResult>;
  activities: Activity[];
  /** Tanggal awal aktivitas yang tersedia (laporan program 1.4.0: sesi sebelumnya tidak bisa dinilai). */
  dataFrom: string;
  baseLongRunKm?: number;
  loading: boolean;
  error?: IntervalsError;
}

export function useProgramPlan({ activities, oldest, today }: { activities: Activity[]; oldest: string; today: string }): ProgramPlan {
  const [raw, setRaw] = useStoredString(PREF_KEYS.program, "");
  const settings = useMemo(() => parseProgramSettings(raw, today), [raw, today]);
  const p = useResolvedProfile();
  const locale = useLocale();
  const log = useTrainingLog();
  const stSessions = useStSessions();
  const saved = !!raw;

  // Data cukup untuk program sekarang dan arsip (dasar long run 30 hari sebelum mulai), maksimal 200 hari.
  const floorDate = addDays(today, -199);
  const wanted = saved ? [settings.startDate, ...settings.archived.map((a) => a.startDate), ...(settings.others ?? []).map((o) => o.startDate)].map(programDataOldest).sort()[0] : null;
  const needOldest = wanted ? (wanted < floorDate ? floorDate : wanted) : null;
  const needFetch = needOldest !== null && needOldest < oldest;
  const [extra, setExtra] = useState<{ key: string; result: Fetched } | null>(null);
  useEffect(() => {
    if (!needFetch || !needOldest) return;
    let alive = true;
    void fetchSince(needOldest).then((result) => alive && setExtra({ key: needOldest, result }));
    return () => {
      alive = false;
    };
  }, [needFetch, needOldest]);
  const fetched = needFetch && extra?.key === needOldest ? extra.result : null;
  const loading = needFetch && !fetched;

  const all = useMemo(() => {
    if (!fetched?.ok) return activities;
    const byId = new Map(activities.map((a) => [a.id, a]));
    for (const a of fetched.data) if (!byId.has(a.id)) byId.set(a.id, a);
    return [...byId.values()].sort((a, b) => (b.startLocal ?? "").localeCompare(a.startLocal ?? ""));
  }, [activities, fetched]);

  // Long run awal: kondisi yang dibekukan saat program dibuat lewat wizard (1.4.0), selain itu dari data.
  const frozen = settings.baseline?.longest30dKm;
  const base = useMemo(() => frozen ?? baseLongRunKm(all, settings.startDate, today), [frozen, all, settings.startDate, today]);
  const main = useMemo(() => buildPlan({ ...settings, id: programIdOf(settings) }, base, p, locale), [settings, base, p, locale]);
  const program = main?.program ?? null;
  const allSessions = useMemo(() => main?.sessions ?? [], [main]);
  const status = saved ? statusOf(settings, today) : null;
  const sessions = useMemo(() => (saved ? visibleSessions(allSessions, settings, today) : allSessions), [saved, allSessions, settings, today]);
  const logDates = useMemo(() => log.map((e) => e.date), [log]);

  // Arsip: dibangun ulang dari pengaturan beku, hanya sesi sebelum program berikutnya berlaku.
  const archived = useMemo(() => {
    const legacy = settings.archived.flatMap((a) => {
      const built = buildPlan(a, a.baseLongRunKm, p, locale);
      return built ? [{ archive: a, source: "legacy" as const, program: built.program, sessions: built.sessions.filter((s) => s.plannedDate < a.endedAt), allSessions: built.sessions.filter((s) => s.plannedDate < a.endedAt) }] : [];
    });
    // Program lain (1.4.0): riwayat sampai jeda; yang belum pernah aktif tidak punya riwayat.
    const others = (settings.others ?? []).flatMap((o) => {
      const cut = historyCutoff(o, today);
      const oBase = baseLongRunKm(all, o.startDate, today);
      const built = buildPlan(o, oBase, p, locale);
      if (!built) return [];
      const archive: ArchivedProgram = {
        id: o.id,
        race: o.race,
        goal: o.goal,
        startDate: o.startDate,
        raceDate: o.raceDate,
        runsPerWeek: o.runsPerWeek,
        overrides: o.overrides,
        endedAt: cut ?? addDays(o.raceDate, 1),
        ...(o.activeFrom ? { activeFrom: o.activeFrom } : {}),
        ...(oBase !== undefined ? { baseLongRunKm: oBase } : {}),
      };
      return [{ archive, source: "other" as const, program: built.program, sessions: visibleSessions(built.sessions, o, today), allSessions: built.sessions }];
    });
    return [...legacy, ...others];
  }, [settings.archived, settings.others, all, today, p, locale]);
  const results = useMemo(() => {
    const m = evaluateCompliance(sessions, all, logDates, today, stSessions);
    // Arsip dinilai terpisah supaya aktivitas program sekarang tidak "dicuri" sesi arsip.
    for (const a of archived) for (const [k, v] of evaluateCompliance(a.sessions, all, logDates, today, stSessions)) m.set(k, v);
    return m;
  }, [sessions, archived, all, logDates, today, stSessions]);

  const save = (patch: Partial<ProgramSettings>) => {
    const next = { ...settings, ...patch };
    // Program baru (jarak / tanggal mulai berganti): override program lama tidak berlaku lagi.
    if (programIdOf(next) !== programIdOf(settings)) next.overrides = [];
    setRaw(serializeProgramSettings(next));
  };

  const decide = (o: Pick<ProgramOverride, "sessionId" | "action">) =>
    save({ overrides: mergeOverrides(settings.overrides, [{ ...o, decidedAt: new Date().toISOString() }]) });

  const active = status === "aktif" && isProgramActive(raw, program, today);
  const create = (draft: ProgramDraft) =>
    setRaw(
      serializeProgramSettings(
        createProgram(saved ? settings : null, draft, { today, active, hasHistory: saved && sessions.some((s) => s.plannedDate < today), baseLongRunKm: base }),
      ),
    );

  return {
    saved,
    settings,
    save,
    decide,
    create,
    archived,
    replace: (next: ProgramSettings) => setRaw(serializeProgramSettings(next)),
    reset: () => setRaw(null),
    program,
    status,
    active,
    sessions,
    allSessions,
    results,
    activities: all,
    dataFrom: fetched?.ok && needOldest ? needOldest : oldest,
    baseLongRunKm: base,
    loading,
    ...(fetched && !fetched.ok ? { error: fetched.error } : {}),
  };
}
