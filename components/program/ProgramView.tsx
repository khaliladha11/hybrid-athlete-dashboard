"use client";

import Link from "next/link";
import { useMemo } from "react";
import { BUTTON, Card } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { INTENSITY_TONE, TONES, pillClasses, type Tone } from "@/components/ui/tones";
import { ErrorState } from "@/components/ui/ErrorState";
import { InsightLink } from "@/components/profile/InsightLink";
import { addDays, formatDateId, startOfWeekMonday } from "@/lib/date";
import { DIFFICULTY_LABEL } from "@/lib/generator/types";
import type { Activity } from "@/lib/intervals/types";
import { PHASE_LABEL, currentWeekIndex, formatPaceSec, parseGoal, postRaceOffer, weekToText, type ProgramWeek } from "@/lib/program";
import { assess } from "@/lib/program/assessment";
import { programIdOf } from "@/lib/program/settings";
import { programName, weekRows } from "@/lib/program/wizard-view";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";
import { PHASE_STYLE } from "./phase-style";
import { PlanOverviewChart } from "./PlanOverviewChart";
import { ProgramList, SwitchNotice } from "./ProgramList";
import { AssessmentView } from "./wizard/StepAssessment";
import type { SessionResult } from "@/lib/program/compliance";
import type { PlannedSession } from "@/lib/program/sessions";
import { predictRaces } from "@/lib/program/prediction";
import { useProgramPlan } from "@/lib/program/use-program-plan";
import { useAthleteSettings } from "@/lib/settings-store";
import { SessionStatusChip, sessionNote } from "./SessionStatusChip";
import { PredictionCard } from "./PredictionCard";
import { PostRaceOffer, RaceWeekChecklist, countdownText } from "./RaceDay";
import { TargetForm } from "./TargetForm";
import { WeekSessions } from "./WeekSessions";
import { useLocale, useT } from "@/lib/i18n/client";
import { programDay } from "@/lib/i18n/messages/program-lib";
import { PROGRAM } from "@/lib/i18n/messages/program";
import { DAY_MONTH, formatDay, WEEKDAY_LONG } from "@/lib/i18n/format";


/**
 * Halaman Program: program aktif (header, penilaian awal, grafik satu siklus, minggu ini, semua minggu), lalu daftar
 * program dengan status & aksi (1.4.0). Tanpa program aktif: ajakan Buat program; konsumen lain berjalan tanpa program.
 */
