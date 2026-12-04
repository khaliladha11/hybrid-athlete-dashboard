"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { Card, Chip, StatRow } from "@/components/ui/Card";
import { compactDuration, formatClock } from "@/components/ui/format";
import { pillClasses } from "@/components/ui/tones";
import { addDays } from "@/lib/date";
import { formatDay, formatNumber, DAY_MONTH, LONG_DATE } from "@/lib/i18n/format";
import { useLocale, useT } from "@/lib/i18n/client";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { RACES } from "@/lib/program";
import { predictRaces } from "@/lib/program/prediction";
import { canFreeze, predictionFor, programReport, raceLabel, reportEnd, type ProgramReport as Report, type ReportProgram } from "@/lib/program/report";
import type { PlannedSession } from "@/lib/program/sessions";
import { programIdOf, type ProgramSettings } from "@/lib/program/settings";
import { statusOf, type ProgramStatus } from "@/lib/program/status";
import { useProgramPlan, type ProgramPlan } from "@/lib/program/use-program-plan";
import type { Activity } from "@/lib/intervals/types";
import { useAthleteSettings } from "@/lib/settings-store";
import { useStSessions } from "@/lib/st-session-store";
import type { ProgramRecap } from "@/lib/program/recap";
import { ShareProgramButton } from "./ShareProgram";
import { WeeklyCompletionChart } from "./WeeklyCompletionChart";

interface Target {
  program: ReportProgram;
  sessions: PlannedSession[];
  /** Simpan rekap yang dibekukan; arsip 0.13.3 tidak dibekukan. */
  freeze?: (recap: ProgramRecap) => ProgramSettings;
}

/** Program yang dilaporkan: utama, program lain 1.4.0, atau arsip 0.13.3. */
function findTarget(plan: ProgramPlan, id: string, today: string): Target | null {
  const s = plan.settings;
  if (!plan.saved) return null;
  if (programIdOf(s) === id) {
    return {
      program: { ...s, id, status: statusOf(s, today), stored: s.status ?? "aktif" },
      sessions: plan.allSessions,
      freeze: (recap) => ({ ...s, recap }),
    };
  }
  const other = s.others?.find((o) => o.id === id);
  if (other) {
    const built = plan.archived.find((a) => a.source === "other" && a.archive.id === id);
    return {
      program: { ...other, status: statusOf(other, today), stored: other.status },
      sessions: built?.allSessions ?? [],
      freeze: (recap) => ({ ...s, others: (s.others ?? []).map((o) => (o.id === id ? { ...o, recap } : o)) }),
    };
  }
  const legacy = plan.archived.find((a) => a.source === "legacy" && a.archive.id === id);
  if (legacy) {
    const a = legacy.archive;
    return { program: { id, race: a.race, goal: a.goal, startDate: a.startDate, raceDate: a.raceDate, endedAt: a.endedAt, ...(a.activeFrom ? { activeFrom: a.activeFrom } : {}), status: "legacy" }, sessions: legacy.allSessions };
  }
  return null;
}

/**
 * Laporan program (1.4.0, PROGRAM-SETUP §4.3): header, Catatan Gita, kelengkapan dengan rincian, total, sesi per minggu,
 * dan perkiraan waktu. Angka dari modul murni `lib/program/report.ts`. Program selesai dengan data lengkap dibekukan
 * sekali (`recap`) supaya laporannya tetap utuh setelah data keluar dari jangkauan 200 hari.
 */
