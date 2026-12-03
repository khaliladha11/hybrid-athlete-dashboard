/**
 * Wizard "Buat program" (1.4.0, docs/PROGRAM-SETUP.md §4.1). State machine murni, pola sama dengan `lib/onboarding.ts`:
 * langkah, validasi per langkah, draf yang bisa dilanjutkan. Draf disimpan di perangkat (`hybrid-athlete.program-draft`,
 * tidak disinkron) oleh komponen; modul ini hanya parse/serialize.
 *
 * Enam langkah tampil; langkah 3 punya empat layar (hari lari, long run, strength, mulai).
 * Validasi hanya untuk isian yang membuat program tidak bisa disusun. Saran (band kuning, kesiapan, jarak antar lomba,
 * peringatan hari) tidak pernah memblokir, kecuali band merah yang butuh "Saya mengerti risikonya" (0.13.3).
 */
import { startOfWeekMonday } from "@/lib/date";
import { RACES, formatGoal, parseGoal, type RaceTarget } from "@/lib/program";
import { timeForVdot, vdot } from "@/lib/run-zones";
import { MIN_RUN_DAYS, defaultDays, isDay, normalizeDayPrefs, runsPerWeekOf, startDateOf, type Day, type DayIssue, type StartChoice } from "./day-prefs";
import { newProgramId, parseDays, type ProgramBaseline, type ProgramEvent, type ProgramSettings, type StoredProgram } from "./settings";
import type { Band } from "./timeline";

export const WIZARD_STEPS = ["acara", "kondisi", "hari-lari", "hari-long", "hari-st", "mulai", "target", "penilaian", "ringkasan"] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];
export const TOTAL_STEPS = 6;

/** Nomor langkah tampil (1–6). */
export function stepNumber(step: WizardStep): number {
  if (step === "acara") return 1;
  if (step === "kondisi") return 2;
  if (step === "target") return 4;
  if (step === "penilaian") return 5;
  if (step === "ringkasan") return 6;
  return 3;
}

export type Distance = RaceTarget | "custom";
export const DISTANCES: readonly Distance[] = ["5k", "10k", "hm", "fm", "custom"];
export const CUSTOM_KM: readonly [number, number] = [2, 43];
export const DRAFT_VERSION = 1;

export interface WizardDraft {
  version: typeof DRAFT_VERSION;
  step: WizardStep;
  mode: "new" | "duplicate" | "rebuild";
  /** Program sumber untuk duplikat / susun ulang. */
  sourceId?: string;
  name: string;
  distance: Distance;
  customKm?: number;
  raceDate?: string;
  startTime?: string;
  timeZone: string;
  location?: string;
  /** Target waktu untuk jarak acara (h:mm:ss / m:ss). */
  goal: string;
  makeActive: boolean;
  /** Langkah 2: nilai dari data atau diubah. Kosong = belum ada data. */
  weeklyKm4w?: number;
  longest30dKm?: number;
  predictionSec?: number;
  completedBefore?: boolean;
  edited: NonNullable<ProgramBaseline["edited"]>;
  run: Day[];
  long?: Day;
  strength: Day[];
  start: StartChoice;
  riskAck: boolean;
  updatedAt: string;
}

export const DEFAULT_TZ = "Asia/Jakarta";

export function emptyDraft(now: string): WizardDraft {
  const d = defaultDays(3);
  return {
    version: DRAFT_VERSION,
    step: "acara",
    mode: "new",
    name: "",
    distance: "hm",
    timeZone: DEFAULT_TZ,
    goal: formatGoal(RACES.hm.defaultGoalSec),
    makeActive: true,
    edited: [],
    run: d.run,
    long: d.long,
    strength: [],
    start: "today",
    riskAck: false,
    updatedAt: now,
  };
}

/** Jarak custom → templat jarak standar terdekat ke atas (Q1, disetujui 2026-12-03). */
export function templateFor(km: number): RaceTarget {
  if (km <= RACES["5k"].km) return "5k";
  if (km <= RACES["10k"].km) return "10k";
  if (km <= RACES.hm.km) return "hm";
  return "fm";
}