export function ProgramView({ today, activities, oldest, longAdjust }: { today: string; activities: Activity[]; oldest: string; longAdjust?: { km: number; easy: boolean } }) {
  const plan = useProgramPlan({ activities, oldest, today });
  const locale = useLocale();
  const t = useT(PROGRAM).view;
  const { settings, program } = plan;
  // Tanggal mulai selalu dinormalkan ke Senin.
  const startDate = startOfWeekMonday(settings.startDate);
  const current = program ? currentWeekIndex(program, today) : 0;
  const currentWeek = program?.weeks.find((w) => w.index === current);
  // Status hanya ditampilkan untuk program tersimpan dan setelah data aktivitas lengkap.
  const showStatus = plan.saved && !plan.loading;
  const weekSessions = (w: number) => plan.sessions.filter((s) => s.week === w);
  const doneOf = (w: number) => weekSessions(w).filter((s) => plan.results.get(s.id)?.status === "terpenuhi").length;
  const [athlete] = useAthleteSettings();
  const prediction = useMemo(
    () => (plan.loading ? null : predictRaces({ raceResults: athlete.raceResults, activities: plan.activities, today })),
    [plan.loading, athlete.raceResults, plan.activities, today],
  );
  const predictedPace = (() => {
    const d = program && prediction?.distances.find((x) => x.distance === program.input.race);
    return d ? d.seconds / (d.meters / 1000) : undefined;
  })();
  const countdown = program && plan.saved ? countdownText(program, today, locale) : null;
  const ts = useT(PROGRAM_SETUP);
  const tr = useT(PROGRAM_REPORT);
  // Program utama tampil penuh bila aktif, atau selesai (riwayat & tawaran catat hasil lomba).
  const showDetail = plan.saved && (plan.status === "aktif" || plan.status === "selesai");
  // Penilaian awal dari kondisi yang dibekukan saat program dibuat lewat wizard.
  const initial = useMemo(() => {
    const b = settings.baseline;
    const goalSec = parseGoal(settings.goal);
    if (!b || !goalSec || !program) return null;
    return assess({
      race: settings.race,
      goalSec,
      ...(b.weeklyKm4w !== undefined ? { weeklyKm4w: b.weeklyKm4w } : {}),
      ...(b.longest30dKm !== undefined ? { longest30dKm: b.longest30dKm } : {}),
      ...(b.vdot !== undefined ? { currentVdot: b.vdot } : {}),
      completedBefore: settings.completedBefore ?? false,
      program,
      stSessions: plan.allSessions.filter((s) => s.kind === "st-lower" || s.kind === "st-upper").length,
    });
  }, [settings, program, plan.allSessions]);
  // Minggu lewat yang semua sesinya terpenuhi: oranye di grafik siklus.
  const doneWeeks = useMemo(() => {
    const out = new Set<number>();
    if (!program || !showStatus) return out;
    for (const w of program.weeks) {
      if (w.index >= current && current > 0) continue;
      const list = plan.sessions.filter((s) => s.week === w.index && s.override?.action !== "skip");
      if (list.length && list.every((s) => plan.results.get(s.id)?.status === "terpenuhi")) out.add(w.index);
    }
    return out;
  }, [program, showStatus, current, plan.sessions, plan.results]);

  return (
    <div className="@container">
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 @[56rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @[56rem]:items-start">
      <div className="contents @[56rem]:col-span-full @[56rem]:grid @[56rem]:gap-4">
        <Slot o={0}>
          <SwitchNotice plan={plan} today={today} />
        </Slot>
        <Slot o={1}>
          {!showDetail && (
        <Card title={ts.active.none} tour="program-target">
          <p className="text-[14px] text-ink">{ts.active.noneBody}</p>
          <Link href="/program/baru" className={`${BUTTON.base} ${BUTTON.lg} ${BUTTON.primary} mt-4 w-full`}>
            {ts.list.create}
          </Link>
        </Card>
      )}
        </Slot>
        <Slot o={2}>
          {showDetail && program && (
            <>{plan.saved && postRaceOffer(program, athlete.raceResults, today) && <PostRaceOffer program={program} />}</>
          )}
        </Slot>
        <Slot o={3}>
          {showDetail && program && (
            <Card
            tour="program-target"
            title={programName(settings)}
            action={<span className={pillClasses(current ? "success" : "danger")}>{current ? t.week(current, program.weeks.length) : today < startDate ? t.notStarted : t.finished}</span>}
          >
            <div className="grid grid-cols-3 gap-x-3 gap-y-3">
              <Fact label={t.raceDay} value={formatDay(locale, program.raceDate, DAY_MONTH)} sub={`${formatDay(locale, program.raceDate, WEEKDAY_LONG)}, ${program.raceDate.slice(0, 4)}`} />
              <Fact label={t.racePace} value={formatPaceSec(program.racePaceSec).replace("/km", "")} sub="/km" />
              <Fact label={t.duration} value={`${program.weeks.length}`} sub={t.weeks} />
            </div>
            {countdown && <p className="t-label tabular mt-3 text-ink">{countdown}</p>}
            {plan.saved && (
              <Link href={`/program/laporan?id=${encodeURIComponent(programIdOf(settings))}`} className="mt-2 inline-flex min-h-11 items-center text-[14px] font-semibold text-brand-ink hover:underline">
                {tr.open}
              </Link>
            )}

            <PhaseBar weeks={program.weeks} current={current} />

            {program.warnings.length > 0 && (
              <ul className="mt-4 space-y-2">
                {program.warnings.map((w) => (
                  <li key={w} className="flex gap-2 rounded-inner bg-danger-soft px-3 py-2 text-[13px] text-ink">
                    <span aria-hidden className="font-semibold text-danger-ink">
                      ✕
                    </span>
                    {w}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-[12px] text-faint">
              {plan.baseLongRunKm ? t.longStartData(plan.baseLongRunKm) : t.longStartDefault}
              {!plan.saved && t.preview}
            </p>
            {plan.error && (
              <div className="mt-3">
                <ErrorState error={plan.error} compact />
              </div>
            )}
          </Card>
          )}
        </Slot>
      </div>
      <div className="contents @[56rem]:grid @[56rem]:content-start @[56rem]:gap-4">
        <Slot o={7}>
          {showDetail && program && (
            <>{currentWeek && (
            <div id="minggu-ini" className="scroll-mt-4">
              <Card
                title={t.thisWeek(PHASE_LABEL[currentWeek.phase])}
                action={<CopyButton text={weekToText(program, currentWeek, locale)} label={t.copy} className={`${BUTTON.secondary} min-h-9 px-3 text-[13px]`} />}
              >
                {showStatus && plan.active && (
                  <div id="sesi-minggu-ini" className="mb-4 scroll-mt-4 border-b border-line pb-4 empty:hidden">
                    <WeekSessions plan={plan} today={today} where="program" longAdjust={longAdjust} />
                  </div>
                )}
                <WeekDetail week={currentWeek} sessions={weekSessions(currentWeek.index)} results={showStatus ? plan.results : undefined} />
                {currentWeek.raceWeek && <RaceWeekChecklist program={program} predictedPaceSec={predictedPace} />}
                <InsightLink />
              </Card>
            </div>
          )}</>
          )}
        </Slot>
        <Slot o={9}>
          {showDetail && program && (
            <Card title={t.allWeeks} flush className="!pb-1">
            <ul className="divide-y divide-line">
              {program.weeks.map((w) => (
                <li key={w.index}>
                  <details className="group" open={w.index === current && !currentWeek}>
                    <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-5 py-2">
                      <span className={`h-8 w-1 shrink-0 rounded-full ${PHASE_STYLE[w.phase].fill}`} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="text-body font-semibold">
                          {t.weekN(w.index)}
                          {w.index === current && <span className="ml-2 text-[12px] font-semibold text-brand-ink">{t.now}</span>}
                        </p>
                        <p className="text-[13px] text-muted">
                          <span className={`font-semibold ${PHASE_STYLE[w.phase].text}`}>{PHASE_LABEL[w.phase]}</span>
                          {w.cutback && t.cutback} · {formatDateId(w.start, locale)} · ±{w.totalKm} km
                          {showStatus && w.start <= today && (
                            <span className="tabular">
                              {" "}
                              · {t.fulfilled(doneOf(w.index), weekSessions(w.index).length)}
                            </span>
                          )}
                        </p>
                      </div>
                      <span className="text-[13px] text-faint transition-transform duration-150 ease-out group-open:rotate-90 motion-reduce:transition-none" aria-hidden>
                        ›
                      </span>
                    </summary>
                    <div className="details-body px-5 pb-4">
                      <WeekDetail week={w} sessions={weekSessions(w.index)} results={showStatus ? plan.results : undefined} />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </Card>
          )}
        </Slot>
        <Slot o={10}>
          {showDetail && program && (
            <>{plan.archived.some((a) => a.sessions.length > 0) && showStatus && (
            <Card title={t.previous} flush className="!pb-1">
              <ul className="divide-y divide-line">
                {plan.archived.filter((a) => a.sessions.length > 0).reverse().map((a) => {
                  const weeks = a.program.weeks.filter((w) => a.sessions.some((s) => s.week === w.index));
                  const done = a.sessions.filter((s) => plan.results.get(s.id)?.status === "terpenuhi").length;
                  return (
                    <li key={a.archive.id}>
                      <details className="group">
                        <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-5 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-body font-semibold">{a.program.spec.label}</p>
                            <p className="tabular text-[13px] text-muted">
                              {t.archiveLine(formatDateId(a.archive.startDate, locale), formatDateId(addDays(a.archive.endedAt, -1), locale), formatDateId(a.archive.raceDate, locale), done, a.sessions.length)}
                            </p>
                          </div>
                          <span className="text-[13px] text-faint transition-transform duration-150 ease-out group-open:rotate-90 motion-reduce:transition-none" aria-hidden>
                            ›
                          </span>
                        </summary>
                        <div className="details-body space-y-4 px-5 pb-4">
                          {weeks.map((w) => (
                            <div key={w.index}>
                              <p className="t-label mb-2">
                                {t.weekPhase(w.index, PHASE_LABEL[w.phase])}
                              </p>
                              <WeekDetail week={w} sessions={a.sessions.filter((s) => s.week === w.index)} results={plan.results} />
                            </div>
                          ))}
                        </div>
                      </details>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}</>
          )}
        </Slot>
      </div>
      <div className="contents @[56rem]:grid @[56rem]:content-start @[56rem]:gap-4">
        <Slot o={4}>
          {showDetail && program && (
            <>{plan.status === "aktif" && <TargetForm key={programIdOf(settings)} plan={plan} />}</>
          )}
        </Slot>
        <Slot o={5}>
          {showDetail && program && (
            <>{initial && (
            <Card title={ts.active.assessment}>
              <AssessmentView a={initial} race={settings.race} />
            </Card>
          )}</>
          )}
        </Slot>
        <Slot o={6}>
          {showDetail && program && (
            <PlanOverviewChart title={ts.active.cycle} rows={weekRows(program)} raceDate={program.raceDate} current={current || undefined} done={doneWeeks} />
          )}
        </Slot>
        <Slot o={8}>
          {showDetail && program && (
            <>{!plan.loading && <PredictionCard program={program} prediction={prediction} />}</>
          )}
        </Slot>
        <Slot o={11}>
          {showDetail && program && (
            <Card title={t.strength}>
            <p className="text-[14px] text-ink">{program.strengthNote}</p>
          </Card>
          )}
        </Slot>
      </div>
      <Slot o={12} full>
        <ProgramList plan={plan} today={today} />
      </Slot>
    </div>
    </div>
  );
}

function Fact({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <p className="t-label">{label}</p>
      <p className="tabular mt-1 truncate text-[20px] leading-tight font-bold">{value}</p>
      {sub && <p className="t-label mt-1">{sub}</p>}
    </div>
  );
}

function PhaseBar({ weeks, current }: { weeks: ProgramWeek[]; current: number }) {
  const phases = [...new Set(weeks.map((w) => w.phase))];
  const t = useT(PROGRAM).view;
  return (
    <div className="mt-4">
      <div className="flex gap-1" aria-hidden>
        {weeks.map((w) => (
          <span
            key={w.index}
            className={`h-2.5 flex-1 rounded-full ${PHASE_STYLE[w.phase].fill} ${w.index === current ? "ring-2 ring-ink ring-offset-2 ring-offset-surface" : ""} ${
              w.cutback ? "opacity-50" : ""
            }`}
          />
        ))}
      </div>
      <div className="t-label mt-2.5 flex flex-wrap gap-x-3 gap-y-1">
        {phases.map((p) => (
          <span key={p} className="inline-flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${PHASE_STYLE[p].fill}`} />
            {PHASE_LABEL[p]}
          </span>
        ))}
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-faint opacity-50" />
          {t.phaseCutback}
        </span>
      </div>
    </div>
  );
}

function WeekDetail({ week, sessions, results }: { week: ProgramWeek; sessions: PlannedSession[]; results?: Map<string, SessionResult> }) {
  const locale = useLocale();
  const t = useT(PROGRAM).view;
  return (
    <div className="space-y-2">
      <p className="text-[13px] text-muted">{week.focus}</p>
      <ul className="space-y-2">
        {sessions.map((s) => {
          const tone: Tone = INTENSITY_TONE[s.intensity];
          const r = results?.get(s.id);
          const note = sessionNote(r, locale);
          const st = s.kind === "st-lower" || s.kind === "st-upper";
          return (
            <li key={s.id} className="flex gap-3 rounded-inner bg-subtle px-3 py-2.5">
              <span className={`w-1 shrink-0 self-stretch rounded-full ${st ? "bg-line-strong" : TONES[tone].fill}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-body font-semibold">
                    <span className="text-muted">{programDay(s.day, locale)} {t.suggested} · </span>
                    {s.title}
                  </p>
                  {st ? (
                    <span className="t-label shrink-0 pt-1">{t.strengthTag}</span>
                  ) : (
                    <span className={`shrink-0 ${pillClasses(tone)}`}>{s.kind === "race" ? t.race : DIFFICULTY_LABEL[s.intensity]}</span>
                  )}
                </div>
                {s.detail && <p className="mt-0.5 text-[13px] text-muted">{s.detail}</p>}
                {results && ((r && r.status !== "belum") || note) && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <SessionStatusChip session={s} result={r} />
                    {note && <span className="text-[12px] text-muted">{note}</span>}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-[12px] text-faint">
        {t.weekFooter(week.totalKm, formatDateId(week.start, locale), formatDateId(addDays(week.start, 6), locale))}
      </p>
    </div>
  );
}

/** Slot grid: `order` menjaga urutan ponsel walau kolom desktop dikelompokkan lain (pembungkus kolom `display: contents` di ponsel). */
function Slot({ o, full = false, children }: { o: number; full?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ order: o }} className={`min-w-0 empty:hidden ${full ? "@[56rem]:col-span-full" : ""}`}>
      {children}
    </div>
  );
}
