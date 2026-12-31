"use client";

import Link from "next/link";
import type { Activity } from "@/lib/intervals/types";
import { PHASE_LABEL, currentWeekIndex, postRaceOffer } from "@/lib/program";
import { weekSummary } from "@/lib/program/compliance";
import { useProgramPlan } from "@/lib/program/use-program-plan";
import { useAthleteSettings } from "@/lib/settings-store";
import { PostRaceOffer, countdownText } from "./RaceDay";
import { WeekSessions } from "./WeekSessions";
import { useLocale } from "@/lib/i18n/client";
import { PROGRAM_LIB } from "@/lib/i18n/messages/program-lib";

/**
 * Ringkasan minggu program di Profil (docs/PROGRAM-HIDUP.md §4.3):
 * `MINGGU 5/12 · BUILD · 3/5 SESI · LONG RUN 14 KM ✓`, hitung mundur lomba (§4.9), dan "Sesi minggu ini" (0.14.3:
 * sesi sisa, saran untuk hari ini, lewati, catatan akhir minggu).
 * Tanpa program aktif tidak tampil, kecuali tawaran mencatat hasil sampai 14 hari setelah lomba.
 */
export function ProgramWeekSummary({ activities, oldest, today }: { activities: Activity[]; oldest: string; today: string }) {
  const plan = useProgramPlan({ activities, oldest, today });
  const [athlete] = useAthleteSettings();
  const locale = useLocale();
  const program = plan.program;
  if (!plan.saved || !program || plan.loading) return null;
  // Setelah lomba (H+1 masih terhitung aktif) ringkasan diganti tawaran mencatat hasil.
  if (postRaceOffer(program, athlete.raceResults, today)) return <PostRaceOffer program={program} />;
  if (!plan.active) return null;
  const index = currentWeekIndex(program, today);
  const week = program.weeks.find((w) => w.index === index);
  if (!week) return null;
  const sum = weekSummary(plan.sessions, plan.results, index);
  const long = sum.longRun;
  const longText = long
    ? `${week.raceWeek ? "Lomba" : "Long run"} ${long.km ?? "·"} km${long.status === "terpenuhi" ? " ✓" : long.status === "sebagian" ? " · sebagian" : long.status === "dilewati" ? " · dilewati" : ""}`
    : null;
  const parts = [PROGRAM_LIB[locale].summary.week(index, program.weeks.length), PHASE_LABEL[week.phase], PROGRAM_LIB[locale].summary.sessions(sum.done, sum.total), longText].filter(Boolean);
  const countdown = countdownText(program, today, locale);
  return (
    <div className="space-y-2 rounded-card border border-line bg-surface p-2 shadow-card">
      <Link
        href="/program#minggu-ini"
        className="pressable flex min-h-12 items-center gap-3 rounded-inner px-2 py-1.5 hover:bg-subtle"
      >
        <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-brand" />
        {/* Tanpa aria-label: nama tautan selalu memuat teks yang terlihat (WCAG 2.5.3). */}
        <span className="min-w-0 flex-1">
          <span className="sr-only">{`Program ${program.spec.label}: `}</span>
          <span className="t-label tabular block text-ink">{parts.join(" · ")}</span>
          {countdown && <span className="t-label tabular mt-1 block">{countdown}</span>}
          <span className="sr-only">{`. ${PROGRAM_LIB[locale].summary.open}`}</span>
        </span>
        <span aria-hidden className="text-[13px] text-faint">
          ›
        </span>
      </Link>
      <div className="px-2 pb-2">
        <WeekSessions plan={plan} today={today} where="profile" />
      </div>
    </div>
  );
}
