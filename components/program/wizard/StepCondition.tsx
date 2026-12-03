"use client";

import { useId } from "react";
import { Switch } from "@/components/ui/Switch";
import { TimePicker } from "@/components/ui/TimePicker";
import { formatDateId } from "@/lib/date";
import { useLocale, useT } from "@/lib/i18n/client";
import { formatNumber } from "@/lib/i18n/format";
import { PROGRAM } from "@/lib/i18n/messages/program";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { RACES, formatGoal } from "@/lib/program";
import type { ProgramBaseline } from "@/lib/program/settings";
import { eventKm, raceOf } from "@/lib/program/wizard";
import type { DataCondition } from "@/lib/program/wizard-view";
import { INPUT, OriginTag, type StepProps } from "./fields";

type Key = NonNullable<ProgramBaseline["edited"]>[number];

/** Langkah 2 · Kondisi saat ini: dari data, masing-masing bisa diubah (penanda DARI DATA / DIUBAH). */
export function StepCondition({ d, set, data }: StepProps & { data: DataCondition }) {
  const t = useT(PROGRAM_SETUP).condition;
  const tp = useT(PROGRAM).prediction;
  const locale = useLocale();
  const ids = { km: useId(), long: useId() };
  const edited = (k: Key) => d.edited.includes(k);
  const edit = (k: Key, v: number | boolean | undefined) => set({ [k]: v, edited: edited(k) ? d.edited : [...d.edited, k] });
  const reset = (k: Key) => set({ [k]: data[k], edited: d.edited.filter((x) => x !== k) });
  const hasData = data.weeklyKm4w !== undefined || data.longest30dKm !== undefined || data.prediction !== null;
  const label = d.distance === "custom" ? `${formatNumber(locale, eventKm(d))} km` : RACES[raceOf(d)].short;
  const src = data.prediction?.source;
  const sourceText = src
    ? src.kind === "race"
      ? tp.fromRace(RACES[src.distance as keyof typeof RACES]?.short ?? src.distance, formatGoal(src.seconds), formatDateId(src.date, locale))
      : tp.fromRun(src.name, formatNumber(locale, Math.round(src.meters / 100) / 10), formatGoal(src.seconds), formatDateId(src.date, locale))
    : null;

  const numRow = (k: "weeklyKm4w" | "longest30dKm", id: string, text: string) => (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[12px] text-muted">
          {text}
        </label>
        {(d[k] !== undefined || edited(k)) && <OriginTag edited={edited(k)} />}
      </div>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          max={300}
          step={0.5}
          placeholder={t.empty}
          value={d[k] ?? ""}
          onChange={(e) => edit(k, e.target.value === "" ? undefined : Math.max(0, Number(e.target.value)))}
          className={`${INPUT} flex-1`}
        />
        <span className="mt-1 text-[13px] text-muted">{t.km}</span>
      </div>
      {edited(k) && data[k] !== undefined && (
        <button type="button" onClick={() => reset(k)} className="pressable mt-1 inline-flex min-h-11 items-center text-[13px] font-semibold text-brand-ink">
          {t.useData} · {formatNumber(locale, data[k]!)} {t.km}
        </button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {!hasData && <p className="rounded-inner bg-subtle px-3 py-2 text-[14px] text-ink">{t.noData}</p>}
      {numRow("weeklyKm4w", ids.km, t.weeklyKm)}
      {numRow("longest30dKm", ids.long, t.longest)}
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <p className="t-label">{t.prediction(label)}</p>
          {(d.predictionSec !== undefined || edited("predictionSec")) && <OriginTag edited={edited("predictionSec")} />}
        </div>
        <TimePicker
          aria-label={t.prediction(label)}
          format="hms"
          maxHours={raceOf(d) === "fm" ? 7 : raceOf(d) === "hm" ? 4 : 2}
          value={d.predictionSec ?? 0}
          placeholder={d.predictionSec === undefined}
          onChange={(s) => edit("predictionSec", s > 0 ? s : undefined)}
          units
          className="mt-1"
        />
        {!edited("predictionSec") && sourceText && data.prediction && (
          <p className="mt-1 text-[13px] text-muted">
            {t.source(sourceText)} {tp.confidence[data.prediction.confidence]}.
          </p>
        )}
        {edited("predictionSec") && data.predictionSec !== undefined && (
          <button type="button" onClick={() => reset("predictionSec")} className="pressable mt-1 inline-flex min-h-11 items-center text-[13px] font-semibold text-brand-ink">
            {t.useData} · {formatGoal(data.predictionSec)}
          </button>
        )}
      </div>
      <Switch
        checked={d.completedBefore ?? false}
        onChange={(v) => edit("completedBefore", v)}
        label={t.completed}
        description={<OriginTag edited={edited("completedBefore")} />}
      />
    </div>
  );
}
