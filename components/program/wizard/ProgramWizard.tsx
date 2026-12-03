"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { BUTTON, Card } from "@/components/ui/Card";
import type { Activity } from "@/lib/intervals/types";
import { useLocale, useT } from "@/lib/i18n/client";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { PREF_KEYS } from "@/lib/preference-keys";
import { readStored, useStoredString, writeStored } from "@/lib/preferences";
import { parseProgramSettings, programIdOf, serializeProgramSettings, type ProgramSettings } from "@/lib/program/settings";
import { addProgram, listPrograms, statusOf } from "@/lib/program/status";
import { vdot } from "@/lib/run-zones";
import { useAthleteSettings, useResolvedProfile } from "@/lib/settings-store";
import {
  TOTAL_STEPS,
  WIZARD_STEPS,
  back,
  canFinish,
  draftFromProgram,
  emptyDraft,
  next,
  parseDraft,
  serializeDraft,
  stepNumber,
  validateStep,
  type WizardDraft,
} from "@/lib/program/wizard";
import { currentVdotOf, dataCondition, previewPlan, programName, syncCondition, wizardAssessment, wizardBand } from "@/lib/program/wizard-view";
import type { SetDraft } from "./fields";
import { AssessmentView } from "./StepAssessment";
import { StepCondition } from "./StepCondition";
import { StepDays } from "./StepDays";
import { StepEvent } from "./StepEvent";
import { StepSummary } from "./StepSummary";
import { StepTarget } from "./StepTarget";

const noop = () => () => {};
const nowIso = () => new Date().toISOString();

/** Program sumber (duplikat / susun ulang) dari program utama, program lain, atau arsip lama. */
function sourceOf(s: ProgramSettings | null, id: string) {
  if (!s) return null;
  if (programIdOf(s) === id) return s;
  return s.others?.find((o) => o.id === id) ?? s.archived.find((a) => a.id === id) ?? null;
}

/**
 * Wizard "Buat program" 1.4.0 (docs/PROGRAM-SETUP.md §4.1): enam langkah (langkah 3 empat layar), draf di
 * perangkat setiap perubahan, fokus ke judul langkah, `aria-live` "Langkah n dari 6". Logika di modul murni
 * (`lib/program/wizard.ts`, `wizard-view.ts`); komponen ini hanya merangkai.
 */
