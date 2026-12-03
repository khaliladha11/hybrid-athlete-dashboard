"use client";

import { useLocale, useT } from "@/lib/i18n/client";
import { PROGRAM } from "@/lib/i18n/messages/program";
import { programDay } from "@/lib/i18n/messages/program-lib";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { DAYS, type Day } from "@/lib/program/day-prefs";
import { CUSTOM_KM, type WizardDraft, type WizardIssue } from "@/lib/program/wizard";

export type SetDraft = (patch: Partial<WizardDraft>) => void;

export interface StepProps {
  d: WizardDraft;
  set: SetDraft;
  issues: WizardIssue[];
  today: string;
}

export const INPUT = "mt-1 block min-h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-base text-ink focus:border-brand";

/** Pesan untuk satu masalah langkah. */
export function useIssueText() {
  const t = useT(PROGRAM_SETUP).issue;
  return (i: WizardIssue): string => {
    switch (i.field) {
      case "name":
        return t.nameRequired;
      case "customKm":
        return t.customRange(CUSTOM_KM[0], CUSTOM_KM[1]);
      case "raceDate":
        return i.code === "required" ? t.raceRequired : i.code === "past" ? t.racePast : t.raceBeforeStart;
      case "goal":
        return t.goalInvalid;
      case "days":
        return i.issue.code === "min-run" ? t.minRun(i.issue.min) : i.issue.code === "long-not-run" ? t.longNotRun : t.strengthOne;
      case "start":
        return t.startPast;
      case "band":
        return i.code === "blocked" ? t.blocked : t.riskAck;
    }
  };
}

/** Pesan masalah untuk satu field. "Wajib diisi" tidak ditulis sebelum diisi: tombol Lanjut yang menunggu. */
export function Issues({ issues, field, id }: { issues: WizardIssue[]; field: WizardIssue["field"]; id?: string }) {
  const text = useIssueText();
  const mine = issues.filter((i) => i.field === field && !("code" in i && i.code === "required"));
  if (!mine.length) return null;
  return (
    <p id={id} className="mt-1 text-[13px] text-danger-ink">
      {mine.map(text).join(" ")}
    </p>
  );
}

/** Chip hari ≥ 44px, `aria-pressed` (pilih beberapa). */
export function DayToggles({ label, value, onChange, disabled = [] }: { label: string; value: Day[]; onChange: (v: Day[]) => void; disabled?: Day[] }) {
  const locale = useLocale();
  const dow = useT(PROGRAM).picker.dow;
  return (
    <fieldset>
      <legend className="t-label mb-2">{label}</legend>
      <div className="grid grid-cols-7 gap-1.5">
        {DAYS.map((day, i) => {
          const on = value.includes(day);
          const off = disabled.includes(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              disabled={off}
              onClick={() => onChange(on ? value.filter((x) => x !== day) : [...value, day])}
              className={`pressable inline-flex min-h-11 min-w-0 items-center justify-center rounded-control border px-0.5 text-[14px] disabled:opacity-40 ${
                on ? "border-brand bg-brand-soft font-semibold text-brand-ink" : "border-line-strong bg-surface text-muted hover:text-ink"
              }`}
            >
              <span aria-hidden>{dow[i]}</span>
              <span className="sr-only">{programDay(day, locale)}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Pilih satu hari dari daftar (radio group). */
export function DayRadio({ label, options, value, onChange }: { label: string; options: Day[]; value?: Day; onChange: (d: Day) => void }) {
  const locale = useLocale();
  const dow = useT(PROGRAM).picker.dow;
  return (
    <fieldset>
      <legend className="t-label mb-2">{label}</legend>
      <div role="radiogroup" aria-label={label} className="grid grid-cols-7 gap-1.5">
        {options.map((day) => {
          const on = value === day;
          return (
            <button
              key={day}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(day)}
              className={`pressable inline-flex min-h-11 min-w-0 items-center justify-center rounded-control border px-0.5 text-[14px] ${
                on ? "border-brand bg-brand-soft font-semibold text-brand-ink" : "border-line-strong bg-surface text-muted hover:text-ink"
              }`}
            >
              <span aria-hidden>{dow[DAYS.indexOf(day)]}</span>
              <span className="sr-only">{programDay(day, locale)}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Penanda asal nilai: label mono, tidak hanya warna. */
export function OriginTag({ edited }: { edited: boolean }) {
  const t = useT(PROGRAM_SETUP).condition;
  return <span className={`t-label shrink-0 ${edited ? "text-brand-ink" : ""}`}>{edited ? t.edited : t.fromData}</span>;
}