export const raceOf = (d: Pick<WizardDraft, "distance" | "customKm">): RaceTarget => (d.distance === "custom" ? templateFor(d.customKm ?? RACES.hm.km) : d.distance);
export const eventKm = (d: Pick<WizardDraft, "distance" | "customKm">): number => (d.distance === "custom" ? d.customKm ?? 0 : RACES[d.distance].km);

/**
 * Target untuk program templat. Jarak standar: target apa adanya. Jarak custom: waktu setara di jarak templat dengan
 * VDOT yang sama (rumus Daniels yang dipakai prediksi), jadi pace latihan mengikuti target acara sebenarnya.
 */
export function templateGoalSec(d: Pick<WizardDraft, "distance" | "customKm" | "goal">): number | undefined {
  const sec = parseGoal(d.goal);
  if (!sec) return undefined;
  if (d.distance !== "custom") return sec;
  const km = d.customKm;
  if (!km) return undefined;
  return Math.round(timeForVdot(RACES[templateFor(km)].km * 1000, vdot(km * 1000, sec)));
}

export type WizardIssue =
  | { field: "name"; code: "required" }
  | { field: "customKm"; code: "range" }
  | { field: "raceDate"; code: "required" | "past" | "before-start" }
  | { field: "goal"; code: "invalid" }
  | { field: "days"; issue: DayIssue }
  | { field: "start"; code: "past" }
  | { field: "band"; code: "blocked" | "risk-ack" };

