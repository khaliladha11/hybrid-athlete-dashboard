/**
 * Hari disarankan dari wizard (1.4.0, docs/PROGRAM-SETUP.md §4.1 langkah 3). Murni.
 *
 * Ini **pemetaan**, bukan aturan latihan baru: `buildProgram` tetap menyusun minggu yang sama (isi, jarak, fase);
 * modul ini hanya memindahkan sesi ke hari yang dipilih atlet. Di model mingguan 0.14.3 hari itu hanya hari
 * disarankan; sesi tetap boleh dikerjakan di hari apa pun dalam minggunya.
 *
 * Pilihan bawaan (`DEFAULT_DAYS`) menghasilkan jadwal lama persis: quality Selasa, easy Kamis (Rabu di minggu lomba),
 * recovery Jumat, long run Minggu, ST Lower Senin & Upper Rabu. Jadi id sesi program lama tidak berubah.
 */
import { addDays } from "@/lib/date";
import type { Program, ProgramSession } from "@/lib/program";

export const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"] as const;
export type Day = (typeof DAYS)[number];
export const isDay = (x: unknown): x is Day => typeof x === "string" && (DAYS as readonly string[]).includes(x);
const idx = (d: Day) => DAYS.indexOf(d);
const byWeek = (a: Day, b: Day) => idx(a) - idx(b);

/** Minimal hari lari untuk semua jarak: `buildProgram` hanya menyusun 3 atau 4 lari (quality, easy, long, recovery). */
export const MIN_RUN_DAYS = 3;
/** Jarak minimal antara quality dan long run (hari), aturan jadwal lama (≥ 48 jam, TRAINING-LOGIC §7). */
export const MIN_HARD_GAP_DAYS = 2;

export type StartChoice = "today" | "tomorrow" | { date: string };

export interface DayPrefs {
  run: Day[];
  long: Day;
  /** Kosong = jadwal ST bawaan (Senin Lower, Rabu Upper). */
  strength: Day[];
}

export const DEFAULT_DAYS: Readonly<DayPrefs> = { run: ["Selasa", "Kamis", "Minggu"], long: "Minggu", strength: [] };
/** Bawaan untuk 4 lari: ditambah Jumat (recovery). */
export const defaultDays = (runsPerWeek: 3 | 4): DayPrefs => ({
  run: runsPerWeek === 4 ? ["Selasa", "Kamis", "Jumat", "Minggu"] : [...DEFAULT_DAYS.run],
  long: "Minggu",
  strength: [],
});

export interface Placement {
  quality: Day;
  easy: Day;
  recovery?: Day;
  long: Day;
  stLower: Day;
  stUpper: Day;
  /** Hari lari pilihan yang tidak mendapat sesi (lebih dari 4 hari). */
  spare: Day[];
}

export type DayIssue =
  | { code: "min-run"; min: number }
  | { code: "long-not-run" }
  | { code: "strength-one" };

export type DayWarning =
  | { code: "hard-gap"; quality: Day; long: Day; days: number }
  | { code: "st-before-long"; day: Day }
  | { code: "st-before-quality"; day: Day };

/** Jarak melingkar antar hari (minggu berulang): Minggu → Senin = 1. */
const gap = (a: Day, b: Day) => {
  const d = Math.abs(idx(a) - idx(b));
  return Math.min(d, 7 - d);
};
const prevDay = (d: Day): Day => DAYS[(idx(d) + 6) % 7];
const nextDay = (d: Day): Day => DAYS[(idx(d) + 1) % 7];

export function normalizeDayPrefs(p: DayPrefs): DayPrefs {
  return { run: [...new Set(p.run)].filter(isDay).sort(byWeek), long: p.long, strength: [...new Set(p.strength)].filter(isDay).sort(byWeek) };
}

/** Isian yang membuat program tidak bisa disusun. Bukan saran: saran memakai `dayWarnings` (tidak memblokir). */
export function validateDayPrefs(p: DayPrefs): DayIssue[] {
  const n = normalizeDayPrefs(p);
  const out: DayIssue[] = [];
  if (n.run.length < MIN_RUN_DAYS) out.push({ code: "min-run", min: MIN_RUN_DAYS });
  if (!n.run.includes(n.long)) out.push({ code: "long-not-run" });
  // Lower & Upper butuh dua hari; kosong = jadwal bawaan.
  if (n.strength.length === 1) out.push({ code: "strength-one" });
  return out;
}

export const runsPerWeekOf = (p: DayPrefs): 3 | 4 => (normalizeDayPrefs(p).run.length >= 4 ? 4 : 3);

