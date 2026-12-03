/**
 * Penilaian wizard langkah 5 (1.4.0, docs/PROGRAM-SETUP.md §4.1). Murni.
 *
 * Tanpa ambang baru: setiap baris hanya tampil bila aturan yang sudah ada terpicu (TRAINING-LOGIC §7):
 * - **Daya tahan**: minimum dari data long run (0.13.3 B) lebih besar dari minimum tabel, atau long run terjauh di
 *   bawah long run awal program.
 * - **Volume easy**: syarat kesiapan HM/FM (0.13.3 D) tidak terpenuhi.
 * - **Kualitas**: VDOT target > VDOT perkiraan sekarang (0.13.3 G, informasi saja).
 * Urutan: dua peringatan (daya tahan, volume) lebih dulu, masing-masing menurut selisih relatif terbesar, lalu kualitas.
 * "Sesi yang ditekankan" = porsi km rencana per jenis sesi lari, tiga teratas, dari program yang akan dibuat.
 */
import { RACES, type Program, type RaceTarget } from "@/lib/program";
import { TIMELINE, dataMinWeeks, readinessGaps, vdotGap } from "./timeline";

export type Ability =
  | { key: "endurance"; longestKm: number; peakKm: number; gap: number }
  | { key: "volume"; avgKm: number; needKm: number; longestKm?: number; needLongestKm?: number; gap: number }
  | { key: "quality"; requiredVdot: number; currentVdot: number; gapPct: number };

export type EmphasisKind = "long" | "quality" | "easy" | "recovery";

export interface Assessment {
  abilities: Ability[];
  emphasis: { kind: EmphasisKind; km: number; share: number }[];
  /** Program memuat sesi ST (selalu, jadwal 0.14). */
  stSessions: number;
}

export interface AssessmentInput {
  race: RaceTarget;
  goalSec: number;
  weeklyKm4w?: number;
  longest30dKm?: number;
  currentVdot?: number;
  completedBefore: boolean;
  program: Program | null;
  stSessions?: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function assess(i: AssessmentInput): Assessment {
  const spec = RACES[i.race];
  const rule = TIMELINE[i.race];
  const peakKm = i.program ? Math.max(0, ...i.program.weeks.map((w) => w.longRunKm)) : spec.peakLongKm;
  const longest = i.longest30dKm ?? 0;
  const warn: Ability[] = [];

  const tableMin = i.completedBefore && rule.minCompleted ? rule.minCompleted : rule.min;
  const data = dataMinWeeks(i.race, i.longest30dKm);
  if (data.weeks > tableMin || longest < spec.startLongKm) {
    warn.push({ key: "endurance", longestKm: round1(longest), peakKm, gap: peakKm > 0 ? Math.max(0, (peakKm - longest) / peakKm) : 0 });
  }

  const gaps = readinessGaps(i.race, i.weeklyKm4w ?? 0, longest);
  if (gaps.avg || gaps.longest) {
    const avg = i.weeklyKm4w ?? 0;
    const need = gaps.avg?.need ?? 0;
    warn.push({
      key: "volume",
      avgKm: round1(avg),
      needKm: need,
      ...(gaps.longest ? { longestKm: round1(longest), needLongestKm: gaps.longest.need } : {}),
      gap: Math.max(need > 0 ? (need - avg) / need : 0, gaps.longest ? (gaps.longest.need - longest) / gaps.longest.need : 0),
    });
  }
  warn.sort((a, b) => ("gap" in b ? b.gap : 0) - ("gap" in a ? a.gap : 0));

  const abilities: Ability[] = [...warn];
  if (i.currentVdot !== undefined) {
    const { required } = vdotGap(i.race, i.goalSec, i.currentVdot);
    if (required > i.currentVdot) abilities.push({ key: "quality", requiredVdot: round1(required), currentVdot: round1(i.currentVdot), gapPct: round1(((required - i.currentVdot) / i.currentVdot) * 100) });
  }

  const byKind = new Map<EmphasisKind, number>();
  let total = 0;
  for (const w of i.program?.weeks ?? [])
    for (const s of w.sessions) {
      if (s.kind === "race") continue;
      byKind.set(s.kind, (byKind.get(s.kind) ?? 0) + s.km);
      total += s.km;
    }
  const emphasis = [...byKind.entries()]
    .map(([kind, km]) => ({ kind, km: round1(km), share: total > 0 ? Math.round((km / total) * 100) : 0 }))
    .sort((a, b) => b.km - a.km)
    .slice(0, 3);

  return { abilities, emphasis, stSessions: i.stSessions ?? 0 };
}
