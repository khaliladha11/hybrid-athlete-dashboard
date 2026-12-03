/**
 * Rekap program yang dibekukan (1.4.0, docs/PROGRAM-SETUP.md §4.3 dan §12). Murni.
 *
 * Aktivitas hanya bisa diambil 200 hari ke belakang, jadi laporan program yang sudah lama selesai akan kehilangan
 * datanya. Saat program `selesai`/`diarsipkan` dan datanya masih lengkap, angka laporan disimpan sekali di program
 * itu (`recap`) dan dipakai apa adanya sesudahnya. Bentuknya kecil, opsional, dan ikut sinkron bersama program.
 */

export type ReportWeekState = "lewat" | "berjalan" | "jeda" | "tanpa-data" | "mendatang";
export type ReportKind = "long" | "quality" | "easy" | "recovery" | "st";
export const REPORT_KINDS: readonly ReportKind[] = ["long", "quality", "easy", "recovery", "st"];

export interface CompletionCounts {
  terpenuhi: number;
  sebagian: number;
  belum: number;
  dilewati: number;
  /** Sesi yang jatuh saat program dijeda (tidak dihitung). */
  jeda: number;
}

export interface ReportWeek {
  week: number;
  /** Senin minggu itu. */
  monday: string;
  /** Sesi terpenuhi. */
  done: number;
  /** Sesi sebagian. */
  partial: number;
  /** Sesi rencana minggu itu di luar jeda dan di luar jangkauan data. */
  total: number;
  state: ReportWeekState;
  /** Long run / lomba rencana minggu itu (km). */
  longKm?: number;
}

export interface KindCount {
  kind: ReportKind;
  done: number;
  total: number;
}

export interface ReportTotals {
  runs: number;
  runKm: number;
  runSec: number;
  stCount: number;
  stMin: number;
  longestRunKm?: number;
  /** Hanya bila minimal satu aktivitas intervals.icu mencatat kalori. */
  calories?: { kcal: number; withData: number; of: number };
}

export interface ProgramRecap {
  v: 1;
  /** Tanggal rekap dibekukan (WIB). */
  at: string;
  /** Hari terakhir yang dihitung. */
  until: string;
  pct: number | null;
  counts: CompletionCounts;
  weeks: ReportWeek[];
  kinds: KindCount[];
  totals: ReportTotals;
  /** Perkiraan di akhir program untuk jarak acara. */
  prediction?: { sec: number; confidence: "tinggi" | "sedang" | "rendah" };
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (v: unknown): v is string => typeof v === "string" && DATE_RE.test(v);
const int = (v: unknown, max = 100_000) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max ? v : undefined);
const real = (v: unknown, max = 1_000_000) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : undefined);
const STATES: readonly ReportWeekState[] = ["lewat", "berjalan", "jeda", "tanpa-data", "mendatang"];
const CONF = ["tinggi", "sedang", "rendah"] as const;

/** Rekap dari data mentah (sinkron, impor). Rusak → undefined, laporan dihitung langsung. */
export function parseRecap(v: unknown): ProgramRecap | undefined {
  if (!v || typeof v !== "object") return undefined;
  const r = v as Record<string, unknown>;
  if (r.v !== 1 || !isDate(r.at) || !isDate(r.until)) return undefined;
  const pct = r.pct === null ? null : int(r.pct, 100);
  if (pct === undefined) return undefined;
  const c = (r.counts ?? {}) as Record<string, unknown>;
  const counts = { terpenuhi: int(c.terpenuhi), sebagian: int(c.sebagian), belum: int(c.belum), dilewati: int(c.dilewati), jeda: int(c.jeda) };
  if (Object.values(counts).some((x) => x === undefined)) return undefined;
  if (!Array.isArray(r.weeks) || r.weeks.length > 80 || !Array.isArray(r.kinds)) return undefined;
  const weeks: ReportWeek[] = [];
  for (const raw of r.weeks) {
    const w = (raw ?? {}) as Record<string, unknown>;
    const week = int(w.week, 80);
    const done = int(w.done, 50);
    const partial = int(w.partial, 50);
    const total = int(w.total, 50);
    if (!week || done === undefined || partial === undefined || total === undefined || !isDate(w.monday) || !STATES.includes(w.state as ReportWeekState)) return undefined;
    const longKm = real(w.longKm, 100);
    weeks.push({ week, monday: w.monday, done, partial, total, state: w.state as ReportWeekState, ...(longKm !== undefined ? { longKm } : {}) });
  }
  const kinds: KindCount[] = [];
  for (const raw of r.kinds) {
    const k = (raw ?? {}) as Record<string, unknown>;
    const done = int(k.done, 500);
    const total = int(k.total, 500);
    if (!REPORT_KINDS.includes(k.kind as ReportKind) || done === undefined || total === undefined) return undefined;
    kinds.push({ kind: k.kind as ReportKind, done, total });
  }
  const t = (r.totals ?? {}) as Record<string, unknown>;
  const runs = int(t.runs);
  const runKm = real(t.runKm);
  const runSec = real(t.runSec, 100_000_000);
  const stCount = int(t.stCount);
  const stMin = real(t.stMin, 10_000_000);
  if (runs === undefined || runKm === undefined || runSec === undefined || stCount === undefined || stMin === undefined) return undefined;
  const longestRunKm = real(t.longestRunKm, 200);
  const cal = (t.calories ?? null) as Record<string, unknown> | null;
  const calories = cal && real(cal.kcal, 10_000_000) !== undefined && int(cal.withData) && int(cal.of) ? { kcal: cal.kcal as number, withData: cal.withData as number, of: cal.of as number } : undefined;
  const p = (r.prediction ?? null) as Record<string, unknown> | null;
  const prediction = p && real(p.sec, 100_000) && CONF.includes(p.confidence as (typeof CONF)[number]) ? { sec: p.sec as number, confidence: p.confidence as (typeof CONF)[number] } : undefined;
  return {
    v: 1,
    at: r.at,
    until: r.until,
    pct,
    counts: counts as CompletionCounts,
    weeks,
    kinds,
    totals: { runs, runKm, runSec, stCount, stMin, ...(longestRunKm !== undefined ? { longestRunKm } : {}), ...(calories ? { calories } : {}) },
    ...(prediction ? { prediction } : {}),
  };
}