export function ProgramWizard({ today, activities, mode, sourceId }: { today: string; activities: Activity[]; mode?: "duplicate" | "rebuild"; sourceId?: string }) {
  const router = useRouter();
  const locale = useLocale();
  const t = useT(PROGRAM_SETUP);
  const p = useResolvedProfile();
  const [athlete] = useAthleteSettings();
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  const [rawProgram, setRawProgram] = useStoredString(PREF_KEYS.program, "");
  const settings = useMemo(() => (rawProgram ? parseProgramSettings(rawProgram, today) : null), [rawProgram, today]);

  // Draf: dibaca sekali saat terpasang; ditawarkan dilanjutkan bila ada.
  const [draft, setDraft] = useState<WizardDraft | null>(null);
  const [offer, setOffer] = useState<WizardDraft | null>(null);
  useEffect(() => {
    if (!hydrated || draft || offer) return;
    const stored = parseDraft(readStored(PREF_KEYS.programDraft));
    const src = mode && sourceId ? sourceOf(settings, sourceId) : null;
    const fresh = src ? draftFromProgram(src, mode!, sourceId!, nowIso()) : emptyDraft(nowIso());
    const sameKind = stored && (src ? stored.mode === mode && stored.sourceId === sourceId : stored.mode === "new");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- baca localStorage sekali setelah hidrasi
    if (stored && sameKind) setOffer(stored);
    else setDraft(fresh);
  }, [hydrated, draft, offer, mode, sourceId, settings]);
  useEffect(() => {
    if (draft) writeStored(PREF_KEYS.programDraft, serializeDraft(draft));
  }, [draft]);

  // Kondisi dari data (langkah 2) mengikuti jarak; nilai yang diubah pengguna dibiarkan.
  const data = useMemo(() => (draft ? dataCondition(draft, activities, athlete.raceResults, today) : null), [draft?.distance, draft?.customKm, activities, athlete.raceResults, today]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- isi dari data saat jarak/data berubah
    if (data) setDraft((d) => (d ? syncCondition(d, data) : d));
  }, [data]);

  const step = draft?.step ?? "acara";
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (draft) headingRef.current?.focus();
  }, [step, !!draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const takenIds = useMemo(() => (settings ? listPrograms(settings, today).map((x) => x.id) : []), [settings, today]);
  const preview = useMemo(() => (draft ? previewPlan(draft, { today, now: draft.updatedAt, takenIds }, p, locale) : null), [draft, today, takenIds, p, locale]);
  const currentVdot = draft ? currentVdotOf(draft, vdot) : undefined;
  const assessment = useMemo(() => (draft ? wizardAssessment(draft, preview, currentVdot) : null), [draft, preview, currentVdot]);
  const [confirming, setConfirming] = useState(false);

  if (!hydrated || (!draft && !offer)) return <div className="h-96" aria-busy="true" />;

  if (offer && !draft)
    return (
      <div className="space-y-5">
        <h1 ref={headingRef} tabIndex={-1} className="t-display outline-none">
          {t.wizard.resumeTitle}
        </h1>
        <p className="text-body text-ink">{t.wizard.resumeBody(offer.name, stepNumber(offer.step), TOTAL_STEPS)}</p>
        <div className="grid gap-2">
          <button type="button" onClick={() => (setDraft(offer), setOffer(null))} className={`${BUTTON.base} ${BUTTON.lg} ${BUTTON.primary}`}>
            {t.wizard.resume}
          </button>
          <button
            type="button"
            onClick={() => {
              const src = mode && sourceId ? sourceOf(settings, sourceId) : null;
              setDraft(src ? draftFromProgram(src, mode!, sourceId!, nowIso()) : emptyDraft(nowIso()));
              setOffer(null);
            }}
            className={`${BUTTON.base} ${BUTTON.lg} ${BUTTON.secondary}`}
          >
            {t.wizard.restart}
          </button>
        </div>
      </div>
    );

  const d = draft!;
  const set: SetDraft = (patch) => setDraft((x) => (x ? { ...x, ...patch, updatedAt: nowIso() } : x));
  const band = wizardBand(d, today, locale)?.band;
  const ctx = { today, ...(band ? { band } : {}) };
  const issues = validateStep(d, step, ctx);
  const isLast = WIZARD_STEPS.indexOf(step) === WIZARD_STEPS.length - 1;
  const active = settings && statusOf(settings, today) === "aktif" ? settings : null;
  const activeName = active && (d.mode !== "rebuild" || d.sourceId !== programIdOf(active)) ? programName(active) : null;
  const needConfirm = d.makeActive && !!activeName;

  const goBack = () => {
    setConfirming(false);
    if (WIZARD_STEPS.indexOf(step) === 0) router.push("/program");
    else setDraft(back(d));
  };
  const create = () => {
    if (!preview || !canFinish(d, ctx)) return;
    if (needConfirm && !confirming) return setConfirming(true);
    const now = nowIso();
    const replaces = d.mode === "rebuild" ? d.sourceId : undefined;
    const nextSettings = addProgram(settings, { ...preview.own, updatedAt: now }, { makeActive: d.makeActive, today, now, ...(replaces ? { replaces } : {}) });
    setRawProgram(serializeProgramSettings(nextSettings));
    writeStored(PREF_KEYS.programDraft, null);
    router.push("/program");
  };
  const discard = () => {
    writeStored(PREF_KEYS.programDraft, null);
    router.push("/program");
  };

  const n = stepNumber(step);
  const title = t.title[step];
  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="t-label">{t.wizard.step(n, TOTAL_STEPS)}</p>
          <Link href="/program" aria-label={t.wizard.close} className="pressable -mr-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-control text-muted hover:text-ink">
            <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth={2} strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </Link>
        </div>
        {d.mode !== "new" && <p className="t-label mt-1 text-ink">{d.mode === "rebuild" ? t.wizard.modeRebuild : t.wizard.modeDuplicate}</p>}
        <p className="sr-only" aria-live="polite">
          {t.wizard.stepSr(n, TOTAL_STEPS, title)}
        </p>
        <h1 ref={headingRef} tabIndex={-1} className="t-display mt-1 outline-none">
          {title}
        </h1>
        <p className="mt-1 text-[14px] text-muted">{t.intro[step]}</p>
        {d.mode === "rebuild" && step === "acara" && <p className="mt-1 text-[13px] text-muted">{t.wizard.rebuildNote}</p>}
      </div>

      {step === "acara" && <StepEvent d={d} set={set} issues={issues} today={today} activeName={activeName} />}
      {step === "kondisi" && data && <StepCondition d={d} set={set} issues={issues} today={today} data={data} />}
      {(step === "hari-lari" || step === "hari-long" || step === "hari-st" || step === "mulai") && <StepDays d={d} set={set} issues={issues} today={today} step={step} />}
      {step === "target" && <StepTarget d={d} set={set} issues={issues} today={today} preview={preview} raceResults={athlete.raceResults} currentVdot={currentVdot} confidence={d.edited.includes("predictionSec") ? undefined : data?.prediction?.confidence} />}
      {step === "penilaian" && assessment && <AssessmentView a={assessment} race={preview?.own.race ?? "hm"} />}
      {step === "ringkasan" && preview && <StepSummary preview={preview} />}

      {step === "acara" && (
        <button type="button" onClick={discard} className="pressable inline-flex min-h-11 w-full items-center justify-center text-[13px] font-semibold text-muted hover:text-ink">
          {t.wizard.discard}
        </button>
      )}

      {confirming && activeName && (
        <Card tone="default">
          <p role="alert" className="text-body text-ink">
            {t.event.willDeactivate(activeName)}
          </p>
        </Card>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 space-y-2 border-t border-line bg-bg/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
        {issues.length > 0 && (
          <p className="text-[13px] text-muted" aria-live="polite">
            {t.wizard.fixFirst}
          </p>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={goBack} className={`${BUTTON.base} ${BUTTON.lg} ${BUTTON.ghost} shrink-0`}>
            {t.wizard.back}
          </button>
          {isLast ? (
            <button type="button" disabled={!preview || !canFinish(d, ctx)} onClick={create} className={`${BUTTON.base} ${BUTTON.lg} ${BUTTON.primary} flex-1`}>
              {t.wizard.create}
            </button>
          ) : (
            <button type="button" disabled={issues.length > 0} onClick={() => (setConfirming(false), setDraft(next(d, ctx)))} className={`${BUTTON.base} ${BUTTON.lg} ${BUTTON.primary} flex-1`}>
              {t.wizard.next}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
