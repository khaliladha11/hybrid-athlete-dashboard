/**
 * Laporan program (1.4.0, docs/PROGRAM-SETUP.md §4.3, P3, P5). Murni: tanggal dari parameter, tanpa I/O.
 *
 * Kelengkapan (bawaan spec, Q3):
 * - pembilang = terpenuhi × 1 + sebagian × 0,5;
 * - penyebut = sesi rencana di minggu yang sudah lewat + sesi minggu berjalan yang sudah berstatus
 *   (terpenuhi, sebagian, dilewati). `dilewati` ikut penyebut; `belum` di minggu berjalan tidak;
 * - sesi yang jatuh saat jeda (`pauses`) dan sesi sebelum awal data yang tersedia (`dataFrom`, batas 200 hari)
 *   keluar dari pembilang dan penyebut;
 * - penyebut 0 → `null` (ditulis `·`), bukan 0%.
 * Program selesai dihitung sampai hari terakhirnya (Hari H, `endedAt`, atau jeda terakhir bila diarsipkan).
 *
 * Catatan Gita: paling banyak 4 butir dari templat (`PROGRAM_REPORT.notes`), hanya dari data yang ada, tanpa vonis.
 */
import { addDays } from "@/lib/date";
import type { Activity } from "@/lib/intervals/types";
import { formatDay, DAY_MONTH, formatNumber } from "@/lib/i18n/format";
import type { Locale } from "@/lib/i18n/locale";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";
import { formatGoal, parseGoal } from "@/lib/program";
import { timeForVdot, RACE_DISTANCES } from "@/lib/run-zones";
import { dedupeStSessions, type StSession } from "@/lib/st-session";
import type { SessionResult, SessionStatus } from "./compliance";
import type { Confidence, Prediction, PredictionSource } from "./prediction";
import { REPORT_KINDS, type CompletionCounts, type KindCount, type ProgramRecap, type ReportKind, type ReportTotals, type ReportWeek } from "./recap";
import type { PlannedSession } from "./sessions";
import type { ProgramBaseline, ProgramEvent, ProgramPause } from "./settings";
import type { ProgramStatus } from "./status";

export type { ProgramRecap, ReportWeek } from "./recap";

/** Program yang dilaporkan: utama, di `others`, atau arsip 0.13.3 (`legacy`). */
export interface ReportProgram {
  id: string;
  race: "5k" | "10k" | "hm" | "fm";
  goal: string;
  startDate: string;
  raceDate: string;
  activeFrom?: string;
  endedAt?: string;
  pauses?: ProgramPause[];
  event?: ProgramEvent;
  baseline?: ProgramBaseline;
  recap?: ProgramRecap;
  status: ProgramStatus | "legacy";
  /** Status tersimpan; selain `aktif`, riwayat berhenti di jeda terakhir (sama dengan konsumen). Kosong = aktif. */
  stored?: "aktif" | "nonaktif" | "diarsipkan";
}

export interface ReportPrediction {
  seconds: number;
  confidence: Confidence;
  source?: PredictionSource;
}

export interface ReportInput {
  program: ReportProgram;
  /** Semua sesi program ini (tanpa filter jeda). */
  sessions: PlannedSession[];
  results: Map<string, SessionResult>;
  activities: Activity[];
  stSessions: StSession[];
  /** Tanggal awal aktivitas yang tersedia. */
  dataFrom: string;
  today: string;
  /** Perkiraan untuk jarak acara pada hari terakhir yang dihitung (lihat `predictionFor`). */
  prediction: ReportPrediction | null;
  locale: Locale;
}

export interface ProgramReport {
  recap: ProgramRecap;
  /** Rekap dari data yang dibekukan (tidak dihitung ulang). */
  frozen: boolean;
  phase: "mendatang" | "berjalan" | "selesai";
  weeksTotal: number;
  currentWeek?: number;
  /** Ada sesi yang keluar dari hitungan karena di luar jangkauan data. */
  missingDataBefore?: string;
  prediction: {
    goalSec?: number;
    /** Perkiraan sekarang (berjalan) atau di akhir program (selesai). */
    now?: ReportPrediction;
    startSec?: number;
    deltaSec?: number;
    trend?: "down" | "up" | "same";
  };
  notes: string[];
}

