/**
 * Angka yang ditampilkan wizard 1.4.0 (docs/PROGRAM-SETUP.md §4.1). Murni; semuanya memanggil logika lama
 * (timeline 0.13.3, prediksi 0.13.2, `buildProgram`, penilaian) dengan kondisi dari langkah 2.
 */
import { startOfWeekMonday } from "@/lib/date";
import type { Locale } from "@/lib/i18n/locale";
import type { Activity } from "@/lib/intervals/types";
import { RACES, type Program } from "@/lib/program";
import type { AthleteProfile } from "@/lib/profile";
import type { RaceResult } from "@/lib/athlete-settings";
import { timeForVdot } from "@/lib/run-zones";
import { assess, type Assessment } from "./assessment";
import { buildPlan } from "./consumer";
import { startDateOf } from "./day-prefs";
import { longestRunKm, predictRaces, type Prediction } from "./prediction";
import type { PlannedSession } from "./sessions";
import type { ProgramSettings } from "./settings";
import { completedDistance, makeTimeline, weeklyAvgKm, type BandResult } from "./timeline";
import { eventKm, raceOf, templateGoalSec, toProgram, type WizardDraft } from "./wizard";

/** Kondisi dari data (langkah 2): sumber yang sama dengan kesiapan 0.13.3 D dan prediksi 0.13.2. */
export interface DataCondition {
  weeklyKm4w?: number;
  longest30dKm?: number;
  predictionSec?: number;
  completedBefore: boolean;
  prediction: Prediction | null;
}

export function dataCondition(d: Pick<WizardDraft, "distance" | "customKm">, activities: Activity[], raceResults: RaceResult[], today: string): DataCondition {
  const prediction = predictRaces({ raceResults, activities, today });
  const race = raceOf(d);
  const runs = activities.some((a) => a.category === "run");
  const km = eventKm(d);
  const predictionSec = prediction && km > 0 ? Math.round(timeForVdot(km * 1000, prediction.vdot)) : undefined;
  return {
    ...(runs ? { weeklyKm4w: weeklyAvgKm(activities, today) } : {}),
    ...(longestRunKm(activities, today) !== undefined ? { longest30dKm: longestRunKm(activities, today) } : {}),
    ...(predictionSec !== undefined ? { predictionSec } : {}),
    completedBefore: completedDistance(race, raceResults, activities),
    prediction,
  };
}

const COND = ["weeklyKm4w", "longest30dKm", "predictionSec", "completedBefore"] as const;

/** Nilai yang tidak diubah pengguna mengikuti data; yang `edited` dibiarkan. Sama → objek yang sama. */
export function syncCondition(d: WizardDraft, data: DataCondition): WizardDraft {
  let out = d;
  for (const k of COND) {
    if (d.edited.includes(k)) continue;
    const v = data[k];
    if (out[k] !== v) {
      out = { ...out, [k]: v };
      if (v === undefined) delete (out as Partial<WizardDraft>)[k];
    }
  }
  return out;
}

/** Senin minggu pertama dan hari pertama yang dihitung. */
export function startOf(d: Pick<WizardDraft, "start">, today: string): { monday: string; first: string } {
  const first = startDateOf(d.start, today);
  return { monday: startOfWeekMonday(first), first };
}

/** Timeline Hari H (band, tanggal paling awal) dengan kondisi dari langkah 2. */
export function wizardTimeline(d: WizardDraft, today: string, locale: Locale) {
  const { monday } = startOf(d, today);
  return makeTimeline({ race: raceOf(d), startDate: monday, rawLongestKm: d.longest30dKm, completedBefore: d.completedBefore ?? false, locale });
}

export const wizardBand = (d: WizardDraft, today: string, locale: Locale): BandResult | null => (d.raceDate ? wizardTimeline(d, today, locale).bandOf(d.raceDate) : null);

export interface WizardPreview {
  own: NonNullable<ReturnType<typeof toProgram>>;
  program: Program;
  sessions: PlannedSession[];
}

/** Program yang akan dibuat dari draf (long run awal dari langkah 2). */
export function previewPlan(d: WizardDraft, o: { today: string; now: string; takenIds?: string[] }, profile: AthleteProfile, locale: Locale): WizardPreview | null {
  const own = toProgram(d, o);
  if (!own) return null;
  const built = buildPlan({ ...own, id: own.id! }, d.longest30dKm, profile, locale);
  return built ? { own, ...built } : null;
}

/** Penilaian langkah 5 dari draf dan pratinjau. */
export function wizardAssessment(d: WizardDraft, preview: WizardPreview | null, currentVdot: number | undefined): Assessment | null {
  const goalSec = templateGoalSec(d);
  if (!goalSec) return null;
  return assess({
    race: raceOf(d),
    goalSec,
    ...(d.weeklyKm4w !== undefined ? { weeklyKm4w: d.weeklyKm4w } : {}),
    ...(d.longest30dKm !== undefined ? { longest30dKm: d.longest30dKm } : {}),
    ...(currentVdot !== undefined ? { currentVdot } : {}),
    completedBefore: d.completedBefore ?? false,
    program: preview?.program ?? null,
    stSessions: preview?.sessions.filter((s) => s.kind === "st-lower" || s.kind === "st-upper").length ?? 0,
  });
}

/** VDOT sekarang: dari perkiraan langkah 2 (diubah atau dari data) pada jarak acara. */
export function currentVdotOf(d: Pick<WizardDraft, "predictionSec" | "distance" | "customKm">, vdotOf: (meters: number, sec: number) => number): number | undefined {
  const km = eventKm(d);
  return d.predictionSec && km > 0 ? Math.round(vdotOf(km * 1000, d.predictionSec) * 10) / 10 : undefined;
}

/** Baris grafik/tabel: km rencana per minggu dan long run. */
export interface WeekRow {
  week: number;
  start: string;
  phase: Program["weeks"][number]["phase"];
  cutback: boolean;
  raceWeek: boolean;
  km: number;
  longKm: number;
}

export const weekRows = (p: Program): WeekRow[] =>
  p.weeks.map((w) => ({ week: w.index, start: w.start, phase: w.phase, cutback: w.cutback, raceWeek: w.raceWeek, km: Math.round(w.totalKm * 10) / 10, longKm: w.longRunKm }));

/** Fase berurutan dengan jumlah minggu. */
export function phaseRuns(p: Program): { phase: WeekRow["phase"]; weeks: number }[] {
  const out: { phase: WeekRow["phase"]; weeks: number }[] = [];
  for (const w of p.weeks) {
    const last = out.at(-1);
    if (last && last.phase === w.phase) last.weeks++;
    else out.push({ phase: w.phase, weeks: 1 });
  }
  return out;
}

/** Nama tampil program: nama acara, atau label jarak. */
export const programName = (p: Pick<ProgramSettings, "race" | "event">) => p.event?.name || RACES[p.race].label;
