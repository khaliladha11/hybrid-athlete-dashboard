"use client";

import { useId } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { addDays, formatDateId } from "@/lib/date";
import { useLocale, useT } from "@/lib/i18n/client";
import { programDay } from "@/lib/i18n/messages/program-lib";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { dayWarnings, normalizeDayPrefs, placeSessions, runsPerWeekOf, type Day, type StartChoice } from "@/lib/program/day-prefs";
import type { WizardStep } from "@/lib/program/wizard";
import { startOf } from "@/lib/program/wizard-view";
import { DayRadio, DayToggles, INPUT, Issues, type StepProps } from "./fields";

/** Langkah 3 (empat layar 3a sampai 3d): hari lari, hari long run, hari strength, mulai latihan. */
export function StepDays({ d, set, issues, today, step }: StepProps & { step: WizardStep }) {
  const t = useT(PROGRAM_SETUP).days;
  const ts = useT(PROGRAM_SETUP).start;
  const title = useT(PROGRAM_SETUP).title;
  const locale = useLocale();
  const dateId = useId();
  const run = normalizeDayPrefs({ run: d.run, long: d.long ?? "Minggu", strength: [] }).run;
  const placement = d.long && run.includes(d.long) ? placeSessions({ run: d.run, long: d.long, strength: d.strength }) : null;
  const warnings = placement ? dayWarnings(placement, d.strength.length >= 2) : [];
  const day = (x: Day) => programDay(x, locale);

  if (step === "hari-lari")
    return (
      <div className="space-y-4">
        <DayToggles label={title["hari-lari"]} value={d.run} onChange={(v) => set({ run: v, ...(d.long && !v.includes(d.long) ? { long: undefined } : {}) })} />
        <p className="text-[14px] text-ink">{t.runWhy}</p>
        {run.length >= 3 && <p className="text-[14px] text-muted">{t.runsPerWeek(runsPerWeekOf({ run, long: run[0], strength: [] }))}</p>}
        {run.length >= 5 && <p className="text-[14px] text-muted">{t.spare}</p>}
        <Issues issues={issues} field="days" />
      </div>
    );

  if (step === "hari-long")
    return (
      <div className="space-y-4">
        <DayRadio label={title["hari-long"]} options={run} value={d.long} onChange={(x) => set({ long: x })} />
        <p className="text-[13px] text-muted">{t.longHint}</p>
        <Issues issues={issues} field="days" />
        {placement && <PlacementList placement={placement} day={day} />}
        <Warnings warnings={warnings.filter((w) => w.code === "hard-gap")} day={day} />
      </div>
    );

  if (step === "hari-st")
    return (
      <div className="space-y-4">
        <DayToggles label={title["hari-st"]} value={d.strength} onChange={(v) => set({ strength: v })} />
        {d.strength.length === 0 && <p className="text-[13px] text-muted">{t.stNone}</p>}
        <Issues issues={issues} field="days" />
        {placement && <PlacementList placement={placement} day={day} st />}
        <Warnings warnings={warnings} day={day} />
      </div>
    );

  // Mulai latihan.
  const choice: "today" | "tomorrow" | "other" = typeof d.start === "string" ? d.start : "other";
  const pick = (c: "today" | "tomorrow" | "other") => set({ start: c === "other" ? { date: typeof d.start === "object" ? d.start.date : addDays(today, 2) } : (c as StartChoice) });
  const { monday, first } = startOf(d, today);
  return (
    <div className="space-y-4">
      <Segmented
        label={ts.group}
        value={choice}
        onChange={pick}
        options={[
          { value: "today", label: ts.today },
          { value: "tomorrow", label: ts.tomorrow },
          { value: "other", label: ts.other },
        ]}
      />
      {typeof d.start === "object" && (
        <label htmlFor={dateId} className="block text-[12px] text-muted">
          {ts.date}
          <input id={dateId} type="date" min={today} value={d.start.date} onChange={(e) => e.target.value && set({ start: { date: e.target.value } })} className={INPUT} />
        </label>
      )}
      <p className="text-[14px] text-ink">{ts.line(formatDateId(monday, locale), formatDateId(first, locale))}</p>
      <Issues issues={issues} field="start" />
      <Issues issues={issues} field="raceDate" />
    </div>
  );
}

function PlacementList({ placement, day, st = false }: { placement: NonNullable<ReturnType<typeof placeSessions>>; day: (d: Day) => string; st?: boolean }) {
  const t = useT(PROGRAM_SETUP).days;
  const rows: [string, Day | undefined][] = [
    [t.kind.quality, placement.quality],
    [t.kind.easy, placement.easy],
    [t.kind.recovery, placement.recovery],
    [t.kind.long, placement.long],
    ...(st
      ? ([
          [t.kind.stLower, placement.stLower],
          [t.kind.stUpper, placement.stUpper],
        ] as [string, Day][])
      : []),
  ];
  return (
    <div className="rounded-inner border border-line p-3">
      <p className="t-label mb-2">{t.placement}</p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[14px]">
        {rows
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="text-ink">{day(v!)}</dd>
            </div>
          ))}
        {placement.spare.length > 0 && (
          <div className="contents">
            <dt className="text-muted">{t.kind.spare}</dt>
            <dd className="text-ink">{placement.spare.map(day).join(", ")}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function Warnings({ warnings, day }: { warnings: ReturnType<typeof dayWarnings>; day: (d: Day) => string }) {
  const t = useT(PROGRAM_SETUP).days;
  if (!warnings.length) return null;
  return (
    <div role="note" className="space-y-1 rounded-inner bg-brand-soft px-3 py-2 text-[14px] text-brand-ink">
      {warnings.map((w) => (
        <p key={`${w.code}-${"day" in w ? w.day : w.quality}`}>{w.code === "hard-gap" ? t.hardGap(day(w.quality), day(w.long)) : w.code === "st-before-long" ? t.stBeforeLong(day(w.day)) : t.stBeforeQuality(day(w.day))}</p>
      ))}
      <p className="text-[13px]">{t.softNote}</p>
    </div>
  );
}