export interface StepContext {
  today: string;
  /** Band Hari H dari `makeTimeline(...).bandOf` (langkah 4). */
  band?: Band;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Isian yang belum sah di langkah ini (kosong = boleh lanjut). */
export function validateStep(d: WizardDraft, step: WizardStep, ctx: StepContext): WizardIssue[] {
  const out: WizardIssue[] = [];
  const startDate = startDateOf(d.start, ctx.today);
  switch (step) {
    case "acara":
      if (!d.name.trim()) out.push({ field: "name", code: "required" });
      if (d.distance === "custom" && !(d.customKm !== undefined && d.customKm >= CUSTOM_KM[0] && d.customKm <= CUSTOM_KM[1])) out.push({ field: "customKm", code: "range" });
      if (!d.raceDate || !DATE_RE.test(d.raceDate)) out.push({ field: "raceDate", code: "required" });
      else if (d.raceDate <= ctx.today) out.push({ field: "raceDate", code: "past" });
      if (!parseGoal(d.goal)) out.push({ field: "goal", code: "invalid" });
      break;
    case "hari-lari":
      if (new Set(d.run.filter(isDay)).size < MIN_RUN_DAYS) out.push({ field: "days", issue: { code: "min-run", min: MIN_RUN_DAYS } });
      break;
    case "hari-long":
      if (!d.long || !normalizeDayPrefs({ run: d.run, long: d.long, strength: [] }).run.includes(d.long)) out.push({ field: "days", issue: { code: "long-not-run" } });
      break;
    case "hari-st":
      if (d.strength.length === 1) out.push({ field: "days", issue: { code: "strength-one" } });
      break;
    case "mulai":
      if (startDate < ctx.today) out.push({ field: "start", code: "past" });
      else if (d.raceDate && d.raceDate <= startDate) out.push({ field: "raceDate", code: "before-start" });
      break;
    case "target":
      if (ctx.band === "blocked") out.push({ field: "band", code: "blocked" });
      else if (ctx.band === "red" && !d.riskAck) out.push({ field: "band", code: "risk-ack" });
      break;
    default:
      break;
  }
  return out;
}

/** Langkah berikutnya bila langkah sekarang sah; selain itu tetap. */
export function next(d: WizardDraft, ctx: StepContext): WizardDraft {
  if (validateStep(d, d.step, ctx).length) return d;
  const i = WIZARD_STEPS.indexOf(d.step);
  return i < WIZARD_STEPS.length - 1 ? { ...d, step: WIZARD_STEPS[i + 1] } : d;
}

export function back(d: WizardDraft): WizardDraft {
  const i = WIZARD_STEPS.indexOf(d.step);
  return i > 0 ? { ...d, step: WIZARD_STEPS[i - 1] } : d;
}

/** Semua langkah yang memblokir sudah sah. */
export const canFinish = (d: WizardDraft, ctx: StepContext) => WIZARD_STEPS.every((s) => validateStep(d, s, ctx).length === 0);

/** Pengaturan program dari draf. `takenIds`: id yang sudah dipakai (diberi akhiran -2, -3, …). */
export function toProgram(
  d: WizardDraft,
  o: { today: string; now: string; takenIds?: string[] },
): Omit<ProgramSettings, "archived" | "others" | "activation" | "status"> | null {
  const goalSec = templateGoalSec(d);
  if (!goalSec || !d.raceDate || !d.long) return null;
  const race = raceOf(d);
  const start = startDateOf(d.start, o.today);
  const startDate = startOfWeekMonday(start);
  const days = normalizeDayPrefs({ run: d.run, long: d.long, strength: d.strength });
  const taken = new Set(o.takenIds ?? []);
  let id = newProgramId(race, startDate, d.raceDate);
  for (let i = 2; taken.has(id); i++) id = `${newProgramId(race, startDate, d.raceDate)}-${i}`;
  const event: ProgramEvent = {
    name: d.name.trim().slice(0, 60),
    ...(d.distance === "custom" && d.customKm ? { customKm: d.customKm } : {}),
    ...(d.startTime ? { startTime: d.startTime } : {}),
    ...(d.timeZone && d.timeZone !== DEFAULT_TZ ? { timeZone: d.timeZone } : {}),
    ...(d.location?.trim() ? { location: d.location.trim().slice(0, 60) } : {}),
  };
  const baseline: ProgramBaseline = {
    ...(d.weeklyKm4w !== undefined ? { weeklyKm4w: d.weeklyKm4w } : {}),
    ...(d.longest30dKm !== undefined ? { longest30dKm: d.longest30dKm } : {}),
    ...(d.predictionSec !== undefined ? { predictionSec: d.predictionSec } : {}),
    ...(d.predictionSec !== undefined && eventKm(d) > 0 ? { vdot: Math.round(vdot(eventKm(d) * 1000, d.predictionSec) * 10) / 10 } : {}),
    ...(d.edited.length ? { edited: d.edited } : {}),
  };
  return {
    id,
    race,
    goal: formatGoal(goalSec),
    startDate,
    raceDate: d.raceDate,
    runsPerWeek: runsPerWeekOf(days),
    overrides: [],
    ...(start > startDate ? { activeFrom: start } : {}),
    ...(d.riskAck ? { riskAckAt: o.now } : {}),
    ...(d.completedBefore !== undefined ? { completedBefore: d.completedBefore } : {}),
    days,
    event,
    ...(Object.keys(baseline).length ? { baseline } : {}),
    updatedAt: o.now,
  };
}

type Source = Pick<ProgramSettings, "race" | "goal" | "raceDate" | "runsPerWeek" | "days" | "event" | "completedBefore"> | StoredProgram;

/**
 * Draf dari program yang ada. `duplicate`: Hari H dikosongkan (wajib tanggal baru), mulai hari ini.
 * `rebuild` (susun ulang dari minggu ini): Hari H sama, mulai hari ini, program sumber diarsipkan saat dibuat.
 */
export function draftFromProgram(p: Source, mode: "duplicate" | "rebuild", sourceId: string, now: string): WizardDraft {
  const base = emptyDraft(now);
  const days = p.days ?? defaultDays(p.runsPerWeek);
  const customKm = p.event?.customKm;
  const goalSec = parseGoal(p.goal);
  // Jarak custom: target disimpan setara templat; kembalikan ke jarak acara.
  const goal = customKm && goalSec ? formatGoal(Math.round(timeForVdot(customKm * 1000, vdot(RACES[p.race].km * 1000, goalSec)))) : p.goal;
  return {
    ...base,
    mode,
    sourceId,
    name: p.event?.name ?? RACES[p.race].label,
    distance: customKm ? "custom" : p.race,
    ...(customKm ? { customKm } : {}),
    ...(mode === "rebuild" ? { raceDate: p.raceDate } : {}),
    ...(p.event?.startTime ? { startTime: p.event.startTime } : {}),
    timeZone: p.event?.timeZone ?? DEFAULT_TZ,
    ...(p.event?.location ? { location: p.event.location } : {}),
    goal,
    ...(p.completedBefore !== undefined ? { completedBefore: p.completedBefore } : {}),
    run: days.run,
    long: days.long,
    strength: days.strength,
  };
}

const isStep = (v: unknown): v is WizardStep => typeof v === "string" && (WIZARD_STEPS as readonly string[]).includes(v);
const isDist = (v: unknown): v is Distance => typeof v === "string" && (DISTANCES as readonly string[]).includes(v);
const numOr = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : undefined);