/**
 * Sesi → hari. Long run di hari long run. Quality di hari lari paling awal dalam minggu yang berjarak ≥ 2 hari dari
 * long run di kedua arah (minggu berulang); tanpa kandidat, hari dengan jarak terbesar (dengan peringatan).
 * Recovery (4 lari) sehari setelah long run bila dipilih, selain itu hari tersisa paling akhir. Easy di hari tersisa
 * paling awal. ST: Lower di hari strength pertama, Upper di hari kedua; tanpa pilihan Senin & Rabu.
 * Pilihan tidak sah → null (wizard memakai `validateDayPrefs`).
 */
export function placeSessions(p: DayPrefs): Placement | null {
  if (validateDayPrefs(p).length) return null;
  const n = normalizeDayPrefs(p);
  const rest = n.run.filter((d) => d !== n.long);
  const eligible = rest.filter((d) => gap(d, n.long) >= MIN_HARD_GAP_DAYS);
  const quality = eligible[0] ?? [...rest].sort((a, b) => gap(b, n.long) - gap(a, n.long) || byWeek(a, b))[0];
  let free = rest.filter((d) => d !== quality);
  let recovery: Day | undefined;
  if (n.run.length >= 4) {
    recovery = free.includes(nextDay(n.long)) ? nextDay(n.long) : free[free.length - 1];
    free = free.filter((d) => d !== recovery);
  }
  const easy = free[0];
  return {
    quality,
    easy,
    ...(recovery ? { recovery } : {}),
    long: n.long,
    stLower: n.strength[0] ?? "Senin",
    stUpper: n.strength[1] ?? "Rabu",
    spare: free.slice(1),
  };
}

/** Saran lunak, tidak memblokir (PRD §3). */
export function dayWarnings(pl: Placement, strengthChosen: boolean): DayWarning[] {
  const out: DayWarning[] = [];
  const g = gap(pl.quality, pl.long);
  if (g < MIN_HARD_GAP_DAYS) out.push({ code: "hard-gap", quality: pl.quality, long: pl.long, days: g });
  if (strengthChosen) {
    for (const d of [pl.stLower, pl.stUpper]) {
      if (d === prevDay(pl.long)) out.push({ code: "st-before-long", day: d });
      else if (d === prevDay(pl.quality)) out.push({ code: "st-before-quality", day: d });
    }
  }
  return out;
}

const DEFAULT_PLACEMENT: Placement = { quality: "Selasa", easy: "Kamis", recovery: "Jumat", long: "Minggu", stLower: "Senin", stUpper: "Rabu", spare: [] };

/** Hari slot jadwal lama → hari pilihan. Minggu lomba: easy sehari sebelum hari easy (bawaan Rabu), seperti jadwal lama. */
function mapDay(s: ProgramSession, pl: Placement, raceWeek: boolean): Day | null {
  switch (s.kind) {
    case "quality":
      return pl.quality;
    case "easy": {
      if (!raceWeek) return pl.easy;
      const before = prevDay(pl.easy);
      return before === pl.quality ? pl.easy : before;
    }
    case "recovery":
      return pl.recovery ?? null;
    case "long":
      return pl.long;
    default:
      return null; // lomba tetap di hari Hari H
  }
}

/**
 * Pindahkan sesi lari program ke hari disarankan. Isi sesi tidak berubah. Di minggu lomba hanya sesi yang jatuh
 * sebelum Hari H (aturan yang sama dengan `buildProgram`). Tanpa `placement` program dikembalikan apa adanya.
 */
export function applyDayPrefs(program: Program, placement: Placement | null | undefined): Program {
  if (!placement || samePlacement(placement, DEFAULT_PLACEMENT)) return program;
  const raceIdx = DAYS.indexOf(dayOf(program.raceDate));
  const weeks = program.weeks.map((w) => {
    const sessions = w.sessions.flatMap((s) => {
      if (s.isRace || s.kind === "race") return [s];
      const d = mapDay(s, placement, w.raceWeek);
      if (!d) return [s];
      if (w.raceWeek && idx(d) >= raceIdx) return [];
      return [{ ...s, day: d }];
    });
    sessions.sort((a, b) => DAYS.indexOf(a.day as Day) - DAYS.indexOf(b.day as Day));
    const totalKm = Math.round(sessions.reduce((t, x) => t + x.km, 0) * 10) / 10;
    return { ...w, sessions, totalKm };
  });
  return { ...program, weeks };
}

const samePlacement = (a: Placement, b: Placement) =>
  a.quality === b.quality && a.easy === b.easy && (a.recovery ?? null) === (b.recovery ?? null) && a.long === b.long && a.stLower === b.stLower && a.stUpper === b.stUpper;

const dayOf = (date: string): Day => DAYS[(new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7];

/** Tanggal hari `d` di minggu yang dimulai Senin `monday`. */
export const dateInWeek = (monday: string, d: Day) => addDays(monday, idx(d));

/** Tanggal mulai dari pilihan langkah 3d (WIB). */
export function startDateOf(choice: StartChoice, today: string): string {
  if (choice === "today") return today;
  if (choice === "tomorrow") return addDays(today, 1);
  return choice.date;
}
