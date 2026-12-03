"use client";

import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { TimePicker } from "@/components/ui/TimePicker";
import { useT } from "@/lib/i18n/client";
import { PROGRAM } from "@/lib/i18n/messages/program";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { RACES, formatGoal, parseGoal } from "@/lib/program";
import { programIdOf } from "@/lib/program/settings";
import type { ProgramPlan } from "@/lib/program/use-program-plan";
import { timeForVdot, vdot } from "@/lib/run-zones";

/**
 * Program › Target (1.4.0): target waktu program aktif, tersimpan langsung. Program baru, jarak, Hari H, dan hari
 * latihan lewat wizard (`/program/baru`, PROGRAM-SETUP §4.1); saran Hari H 0.13.3 ada di langkah Target wizard.
 * Jarak custom: target ditampilkan & diisi untuk jarak acara, disimpan setara di jarak templat (Q1).
 */
export function TargetForm({ plan }: { plan: ProgramPlan }) {
  const { settings } = plan;
  const t = useT(PROGRAM).target;
  const ta = useT(PROGRAM_SETUP).active;
  const tplM = RACES[settings.race].km * 1000;
  const customM = settings.event?.customKm ? settings.event.customKm * 1000 : null;
  const stored = parseGoal(settings.goal) ?? 0;
  const shown = customM && stored ? Math.round(timeForVdot(customM, vdot(tplM, stored))) : stored;
  const save = (s: number) => {
    if (s <= 0) return;
    const tpl = customM ? Math.round(timeForVdot(tplM, vdot(customM, s))) : s;
    plan.save({ goal: formatGoal(tpl) });
  };
  const maxHours = settings.race === "fm" ? 7 : settings.race === "hm" ? 4 : 2;
  return (
    <Card title={t.title}>
      <p className="t-label">{t.goal}</p>
      <TimePicker aria-label={t.goal} format="hms" maxHours={maxHours} value={shown} onChange={save} units className="mt-1" />
      <p className="mt-3 text-[12px] text-faint">{ta.editNote}</p>
      <Link href={`/program/baru?mode=rebuild&from=${encodeURIComponent(programIdOf(settings))}`} className="pressable mt-1 inline-flex min-h-11 items-center text-body font-semibold text-brand-ink">
        {ta.rebuild}
      </Link>
    </Card>
  );
}
