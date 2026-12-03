"use client";

import { useId } from "react";
import { Segmented } from "@/components/ui/Segmented";
import { Switch } from "@/components/ui/Switch";
import { TimePicker } from "@/components/ui/TimePicker";
import { addDays } from "@/lib/date";
import { useT } from "@/lib/i18n/client";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { RACES, formatGoal, goalFromProfile, parseGoal } from "@/lib/program";
import { CUSTOM_KM, DEFAULT_TZ, DISTANCES, raceOf, type Distance } from "@/lib/program/wizard";
import { useResolvedProfile } from "@/lib/settings-store";
import { INPUT, Issues, type StepProps } from "./fields";

const TIME_ZONES = [DEFAULT_TZ, "Asia/Makassar", "Asia/Jayapura", "Asia/Singapore", "Asia/Kuala_Lumpur", "Asia/Bangkok", "Asia/Tokyo", "Australia/Sydney", "Europe/London", "Europe/Berlin", "America/New_York", "UTC"];

const distLabel = (d: Distance, custom: string) => (d === "custom" ? custom : d === "hm" ? "HM" : d === "fm" ? "FM" : RACES[d].short);

/** Langkah 1 · Acara: nama, jarak, Hari H & jam start, lokasi, target waktu, jadikan aktif. */
export function StepEvent({ d, set, issues, today, activeName }: StepProps & { activeName: string | null }) {
  const t = useT(PROGRAM_SETUP).event;
  const p = useResolvedProfile();
  const ids = { name: useId(), km: useId(), date: useId(), time: useId(), tz: useId(), loc: useId() };
  const race = raceOf(d);
  const goalSec = parseGoal(d.goal) ?? 0;

  const pickDistance = (dist: Distance) => {
    if (dist === d.distance) return;
    if (dist === "custom") return set({ distance: dist, customKm: d.customKm ?? 15 });
    set({ distance: dist, goal: formatGoal(goalFromProfile(dist, p)) });
  };

  return (
    <div className="space-y-5">
      <label htmlFor={ids.name} className="block text-[12px] text-muted">
        {t.name}
        <input
          id={ids.name}
          type="text"
          value={d.name}
          maxLength={60}
          autoComplete="off"
          placeholder={t.namePlaceholder}
          onChange={(e) => set({ name: e.target.value })}
          className={INPUT}
        />
      </label>

      <Segmented label={t.distance} value={d.distance} onChange={pickDistance} wrap options={DISTANCES.map((x) => ({ value: x, label: distLabel(x, t.custom) }))} />
      {d.distance === "custom" && (
        <div>
          <label htmlFor={ids.km} className="block text-[12px] text-muted">
            {t.customKm}
            <input
              id={ids.km}
              type="number"
              inputMode="decimal"
              min={CUSTOM_KM[0]}
              max={CUSTOM_KM[1]}
              step={0.1}
              value={d.customKm ?? ""}
              aria-describedby={`${ids.km}-hint`}
              onChange={(e) => set({ customKm: e.target.value === "" ? undefined : Number(e.target.value) })}
              className={INPUT}
            />
          </label>
          <p id={`${ids.km}-hint`} className="mt-1 text-[13px] text-muted">
            {t.customUses(RACES[race].label)}
          </p>
          <Issues issues={issues} field="customKm" />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label htmlFor={ids.date} className="block text-[12px] text-muted">
          {t.raceDate}
          <input id={ids.date} type="date" min={addDays(today, 1)} value={d.raceDate ?? ""} onChange={(e) => set({ raceDate: e.target.value || undefined, riskAck: false })} className={INPUT} />
        </label>
        <label htmlFor={ids.time} className="block text-[12px] text-muted">
          {t.startTime} <span className="text-faint">· {t.optional}</span>
          <input id={ids.time} type="time" value={d.startTime ?? ""} onChange={(e) => set({ startTime: e.target.value || undefined })} className={INPUT} />
        </label>
      </div>
      <Issues issues={issues} field="raceDate" />
      <label htmlFor={ids.tz} className="block text-[12px] text-muted">
        {t.timeZone}
        <select id={ids.tz} value={d.timeZone} onChange={(e) => set({ timeZone: e.target.value })} className={INPUT}>
          {(TIME_ZONES.includes(d.timeZone) ? TIME_ZONES : [d.timeZone, ...TIME_ZONES]).map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
      </label>
      <label htmlFor={ids.loc} className="block text-[12px] text-muted">
        {t.location}
        <input id={ids.loc} type="text" maxLength={60} autoComplete="off" value={d.location ?? ""} onChange={(e) => set({ location: e.target.value || undefined })} className={INPUT} />
      </label>

      <div>
        <p className="t-label">{t.goal}</p>
        <TimePicker aria-label={t.goal} format="hms" maxHours={race === "fm" ? 7 : race === "hm" ? 4 : 2} value={goalSec} onChange={(s) => set({ goal: formatGoal(s) })} units className="mt-1" />
        <Issues issues={issues} field="goal" />
      </div>

      <Switch
        checked={d.makeActive}
        onChange={(v) => set({ makeActive: v })}
        label={t.makeActive}
        description={!d.makeActive ? t.makeActiveOff : activeName ? t.willDeactivate(activeName) : undefined}
      />
    </div>
  );
}