/** Draf tersimpan → draf. Versi lain atau rusak → null (mulai baru). */
export function parseDraft(raw: string | null | undefined): WizardDraft | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (!v || v.version !== DRAFT_VERSION || !isStep(v.step) || !isDist(v.distance) || typeof v.name !== "string" || typeof v.goal !== "string") return null;
    const days = parseDays({ run: v.run, long: isDay(v.long) ? v.long : "Minggu", strength: v.strength });
    const start: StartChoice =
      v.start === "today" || v.start === "tomorrow"
        ? v.start
        : v.start && typeof v.start === "object" && typeof (v.start as { date?: unknown }).date === "string" && DATE_RE.test((v.start as { date: string }).date)
          ? { date: (v.start as { date: string }).date }
          : "today";
    return {
      version: DRAFT_VERSION,
      step: v.step,
      mode: v.mode === "duplicate" || v.mode === "rebuild" ? v.mode : "new",
      ...(typeof v.sourceId === "string" && v.sourceId ? { sourceId: v.sourceId.slice(0, 80) } : {}),
      name: v.name.slice(0, 60),
      distance: v.distance,
      ...(numOr(v.customKm) !== undefined ? { customKm: numOr(v.customKm) } : {}),
      ...(typeof v.raceDate === "string" && DATE_RE.test(v.raceDate) ? { raceDate: v.raceDate } : {}),
      ...(typeof v.startTime === "string" && /^\d{2}:\d{2}$/.test(v.startTime) ? { startTime: v.startTime } : {}),
      timeZone: typeof v.timeZone === "string" && v.timeZone ? v.timeZone.slice(0, 64) : DEFAULT_TZ,
      ...(typeof v.location === "string" && v.location ? { location: v.location.slice(0, 60) } : {}),
      goal: v.goal.slice(0, 12),
      makeActive: v.makeActive !== false,
      ...(numOr(v.weeklyKm4w) !== undefined ? { weeklyKm4w: numOr(v.weeklyKm4w) } : {}),
      ...(numOr(v.longest30dKm) !== undefined ? { longest30dKm: numOr(v.longest30dKm) } : {}),
      ...(numOr(v.predictionSec) ? { predictionSec: numOr(v.predictionSec) } : {}),
      ...(typeof v.completedBefore === "boolean" ? { completedBefore: v.completedBefore } : {}),
      edited: Array.isArray(v.edited) ? (["weeklyKm4w", "longest30dKm", "predictionSec", "completedBefore"] as const).filter((k) => (v.edited as unknown[]).includes(k)) : [],
      run: days?.run ?? [],
      ...(isDay(v.long) ? { long: v.long } : {}),
      strength: days?.strength ?? [],
      start,
      riskAck: v.riskAck === true,
      updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : "",
    };
  } catch {
    return null;
  }
}

export const serializeDraft = (d: WizardDraft) => JSON.stringify(d);