export function ProgramReport({ id, today, activities, oldest }: { id: string; today: string; activities: Activity[]; oldest: string }) {
  const plan = useProgramPlan({ activities, oldest, today });
  const [athlete] = useAthleteSettings();
  const stSessions = useStSessions();
  const locale = useLocale();
  const t = useT(PROGRAM_REPORT);
  const ts = useT(PROGRAM_SETUP).list;

  const target = useMemo(() => findTarget(plan, id, today), [plan, id, today]);
  const report = useMemo((): Report | null => {
    if (!target) return null;
    const p = target.program;
    // Perkiraan sekarang, atau di hari terakhir program yang sudah selesai.
    const last = addDays(reportEnd(p), -1);
    const until = today < last ? today : last;
    const pred = predictionFor(predictRaces({ raceResults: athlete.raceResults, activities: plan.activities, today: until }), p);
    return programReport({ program: p, sessions: target.sessions, results: plan.results, activities: plan.activities, stSessions, dataFrom: plan.dataFrom, today, prediction: pred, locale });
  }, [target, today, athlete.raceResults, plan.activities, plan.results, plan.dataFrom, stSessions, locale]);

  // Bekukan sekali saat data lengkap sudah dimuat.
  const shouldFreeze = !!target?.freeze && !!report && !plan.loading && !plan.error && canFreeze(target.program, plan.dataFrom, today);
  useEffect(() => {
    if (shouldFreeze && target?.freeze && report) plan.replace(target.freeze(report.recap));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldFreeze]);

  const back = (
    <Link href="/program" className="pressable -ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-[14px] font-semibold text-muted hover:text-ink">
      <span aria-hidden>‹</span>
      {t.back}
    </Link>
  );

  if (!target || !report)
    return (
      <div className="space-y-4">
        {back}
        <Card>
          <p className="text-body text-ink">{t.notFound}</p>
        </Card>
      </div>
    );

  const p = target.program;
  const name = p.event?.name || RACES[p.race].label;
  const status: ProgramStatus = p.status === "legacy" ? "diarsipkan" : p.status;
  const date = (d: string) => formatDay(locale, d, LONG_DATE);
  const { recap } = report;
  const c = recap.counts;
  const den = c.terpenuhi + c.sebagian + c.belum + c.dilewati;
  const seg = (n: number) => (den ? `${(100 * n) / den}%` : "0%");
  const dur = (sec: number) => {
    const d = compactDuration(sec, locale);
    return d ? `${d.value} ${d.unit}` : "·";
  };
  const km = (v: number) => formatNumber(locale, v);
  const pr = report.prediction;

  return (
    // Desktop (1.6.0): grid dua kolom dari lebar kontainer 56rem; header, catatan Gita, grafik minggu, dan tombol bagikan selebar penuh.
    <div className="@container">
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 @[56rem]:grid-cols-2 @[56rem]:items-start [&>*]:min-w-0 @[56rem]:[&>.rep-wide]:col-span-full">
      <div className="rep-wide">{back}</div>
      <header className="rep-wide">
        <p className="t-label">{t.title}</p>
        <h1 className="mt-1 text-[22px] leading-tight font-semibold">{name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className={status === "aktif" ? pillClasses("success") : "t-label"}>{ts.status[status]}</span>
          <span className="t-label text-ink">{raceLabel(p, locale)}</span>
          <span className="text-[13px] text-muted">{t.range(date(p.activeFrom ?? p.startDate), date(p.raceDate))}</span>
        </div>
      </header>

      {plan.loading && (
        <p className="t-label rep-wide" aria-live="polite">
          {t.loading}
        </p>
      )}

      <Card kicker={t.gita} tone="tag" className="rep-wide">
        <ul className="space-y-2">
          {report.notes.map((n) => (
            <li key={n} className="text-body text-ink">
              {n}
            </li>
          ))}
        </ul>
      </Card>

      <Card title={t.completion.title}>
        <p className={`t-display tabular ${recap.pct === null ? "text-faint" : "text-ink"}`}>{recap.pct === null ? "·" : `${recap.pct}%`}</p>
        <div
          role="img"
          aria-label={`${t.completion.title}: ${recap.pct === null ? t.completion.empty : `${recap.pct}%`}`}
          className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-subtle-strong"
        >
          <span className="h-full bg-brand" style={{ width: seg(c.terpenuhi) }} />
          <span className="h-full bg-brand opacity-45" style={{ width: seg(c.sebagian) }} />
        </div>
        {recap.pct === null && <p className="mt-2 text-[14px] text-muted">{t.completion.empty}</p>}
        <ul className="t-label mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {(["terpenuhi", "sebagian", "belum", "dilewati", "jeda"] as const).map((k) => (
            <li key={k} className="tabular">
              <span className="text-ink">{c[k]}</span> {t.completion.counts[k]}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] text-muted">{t.completion.rule}</p>
        {report.missingDataBefore && <p className="mt-1 text-[13px] text-muted">{t.completion.noData(formatDay(locale, report.missingDataBefore, DAY_MONTH))}</p>}
        {report.frozen && <p className="mt-1 text-[13px] text-muted">{t.completion.frozen(date(recap.at))}</p>}
      </Card>

      <Card title={t.totals.title}>
        <StatRow
          cols={2}
          items={[
            { label: t.totals.run, value: recap.totals.runs ? km(recap.totals.runKm) : undefined, unit: recap.totals.runs ? "km" : undefined },
            { label: t.totals.runTime, value: recap.totals.runs ? dur(recap.totals.runSec) : undefined },
            { label: t.totals.st, value: recap.totals.stCount || undefined },
            { label: t.totals.stTime, value: recap.totals.stCount ? dur(recap.totals.stMin * 60) : undefined },
            ...(recap.totals.calories ? [{ label: t.totals.calories, value: km(Math.round(recap.totals.calories.kcal)), unit: t.totals.kcal }] : []),
          ]}
        />
        <p className="mt-3 text-[13px] text-muted">{t.totals.note}</p>
        {recap.totals.calories && recap.totals.calories.withData < recap.totals.calories.of && (
          <p className="mt-1 text-[13px] text-muted">{t.totals.caloriesPartial(recap.totals.calories.withData, recap.totals.calories.of)}</p>
        )}
      </Card>

      <WeeklyCompletionChart weeks={recap.weeks} wide />

      <Card title={t.prediction.title} action={pr.now ? <ConfidenceChip c={pr.now.confidence} /> : undefined}>
        <StatRow
          cols={2}
          items={[
            { label: t.prediction.target, value: pr.goalSec ? formatClock(pr.goalSec) : undefined },
            { label: report.phase === "selesai" ? t.prediction.end : t.prediction.now, value: pr.now ? formatClock(pr.now.seconds) : undefined },
            { label: t.prediction.start, value: pr.startSec ? formatClock(pr.startSec) : undefined },
            {
              label: t.prediction.change,
              value: pr.deltaSec !== undefined && pr.trend ? (pr.trend === "same" ? t.prediction.same : `${pr.trend === "down" ? "−" : "+"}${formatClock(Math.abs(pr.deltaSec))}`) : undefined,
              unit: pr.trend === "down" ? t.prediction.down : pr.trend === "up" ? t.prediction.up : undefined,
            },
          ]}
        />
        {!pr.now && <p className="mt-3 text-[13px] text-muted">{t.prediction.empty}</p>}
        {pr.now?.source && (
          <p className="mt-3 text-[13px] text-muted">
            {pr.now.source.kind === "race"
              ? t.prediction.fromRace(pr.now.source.distance.toUpperCase(), formatDay(locale, pr.now.source.date, DAY_MONTH))
              : t.prediction.fromRun(pr.now.source.name, formatDay(locale, pr.now.source.date, DAY_MONTH))}
          </p>
        )}
        {!pr.startSec && <p className="mt-1 text-[13px] text-muted">{t.prediction.noBaseline}</p>}
      </Card>

      <div className="rep-wide">
        <ShareProgramButton report={report} program={p} />
      </div>
    </div>
    </div>
  );
}

function ConfidenceChip({ c }: { c: "tinggi" | "sedang" | "rendah" }) {
  const label = useT(PROGRAM_REPORT).prediction.confidence[c];
  if (c === "rendah") return <Chip>{label}</Chip>;
  return <span className={pillClasses(c === "tinggi" ? "success" : "warning")}>{label}</span>;
}
