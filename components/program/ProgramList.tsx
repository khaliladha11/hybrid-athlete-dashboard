"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { BUTTON, Card } from "@/components/ui/Card";
import { pillClasses, type Tone } from "@/components/ui/tones";
import { formatDateId } from "@/lib/date";
import { orphanText, orphanedSends } from "@/lib/intervals/send-status";
import { forgetSent, sendToCalendar, useSent } from "@/lib/intervals/send-store";
import { useLocale, useT } from "@/lib/i18n/client";
import { formatNumber } from "@/lib/i18n/format";
import { INTERVALS } from "@/lib/i18n/messages/intervals";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { PREF_KEYS } from "@/lib/preference-keys";
import { useStoredString } from "@/lib/preferences";
import { RACES } from "@/lib/program";
import { activate, archive, deactivate, listPrograms, type ProgramEntry, type ProgramStatus, type Result, type SwitchNotice as Notice } from "@/lib/program/status";
import type { ProgramPlan } from "@/lib/program/use-program-plan";

type Action = "activate" | "deactivate" | "archive";

const STATUS_TONE: Record<ProgramStatus, Tone | null> = { aktif: "success", nonaktif: null, selesai: null, diarsipkan: null };
const nameOf = (e: Pick<ProgramEntry, "race" | "event">) => e.event?.name || RACES[e.race].label;

/**
 * Daftar program (1.4.0, PROGRAM-SETUP §4.2): Aktif (maks 1), Nonaktif, Selesai & arsip. Aksi dengan konfirmasi di
 * tempat: Aktifkan (menyebut program yang akan dinonaktifkan), Nonaktifkan, Susun ulang dari minggu ini, Duplikat
 * dengan tanggal baru, Arsipkan. Transisi lewat modul murni `lib/program/status.ts`.
 */
export function ProgramList({ plan, today }: { plan: ProgramPlan; today: string }) {
  const locale = useLocale();
  const t = useT(PROGRAM_SETUP).list;
  const entries = useMemo(() => (plan.saved ? listPrograms(plan.settings, today) : []), [plan.saved, plan.settings, today]);
  const active = entries.find((e) => e.status === "aktif") ?? null;
  const [open, setOpen] = useState<string | null>(null);
  const [ask, setAsk] = useState<{ id: string; action: Action } | null>(null);
  const [msg, setMsg] = useState("");

  const run = (e: ProgramEntry, action: Action) => {
    const now = new Date().toISOString();
    const r: Result = action === "activate" ? activate(plan.settings, e.id, today, now) : action === "deactivate" ? deactivate(plan.settings, today, now) : archive(plan.settings, e.id, today, now);
    setAsk(null);
    setOpen(null);
    if (!r.ok) return setMsg(t.refused[r.reason]);
    plan.replace(r.settings);
    setMsg(action === "activate" ? t.done.activated(nameOf(e)) : action === "deactivate" ? t.done.deactivated(nameOf(e)) : t.done.archived(nameOf(e)));
  };

  const question = (e: ProgramEntry, action: Action) =>
    action === "deactivate" ? t.deactivateAsk : action === "archive" ? t.archiveAsk(nameOf(e)) : active && active.id !== e.id ? t.switchAsk(nameOf(e), nameOf(active)) : t.activateAsk(nameOf(e));

  const groups: [keyof typeof t.groups, ProgramEntry[]][] = [
    ["aktif", entries.filter((e) => e.status === "aktif")],
    ["nonaktif", entries.filter((e) => e.status === "nonaktif")],
    ["selesai", entries.filter((e) => e.status === "selesai" || e.status === "diarsipkan")],
  ];
  const dist = (e: ProgramEntry) => (e.event?.customKm ? `${formatNumber(locale, e.event.customKm)} km` : RACES[e.race].short);

  return (
    <Card title={t.title} action={<Link href="/program/baru" className={`${BUTTON.base} ${BUTTON.secondary} min-h-9 px-3 text-[13px]`}>{t.create}</Link>}>
      {!active && <SentCleanup plan={plan} today={today} />}
      {entries.length === 0 ? (
        <p className="text-[14px] text-muted">{t.empty}</p>
      ) : (
        <div className="space-y-4">
          {groups
            .filter(([, list]) => list.length > 0)
            .map(([g, list]) => (
              <section key={g} aria-label={t.groups[g]}>
                <p className="t-label mb-1">{t.groups[g]}</p>
                <ul className="divide-y divide-line">
                  {list.map((e) => (
                    <Row
                      key={`${e.where}-${e.id}`}
                      e={e}
                      name={nameOf(e)}
                      line={t.row(dist(e), formatDateId(e.raceDate, locale))}
                      open={open === e.id}
                      onToggle={() => (setOpen(open === e.id ? null : e.id), setAsk(null))}
                      ask={ask?.id === e.id ? ask.action : null}
                      question={ask?.id === e.id ? question(e, ask.action) : ""}
                      onAsk={(action) => setAsk({ id: e.id, action })}
                      onCancel={() => setAsk(null)}
                      onConfirm={() => ask && run(e, ask.action)}
                    />
                  ))}
                </ul>
              </section>
            ))}
        </div>
      )}
      <p role="status" aria-live="polite" className="mt-2 text-[13px] text-ink empty:hidden">
        {msg}
      </p>
    </Card>
  );
}

