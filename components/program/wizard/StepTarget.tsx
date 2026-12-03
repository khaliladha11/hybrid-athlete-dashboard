"use client";

import { formatDateId } from "@/lib/date";
import type { RaceResult } from "@/lib/athlete-settings";
import { useLocale, useT } from "@/lib/i18n/client";
import { formatNumber } from "@/lib/i18n/format";
import { PROGRAM } from "@/lib/i18n/messages/program";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { formatGoal } from "@/lib/program";
import { READINESS_MIN, phaseSummary, spacingWarnings, vdotGap } from "@/lib/program/timeline";
import { raceOf, templateGoalSec } from "@/lib/program/wizard";
import { startOf, wizardTimeline, type WizardPreview } from "@/lib/program/wizard-view";
import type { Confidence } from "@/lib/program/prediction";
import { BAND_CELL, RaceDatePicker } from "../RaceDatePicker";
import { Issues, type StepProps } from "./fields";

/**
 * Langkah 4 · Target: pemilih Hari H 0.13.3 dengan kondisi langkah 2, kesiapan (D), jarak antar lomba (E), dan
 * target vs perkiraan sekarang tanpa vonis (P3c). Band merah butuh centang; tidak bisa disusun memblokir.
 */
export function StepTarget({ d, set, issues, today, preview, raceResults, currentVdot, confidence }: StepProps & { preview: WizardPreview | null; raceResults: RaceResult[]; currentVdot?: number; confidence?: Confidence }) {
  const locale = useLocale();
  const t = useT(PROGRAM_SETUP).target;
  const tt = useT(PROGRAM).target;
  const bandText = useT(PROGRAM).picker.band;
  const conf = useT(PROGRAM).prediction.confidence;
  const tc = useT(PROGRAM_SETUP).condition;
  const km = (v: number) => formatNumber(locale, v);
  const race = raceOf(d);
  const timeline = wizardTimeline(d, today, locale);
  const band = d.raceDate ? timeline.bandOf(d.raceDate) : null;
  const { monday } = startOf(d, today);
  const goalSec = templateGoalSec(d);
  const gap = goalSec ? vdotGap(race, goalSec, currentVdot) : null;
  const spacing = d.raceDate ? spacingWarnings(race, raceResults, monday, d.raceDate, locale) : [];
  const need = race === "hm" || race === "fm" ? READINESS_MIN[race] : null;
  const peak = preview ? Math.max(...preview.program.weeks.map((w) => w.longRunKm)) : 0;
  const pts = gap?.current !== undefined ? gap.required - gap.current : null;

  return (
    <div className="space-y-4">
      <RaceDatePicker key={`${race}-${monday}`} value={d.raceDate ?? timeline.earliestDate} onChange={(x) => set({ raceDate: x, riskAck: false })} bandOf={timeline.bandOf} earliestDate={timeline.earliestDate} />
      {band && d.raceDate && (
        <div className={`rounded-inner px-3 py-2 ${BAND_CELL[band.band]}`} role="status">
          <p className="text-[14px] font-semibold">{tt.bandLine(formatDateId(d.raceDate, locale), band.weeks, bandText[band.band])}</p>
          {band.reasons.map((r) => (
            <p key={r} className="mt-1 text-[13px]">
              {r}
            </p>
          ))}
        </div>
      )}
      <p className="text-[12px] text-faint">{tt.colorsNote}</p>

      {band && band.band !== "blocked" && (
        <div className="space-y-3 rounded-inner border border-line p-3">
          <p className="t-label text-ink">{phaseSummary(race, band.mainWeeks, band.preBaseWeeks, locale)}</p>
          {preview && (
            <p className="text-[14px]">
              <span className="text-muted">{tt.peak}</span>
              <span className="tabular font-semibold">{km(peak)} km</span>
            </p>
          )}
          {preview?.program.cappedWarning && <p className="text-[13px] text-ink">{preview.program.cappedWarning}</p>}
          {need && (
            <ul className="space-y-1 text-[13px]" aria-label={tt.readiness}>
              {[
                { label: tc.weeklyKm, have: d.weeklyKm4w ?? 0, min: need.avgKm },
                { label: tc.longest, have: d.longest30dKm ?? 0, min: need.longestKm },
              ].map((c) => (
                <li key={c.label} className="flex gap-2">
                  <span aria-hidden className={c.have >= c.min ? "text-success-ink" : "text-danger-ink"}>
                    {c.have >= c.min ? "✓" : "✕"}
                  </span>
                  <span className="min-w-0 flex-1">
                    {c.label} <span className="tabular text-muted">· {km(c.have)} / {km(c.min)} km</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {spacing.map((n) => (
            <p key={n} className="text-[13px] text-ink">
              {n}
            </p>
          ))}
          {gap && goalSec && (
            <p className="text-[13px] text-muted">
              {t.goalVsNow(formatGoal(goalSec), formatNumber(locale, Math.round(gap.required * 10) / 10))}{" "}
              {gap.current !== undefined && d.predictionSec ? (
                <>
                  {t.now(formatGoal(d.predictionSec), formatNumber(locale, gap.current), d.edited.includes("predictionSec") || !confidence ? tc.edited.toLowerCase() : conf[confidence].toLowerCase())}{" "}
                  {pts !== null && pts > 0 ? t.gap(formatNumber(locale, Math.round(pts * 10) / 10), formatNumber(locale, Math.round((pts / gap.current) * 1000) / 10)) : t.ahead}
                </>
              ) : (
                t.noPrediction
              )}{" "}
              {t.weeks(band.weeks)}
            </p>
          )}
        </div>
      )}

      {band?.band === "red" && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[14px] text-ink">
          <input type="checkbox" checked={d.riskAck} onChange={(e) => set({ riskAck: e.target.checked })} className="h-5 w-5 accent-[var(--color-brand)]" />
          {tt.ack}
        </label>
      )}
      <Issues issues={issues} field="band" />
      <Issues issues={issues} field="raceDate" />
    </div>
  );
}