const KIND_OF: Partial<Record<PlannedSession["kind"], ReportKind>> = { long: "long", quality: "quality", easy: "easy", recovery: "recovery", "st-lower": "st", "st-upper": "st" };
const RACE_SHORT: Record<ReportProgram["race"], string> = { "5k": "5K", "10k": "10K", hm: "HM", fm: "FM" };
/** Selisih perkiraan di bawah 1% ditulis "relatif sama" (ketelitian tampilan, bukan aturan latihan). */
export const SAME_PREDICTION_RATIO = 0.01;

const inPause = (date: string, pauses: ProgramPause[] = []) => pauses.some((p) => date >= p.from && (p.to === undefined || date < p.to));

/** Hari pertama setelah program berhenti dihitung (eksklusif). */
export function reportEnd(p: ReportProgram): string {
  const afterRace = addDays(p.raceDate, 1);
  if (p.status === "legacy") return p.endedAt ?? afterRace;
  let end = p.endedAt && p.endedAt < afterRace ? p.endedAt : afterRace;
  // Tidak aktif: riwayat sampai jeda terakhir; tidak pernah aktif (tanpa jeda) = tanpa riwayat (consumer.ts).
  if ((p.stored ?? "aktif") !== "aktif") {
    const cut = (p.pauses ?? []).map((x) => x.from).sort().at(-1) ?? p.activeFrom ?? p.startDate;
    if (cut < end) end = cut;
  }
  return end;
}

const isFinished = (p: ReportProgram, end: string, today: string) => p.status === "legacy" || p.status === "selesai" || p.status === "diarsipkan" || today >= end;

/** Label jarak acara: jarak custom memakai km sebenarnya. */
export const raceLabel = (p: Pick<ReportProgram, "race" | "event">, l: Locale) => (p.event?.customKm ? `${formatNumber(l, p.event.customKm)} km` : RACE_SHORT[p.race]);

/** Perkiraan untuk jarak acara (custom: invers VDOT untuk km sebenarnya). */
export function predictionFor(pred: Prediction | null, p: Pick<ReportProgram, "race" | "event">): ReportPrediction | null {
  if (!pred) return null;
  if (p.event?.customKm) return { seconds: Math.round(timeForVdot(p.event.customKm * 1000, pred.vdot)), confidence: pred.confidence, source: pred.source };
  const d = pred.distances.find((x) => x.distance === p.race);
  return d ? { seconds: d.seconds, confidence: d.confidence, source: pred.source } : null;
}

/** Jarak acara dalam meter. */
export const raceMeters = (p: Pick<ReportProgram, "race" | "event">) => (p.event?.customKm ? p.event.customKm * 1000 : RACE_DISTANCES.find((d) => d.key === p.race)!.meters);