function Row({
  e,
  name,
  line,
  open,
  onToggle,
  ask,
  question,
  onAsk,
  onCancel,
  onConfirm,
}: {
  e: ProgramEntry;
  name: string;
  line: string;
  open: boolean;
  onToggle: () => void;
  ask: Action | null;
  question: string;
  onAsk: (a: Action) => void;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const t = useT(PROGRAM_SETUP).list;
  const report = useT(PROGRAM_REPORT).open;
  const panel = useId();
  const tone = STATUS_TONE[e.status];
  const href = (mode: "rebuild" | "duplicate") => `/program/baru?mode=${mode}&from=${encodeURIComponent(e.id)}`;
  const canRebuild = e.where !== "legacy" && (e.status === "aktif" || e.status === "nonaktif");
  const canArchive = e.where !== "legacy" && (e.status === "nonaktif" || e.status === "selesai");
  const label: Record<Action, string> = { activate: t.activate, deactivate: t.deactivate, archive: t.archive };
  return (
    <li className="py-2">
      <button type="button" aria-expanded={open} aria-controls={panel} onClick={onToggle} className="pressable flex min-h-11 w-full items-center gap-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold text-ink">{name}</span>
          <span className="tabular block truncate text-[13px] text-muted">{line}</span>
          <span className="sr-only">{t.actions(name)}</span>
        </span>
        <span className={tone ? pillClasses(tone) : "t-label shrink-0"}>{t.status[e.status]}</span>
        <span aria-hidden className={`text-[13px] text-faint ${open ? "rotate-90" : ""}`}>
          ›
        </span>
      </button>
      {open && (
        <div id={panel} className="mt-2 space-y-2 rounded-inner bg-subtle p-3">
          {ask ? (
            <>
              <p className="text-[14px] text-ink">{question}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={onConfirm} className={`${BUTTON.base} ${BUTTON.primary}`}>
                  {label[ask]}
                </button>
                <button type="button" onClick={onCancel} className={`${BUTTON.base} ${BUTTON.ghost}`}>
                  {t.cancel}
                </button>
              </div>
            </>
          ) : (
            <div className="grid gap-2">
              {e.status === "selesai" && <p className="text-[13px] text-muted">{t.afterRace}</p>}
              <Link href={`/program/laporan?id=${encodeURIComponent(e.id)}`} className={`${BUTTON.base} ${BUTTON.secondary}`}>
                {report}
              </Link>
              {e.status === "nonaktif" && (
                <button type="button" onClick={() => onAsk("activate")} className={`${BUTTON.base} ${BUTTON.secondary}`}>
                  {t.activate}
                </button>
              )}
              {e.status === "aktif" && (
                <button type="button" onClick={() => onAsk("deactivate")} className={`${BUTTON.base} ${BUTTON.secondary}`}>
                  {t.deactivate}
                </button>
              )}
              {canRebuild && (
                <Link href={href("rebuild")} className={`${BUTTON.base} ${BUTTON.secondary}`}>
                  {t.rebuild}
                </Link>
              )}
              <Link href={href("duplicate")} className={`${BUTTON.base} ${BUTTON.secondary}`}>
                {t.duplicate}
              </Link>
              {canArchive && (
                <button type="button" onClick={() => onAsk("archive")} className={`${BUTTON.base} ${BUTTON.ghost}`}>
                  {t.archive}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/**
 * Tanpa program aktif: sesi program yang sudah dikirim ke kalender intervals.icu untuk hari ini dan sesudahnya
 * ditawarkan untuk dihapus (perilaku "program diganti" 0.17). Sesi riwayat tidak disentuh.
 */
function SentCleanup({ plan, today }: { plan: ProgramPlan; today: string }) {
  const sent = useSent();
  const locale = useLocale();
  const t = useT(INTERVALS).week;
  const [busy, setBusy] = useState(false);
  const orphans = useMemo(() => orphanedSends(sent, new Set(plan.sessions.filter((s) => s.plannedDate < today).map((s) => s.id)), today), [sent, plan.sessions, today]);
  if (!orphans.length) return null;
  const remove = async () => {
    setBusy(true);
    try {
      for (const o of orphans) await sendToCalendar({ action: "delete", externalId: o.externalId, date: o.date }, undefined, locale);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div role="note" className="mb-4 space-y-2 rounded-inner border border-line bg-subtle p-3">
      <p className="text-[14px] text-ink">
        {orphanText(orphans.length, locale)} {t.removeAsk}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={() => void remove()} className={`${BUTTON.base} ${BUTTON.secondary}`}>
          {t.remove}
        </button>
        <button type="button" disabled={busy} onClick={() => orphans.forEach((o) => forgetSent(o.externalId))} className={`${BUTTON.base} ${BUTTON.ghost}`}>
          {t.keep}
        </button>
      </div>
    </div>
  );
}

/** Catatan di perangkat yang kalah sinkron: program di sini dinonaktifkan karena perangkat lain mengaktifkan program lain. */
export function SwitchNotice({ plan, today }: { plan: ProgramPlan; today: string }) {
  const [raw, setRaw] = useStoredString(PREF_KEYS.programSwitchNotice, "");
  const t = useT(PROGRAM_SETUP).notice;
  const notice = useMemo((): Notice | null => {
    try {
      const v = raw ? (JSON.parse(raw) as Notice) : null;
      return v && typeof v.fromId === "string" ? v : null;
    } catch {
      return null;
    }
  }, [raw]);
  if (!notice) return null;
  const all = plan.saved ? listPrograms(plan.settings, today) : [];
  const from = all.find((e) => e.id === notice.fromId);
  const to = notice.toId ? all.find((e) => e.id === notice.toId) : undefined;
  if (!from) return null;
  return (
    <div role="note" className="flex items-start gap-3 rounded-inner border border-line bg-subtle px-3 py-2">
      <p className="min-w-0 flex-1 py-2 text-[14px] text-ink">{to ? t.switched(nameOf(from), nameOf(to)) : t.paused(nameOf(from))}</p>
      <button type="button" onClick={() => setRaw(null)} className={`${BUTTON.base} ${BUTTON.ghost} shrink-0 px-3 text-[13px]`}>
        {t.dismiss}
      </button>
    </div>
  );
}
