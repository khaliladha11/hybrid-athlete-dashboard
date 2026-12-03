"use client";

import { INTENSITY_TONE, TONES } from "@/components/ui/tones";
import { formatDateId } from "@/lib/date";
import { useLocale, useT } from "@/lib/i18n/client";
import { programDay } from "@/lib/i18n/messages/program-lib";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { PHASE_LABEL } from "@/lib/program";
import { phaseRuns, weekRows, type WizardPreview } from "@/lib/program/wizard-view";
import { PlanOverviewChart } from "../PlanOverviewChart";
import { PHASE_STYLE } from "../phase-style";

/** Langkah 6 · Ringkasan rencana: fase, grafik satu siklus, dua minggu pertama. */
export function StepSummary({ preview }: { preview: WizardPreview }) {
  const locale = useLocale();
  const t = useT(PROGRAM_SETUP).summary;
  const { program, sessions } = preview;
  const phases = phaseRuns(program);
  const firstTwo = program.weeks.slice(0, 2);
  return (
    <div className="space-y-4">
      <div>
        <p className="t-label mb-2">{t.phases}</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-[14px]">
          {phases.map((p, i) => (
            <li key={`${p.phase}-${i}`} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={`h-2.5 w-2.5 rounded-sm ${PHASE_STYLE[p.phase].fill}`} />
              <span className="text-ink">{PHASE_LABEL[p.phase]}</span>
              <span className="tabular text-muted">{t.weeksN(p.weeks)}</span>
            </li>
          ))}
        </ul>
      </div>
      <PlanOverviewChart rows={weekRows(program)} raceDate={program.raceDate} />
      <div>
        <p className="t-label mb-2">{t.firstWeeks}</p>
        <div className="space-y-3">
          {firstTwo.map((w) => (
            <div key={w.index}>
              <p className="text-[13px] font-semibold text-ink">
                {t.weekN(w.index)} · {PHASE_LABEL[w.phase]} · {formatDateId(w.start, locale)}
              </p>
              <ul className="mt-1 space-y-1">
                {sessions
                  .filter((s) => s.week === w.index)
                  .map((s) => {
                    const st = s.kind === "st-lower" || s.kind === "st-upper";
                    return (
                      <li key={s.id} className="flex gap-2 rounded-inner bg-subtle px-3 py-2 text-[14px]">
                        <span aria-hidden className={`w-1 shrink-0 self-stretch rounded-full ${st ? "bg-line-strong" : TONES[INTENSITY_TONE[s.intensity]].fill}`} />
                        <span className="min-w-0 flex-1">
                          <span className="text-muted">{programDay(s.day, locale)} · </span>
                          {s.title}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