/** Hitung rekap dari sesi, kepatuhan, dan aktivitas. */
export function computeRecap(i: Omit<ReportInput, "locale">): ProgramRecap {
  const p = i.program;
  const end = reportEnd(p);
  const finished = isFinished(p, end, i.today);
  const lastDay = addDays(end, -1);
  const until = finished ? (lastDay < i.today ? lastDay : i.today) : i.today;
  const start = p.activeFrom ?? p.startDate;
  const counts: CompletionCounts = { terpenuhi: 0, sebagian: 0, belum: 0, dilewati: 0, jeda: 0 };
  const kinds = new Map<ReportKind, KindCount>();
  const byWeek = new Map<number, PlannedSession[]>();
  for (const s of i.sessions) if (s.plannedDate < end) byWeek.set(s.week, [...(byWeek.get(s.week) ?? []), s]);

  const status = (s: PlannedSession): SessionStatus => i.results.get(s.id)?.status ?? (s.override?.action === "skip" ? "dilewati" : "belum");
  const weeks: ReportWeek[] = [];
  for (const w of [...byWeek.keys()].sort((a, b) => a - b)) {
    const list = byWeek.get(w)!;
    const monday = addDays(p.startDate, 7 * (w - 1));
    const sunday = addDays(monday, 6);
    const paused = list.filter((s) => inPause(s.plannedDate, p.pauses));
    const noData = list.filter((s) => !inPause(s.plannedDate, p.pauses) && s.plannedDate < i.dataFrom);
    const eligible = list.filter((s) => !inPause(s.plannedDate, p.pauses) && s.plannedDate >= i.dataFrom);
    for (const s of paused) if (s.plannedDate <= until) counts.jeda++;
    let done = 0;
    let partial = 0;
    for (const s of eligible) {
      const st = status(s);
      if (st === "terpenuhi") done++;
      if (st === "sebagian") partial++;
      const counted = s.plannedDate <= until && (finished || sunday < i.today || st !== "belum");
      if (!counted) continue;
      counts[st]++;
      const k = KIND_OF[s.kind];
      if (k) {
        const cur = kinds.get(k) ?? { kind: k, done: 0, total: 0 };
        cur.total++;
        if (st === "terpenuhi") cur.done++;
        kinds.set(k, cur);
      }
    }
    const state: ReportWeek["state"] =
      paused.length === list.length
        ? "jeda"
        : eligible.length === 0
          ? "tanpa-data"
          : !finished && monday > i.today
            ? "mendatang"
            : !finished && monday <= i.today && i.today <= sunday
              ? "berjalan"
              : "lewat";
    const long = list.find((s) => s.kind === "long" || s.kind === "race");
    weeks.push({ week: w, monday, done, partial, total: eligible.length, state, ...(long?.km !== undefined ? { longKm: long.km } : {}) });
  }
  const den = counts.terpenuhi + counts.sebagian + counts.belum + counts.dilewati;
  const pct = den > 0 ? Math.round((100 * (counts.terpenuhi + 0.5 * counts.sebagian)) / den) : null;

  // Total: semua aktivitas di rentang program, di luar tanggal jeda dan di luar jangkauan data.
  const inRange = (d: string | undefined): d is string => !!d && d >= start && d <= until && d >= i.dataFrom && !inPause(d, p.pauses);
  const acts = i.activities.filter((a) => inRange(a.date));
  const runs = acts.filter((a) => a.category === "run");
  const st = dedupeStSessions(
    i.stSessions.filter((s) => inRange(s.date)),
    acts,
  );
  const withCal = acts.filter((a) => (a.category === "run" || a.category === "strength") && a.calories);
  const calOf = acts.filter((a) => a.category === "run" || a.category === "strength").length;
  const longest = Math.max(0, ...runs.map((a) => a.distanceKm ?? 0));
  const totals: ReportTotals = {
    runs: runs.length,
    runKm: Math.round(runs.reduce((t, a) => t + (a.distanceKm ?? 0), 0) * 10) / 10,
    runSec: runs.reduce((t, a) => t + (a.movingTimeSec ?? 0), 0),
    stCount: st.length,
    stMin: st.reduce((t, x) => t + (x.minutes ?? 0), 0),
    ...(longest > 0 ? { longestRunKm: Math.round(longest * 10) / 10 } : {}),
    ...(withCal.length ? { calories: { kcal: withCal.reduce((t, a) => t + (a.calories ?? 0), 0), withData: withCal.length, of: calOf } } : {}),
  };
  return {
    v: 1,
    at: i.today,
    until,
    pct,
    counts,
    weeks,
    kinds: REPORT_KINDS.flatMap((k) => (kinds.has(k) ? [kinds.get(k)!] : [])),
    totals,
    ...(finished && i.prediction ? { prediction: { sec: i.prediction.seconds, confidence: i.prediction.confidence } } : {}),
  };
}

/**
 * Rekap boleh dibekukan: program sudah selesai/diarsipkan (bukan arsip 0.13.3), belum punya rekap, dan aktivitas
 * tersedia sejak awal program (data lengkap).
 */
export function canFreeze(p: ReportProgram, dataFrom: string, today: string): boolean {
  if (p.status === "legacy" || p.recap) return false;
  const start = p.activeFrom ?? p.startDate;
  const end = reportEnd(p);
  return end > start && isFinished(p, end, today) && dataFrom <= start;
}

