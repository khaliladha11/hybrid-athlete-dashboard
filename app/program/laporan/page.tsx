import type { Metadata } from "next";
import { SnapshotTime } from "@/components/offline/SnapshotTime";
import { ProgramReport } from "@/components/program/report/ProgramReport";
import { addDays, todayWib } from "@/lib/date";
import { getActivities } from "@/lib/intervals/data-source";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";
import { getLocale } from "@/lib/i18n/server";
import { MAX_RANGE_DAYS } from "@/lib/program/range";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: PROGRAM_REPORT[await getLocale()].meta };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const ID_RE = /^[\w.-]{1,80}$/;

/**
 * Laporan program (1.4.0, PROGRAM-SETUP §4.3) untuk program `?id=`. Aktivitas sejauh jangkauan API (200 hari) dari
 * server; program dan kepatuhan dibaca dari perangkat di client.
 */
export default async function ProgramReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const today = todayWib();
  const raw = one((await searchParams).id);
  const id = raw && ID_RE.test(raw) ? raw : "";
  const acts = await getActivities(MAX_RANGE_DAYS, today);
  return (
    <div className="space-y-4">
      <SnapshotTime at={new Date().toISOString()} />
      <ProgramReport id={id} today={today} activities={acts.ok ? acts.data : []} oldest={addDays(today, -(MAX_RANGE_DAYS - 1))} />
    </div>
  );
}
