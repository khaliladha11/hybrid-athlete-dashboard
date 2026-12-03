import type { Metadata } from "next";
import { ProgramWizard } from "@/components/program/wizard/ProgramWizard";
import { todayWib } from "@/lib/date";
import { getActivities } from "@/lib/intervals/data-source";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { getLocale } from "@/lib/i18n/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: PROGRAM_SETUP[await getLocale()].meta };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const ID_RE = /^[\w.-]{1,80}$/;

/**
 * Wizard "Buat program" (1.4.0), layar penuh tanpa navigasi tab. `?mode=duplicate|rebuild&from={id}` mengisi wizard
 * dari program yang ada. Aktivitas 90 hari dari server untuk kondisi langkah 2; API key tetap di server.
 */
export default async function NewProgramPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const today = todayWib();
  const params = await searchParams;
  const m = one(params.mode);
  const from = one(params.from);
  const mode = m === "duplicate" || m === "rebuild" ? m : undefined;
  const sourceId = mode && from && ID_RE.test(from) ? from : undefined;
  const acts = await getActivities(90, today);
  return <ProgramWizard today={today} activities={acts.ok ? acts.data : []} {...(mode && sourceId ? { mode, sourceId } : {})} />;
}
