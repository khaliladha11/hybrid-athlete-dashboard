/**
 * Program untuk konsumen (1.4.0, docs/PROGRAM-SETUP.md §4.2). Murni.
 *
 * - `buildPlan`: pengaturan tersimpan → program + sesi, memakai hari pilihan (`days`) lewat `applyDayPrefs` dan
 *   hari ST pilihan lewat `planSessions(stDays)`. Tanpa `days` hasilnya identik dengan alur lama.
 * - `visibleSessions`: program yang tidak aktif diperlakukan seperti tanpa program. Yang tersisa hanya riwayat
 *   sampai jeda (seperti arsip 0.13.3); minggu yang dijeda tidak dihitung (Q3). Profil, Gita, kirim minggu,
 *   kalender mendatang, dan target Insight membaca hasil ini.
 */
import type { Locale } from "@/lib/i18n/locale";
import { buildProgram, parseGoal, type Program } from "@/lib/program";
import type { AthleteProfile } from "@/lib/profile";
import { applyDayPrefs, placeSessions, type DayPrefs } from "./day-prefs";
import { planSessions, type PlannedSession } from "./sessions";
import type { ProgramOverride, ProgramPause, ProgramSettings } from "./settings";
import { programShape } from "./timeline";

export interface PlanSource {
  id: string;
  race: ProgramSettings["race"];
  goal: string;
  startDate: string;
  raceDate: string;
  runsPerWeek: ProgramSettings["runsPerWeek"];
  days?: DayPrefs;
  activeFrom?: string;
  overrides: ProgramOverride[];
}

/** Program + sesi rencana dari pengaturan; `null` bila target tidak sah atau rentang tidak bisa disusun. */
export function buildPlan(src: PlanSource, baseLongRunKm: number | undefined, profile: AthleteProfile, locale: Locale): { program: Program; sessions: PlannedSession[] } | null {
  const goalSec = parseGoal(src.goal);
  const shape = programShape(src.race, src.startDate, src.raceDate);
  if (!goalSec || !shape) return null;
  const built = buildProgram(
    {
      race: src.race,
      goalSec,
      startDate: src.startDate,
      runsPerWeek: src.runsPerWeek,
      currentLongRunKm: baseLongRunKm,
      weeks: shape.mainWeeks,
      preBaseWeeks: shape.preBaseWeeks,
      rawLongestKm: baseLongRunKm,
      raceDate: src.raceDate,
    },
    profile,
    locale,
  );
  const placement = src.days ? placeSessions(src.days) : null;
  const program = applyDayPrefs(built, placement);
  const stDays = placement ? { lower: placement.stLower, upper: placement.stUpper } : undefined;
  return { program, sessions: planSessions(program, src.id, src.overrides, src.activeFrom, locale, stDays) };
}

type Visible = Pick<ProgramSettings, "status" | "pauses" | "endedAt" | "raceDate" | "startDate">;

/** Tanggal mulai sesi yang tidak lagi tampil (riwayat berhenti di sini); `null` = semua sesi tampil. */
export function historyCutoff(p: Visible, today: string): string | null {
  if (p.endedAt) return p.endedAt;
  // Status tersimpan, bukan turunan: program yang tidak aktif tetap tanpa riwayat setelah Hari H-nya lewat.
  if ((p.status ?? "aktif") === "aktif") return null;
  // Nonaktif / diarsipkan: riwayat sampai jeda terakhir; tidak pernah aktif (tanpa jeda) = tanpa riwayat.
  const last = (p.pauses ?? []).map((x) => x.from).sort().at(-1);
  return last ?? p.startDate;
}

const inPause = (date: string, pauses: ProgramPause[] = []) => pauses.some((x) => x.to !== undefined && date >= x.from && date < x.to);

/** Sesi yang dibaca konsumen: tanpa minggu jeda, dan untuk program tidak aktif hanya riwayat sebelum jeda. */
export function visibleSessions(sessions: PlannedSession[], p: Visible, today: string): PlannedSession[] {
  const cut = historyCutoff(p, today);
  return sessions.filter((s) => !inPause(s.plannedDate, p.pauses) && (cut === null || s.plannedDate < cut));
}

/** Id program dari id sesi `{programId}:{minggu}:{hari}:{jenis}`. */
export const programOfSession = (sessionId: string) => sessionId.split(":").slice(0, -3).join(":");

/**
 * Isian generator dari sesi program masih berlaku: program sumbernya adalah program aktif. Tanpa id sesi (tautan
 * lama) dianggap berlaku. Program nonaktif/diarsipkan/selesai → generator dibuka seperti biasa.
 */
export function prefillLive(sessionId: string | undefined, activeId: string | null): boolean {
  if (!sessionId) return true;
  return activeId !== null && programOfSession(sessionId) === activeId;
}