/** Laporan lengkap: rekap (dibekukan bila ada), posisi minggu, perkiraan, dan Catatan Gita. */
export function programReport(i: ReportInput): ProgramReport {
  const p = i.program;
  const end = reportEnd(p);
  const finished = isFinished(p, end, i.today);
  const recap = p.recap ?? computeRecap(i);
  const start = p.activeFrom ?? p.startDate;
  const weeksTotal = Math.max(0, ...i.sessions.map((s) => s.week), ...recap.weeks.map((w) => w.week));
  const phase: ProgramReport["phase"] = finished ? "selesai" : i.today < start ? "mendatang" : "berjalan";
  const currentWeek = phase === "berjalan" ? Math.floor((Date.parse(`${i.today}T00:00:00Z`) - Date.parse(`${p.startDate}T00:00:00Z`)) / (7 * 86_400_000)) + 1 : undefined;
  const missingDataBefore = !p.recap && i.dataFrom > start && i.sessions.some((s) => s.plannedDate < i.dataFrom && s.plannedDate < end) ? i.dataFrom : undefined;

  const goalSec = parseGoal(p.goal);
  const now: ReportPrediction | undefined = p.recap?.prediction ? { seconds: p.recap.prediction.sec, confidence: p.recap.prediction.confidence } : (i.prediction ?? undefined);
  const startSec = p.baseline?.predictionSec;
  const deltaSec = now && startSec ? now.seconds - startSec : undefined;
  const trend = deltaSec === undefined || !startSec ? undefined : Math.abs(deltaSec) < startSec * SAME_PREDICTION_RATIO ? "same" : deltaSec < 0 ? "down" : "up";
  const prediction: ProgramReport["prediction"] = {
    ...(goalSec ? { goalSec } : {}),
    ...(now ? { now } : {}),
    ...(startSec ? { startSec } : {}),
    ...(deltaSec !== undefined ? { deltaSec } : {}),
    ...(trend ? { trend } : {}),
  };

  const thisWeek = currentWeek ? i.sessions.find((s) => s.week === currentWeek && (s.kind === "long" || s.kind === "race")) : undefined;
  const neverActive = end <= start;
  const notes = neverActive ? [PROGRAM_REPORT[i.locale].notes.neverActive] : gitaNotes({ recap, phase, weeksTotal, currentWeek, start, prediction, race: raceLabel(p, i.locale), planLongKm: thisWeek?.km, locale: i.locale });
  return { recap, frozen: !!p.recap, phase, weeksTotal, ...(currentWeek ? { currentWeek } : {}), ...(missingDataBefore ? { missingDataBefore } : {}), prediction, notes };
}

/** Catatan Gita (P5): posisi + kelengkapan, konsistensi per jenis, perkiraan, long run. Maks 4 butir. */
export function gitaNotes(a: {
  recap: ProgramRecap;
  phase: ProgramReport["phase"];
  weeksTotal: number;
  currentWeek?: number;
  start: string;
  prediction: ProgramReport["prediction"];
  race: string;
  planLongKm?: number;
  locale: Locale;
}): string[] {
  const t = PROGRAM_REPORT[a.locale].notes;
  const date = (d: string) => formatDay(a.locale, d, DAY_MONTH);
  const km = (v: number) => formatNumber(a.locale, v);
  const { recap } = a;
  const out: string[] = [];

  let first: string;
  if (a.phase === "mendatang") first = t.upcoming(a.weeksTotal, date(a.start));
  else if (a.phase === "selesai") first = recap.pct !== null ? t.done(a.weeksTotal, date(recap.until), recap.pct) : t.doneEmpty(a.weeksTotal, date(recap.until));
  else first = recap.pct !== null ? t.week(a.currentWeek ?? 1, a.weeksTotal, recap.pct) : t.weekEmpty(a.currentWeek ?? 1, a.weeksTotal);
  const paused = recap.weeks.filter((w) => w.state === "jeda").length;
  out.push(paused > 0 ? `${first} ${t.paused(paused)}` : first);

  const ranked = recap.kinds.filter((k) => k.total >= 2).sort((x, y) => y.done / y.total - x.done / x.total || REPORT_KINDS.indexOf(x.kind) - REPORT_KINDS.indexOf(y.kind));
  // Tanpa satu pun sesi terpenuhi, kalimat konsistensi tidak bermakna.
  if (ranked.length && ranked[0].done > 0) {
    const best = ranked[0];
    const worst = ranked.at(-1)!;
    const bestR = best.done / best.total;
    const worstR = worst.done / worst.total;
    const head = t.best(t.kinds[best.kind], best.done, best.total);
    out.push(worst !== best && worstR < 1 && worstR < bestR ? `${head}; ${t.worst(t.kinds[worst.kind], worst.done, worst.total)}.` : `${head}.`);
  }

  const pr = a.prediction;
  if (pr.trend && pr.deltaSec !== undefined) {
    if (pr.trend === "same") out.push(t.predSame(a.race));
    else out.push((pr.trend === "down" ? t.predDown : t.predUp)(a.race, formatGoal(Math.abs(pr.deltaSec))));
  }

  const longest = recap.totals.longestRunKm;
  if (longest) out.push(`${t.longest(km(longest))}${a.phase === "berjalan" && a.planLongKm ? t.plan(km(a.planLongKm)) : ""}.`);
  return out.slice(0, 4);
}
