"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BUTTON } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Segmented";
import { Switch } from "@/components/ui/Switch";
import { useLocale, useT } from "@/lib/i18n/client";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";
import { SHARE } from "@/lib/i18n/messages/share";
import { PREF_KEYS } from "@/lib/preference-keys";
import { programCardAria, type ProgramCardModel } from "@/lib/program/recap-card";
import { raceLabel, type ProgramReport, type ReportProgram } from "@/lib/program/report";
import { EXPORT_SIZES, parseShareOptions, programCardSvg, programFileName, type ShareOptions } from "@/lib/share-card";
import { embeddedFontCss, renderPng } from "@/lib/share-export";

/** Model kartu dari laporan. Nama acara hanya bila atlet memilihnya. */
function cardModel(report: ProgramReport, p: ReportProgram, withName: boolean): ProgramCardModel {
  const r = report.recap;
  return {
    pct: r.pct,
    weeks: r.weeks,
    weeksTotal: report.weeksTotal,
    race: raceLabel(p, "en"),
    runKm: r.totals.runKm,
    stCount: r.totals.stCount,
    ...(report.prediction.deltaSec !== undefined ? { deltaSec: report.prediction.deltaSec } : {}),
    ...(report.prediction.trend ? { trend: report.prediction.trend } : {}),
    ...(withName && p.event?.name ? { eventName: p.event.name } : {}),
  };
}

function canShareFiles(): boolean {
  try {
    return typeof navigator.canShare === "function" && navigator.canShare({ files: [new File(["x"], "x.png", { type: "image/png" })] });
  } catch {
    return false;
  }
}

/** Tombol "Bagikan rekap" di Laporan program: sheet ekspor PNG transparan (pipeline kartu mingguan 1.1.0/1.3.0). */
export function ShareProgramButton({ report, program }: { report: ProgramReport; program: ReportProgram }) {
  const [open, setOpen] = useState(false);
  const t = useT(PROGRAM_REPORT).share;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${BUTTON.base} ${BUTTON.secondary} w-full`}>
        {t.button}
      </button>
      {open && <ShareProgramSheet report={report} program={program} onClose={() => setOpen(false)} />}
    </>
  );
}

function ShareProgramSheet({ report, program, onClose }: { report: ProgramReport; program: ReportProgram; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const locale = useLocale();
  const t = useT(SHARE);
  const tr = useT(PROGRAM_REPORT).share;
  const [opts, setOpts] = useState<ShareOptions>(() => {
    try {
      return parseShareOptions(localStorage.getItem(PREF_KEYS.shareCard), locale);
    } catch {
      return parseShareOptions(null, locale);
    }
  });
  const [withName, setWithName] = useState(false);
  const [fonts, setFonts] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shareable] = useState(canShareFiles);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    d.showModal();
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = prev;
    };
  }, []);
  useEffect(() => {
    let live = true;
    embeddedFontCss().then((css) => live && setFonts(css));
    return () => {
      live = false;
    };
  }, []);

  const model = useMemo(() => cardModel(report, program, withName), [report, program, withName]);
  const svg = fonts === null ? null : programCardSvg(model, opts, fonts);
  const size = EXPORT_SIZES[opts.format];
  const name = programFileName(program.id);
  const update = (patch: Partial<ShareOptions>) => setOpts((o) => ({ ...o, ...patch }));

  const run = async (action: "share" | "download") => {
    setBusy(true);
    setError(null);
    try {
      const blob = await renderPng(programCardSvg(model, opts, fonts ?? ""), size.w, size.h);
      const file = new File([blob], name, { type: "image/png" });
      if (action === "share") {
        try {
          await navigator.share({ files: [file] });
        } catch (e) {
          if ((e as Error).name !== "AbortError") throw e;
        }
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url;
        a.download = name;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      }
    } catch {
      setError(action === "share" ? t.shareFailed : t.pngFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="share-program-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
      className="movement-sheet movement-sheet--dialog"
    >
      <div className="max-h-[88dvh] overflow-y-auto overscroll-contain px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <div aria-hidden className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-line-strong lg:hidden" />
        <header className="flex items-start gap-2">
          <div className="min-w-0 flex-1 pt-1.5">
            <h2 id="share-program-title" className="text-[18px] leading-tight font-semibold">
              {tr.title}
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">{tr.note}</p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t.close}
            className="pressable inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-[20px] text-muted hover:bg-subtle hover:text-ink"
          >
            <span aria-hidden>×</span>
          </button>
        </header>

        <div className="mt-3 flex justify-center">
          <div className={`checkerboard relative overflow-hidden rounded-inner border border-line ${opts.format === "story" ? "aspect-[9/16] w-[46%]" : "aspect-[4/5] w-[58%]"}`}>
            {svg && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`} alt={`${t.preview(size.w, size.h)} ${programCardAria(model, opts.lang)}`} className="absolute inset-0 h-full w-full" />
            )}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          <Segmented
            label={t.format}
            value={opts.format}
            options={[
              { value: "story", label: "Story 9:16" },
              { value: "feed", label: "Feed 4:5" },
            ]}
            onChange={(format) => update({ format })}
          />
          <Segmented
            label={t.ink}
            value={opts.ink}
            options={[
              { value: "light", label: t.light },
              { value: "dark", label: t.dark },
            ]}
            onChange={(ink) => update({ ink })}
          />
          <Segmented
            label={t.lang}
            value={opts.lang}
            options={[
              { value: "en", label: "EN" },
              { value: "id", label: "ID" },
            ]}
            onChange={(lang) => update({ lang })}
          />
          {program.event?.name && <Switch checked={withName} onChange={setWithName} label={tr.eventName} />}
          <Switch checked={opts.watermark} onChange={(watermark) => update({ watermark })} label='Watermark "HYBRID ATHLETE"' />
        </div>

        {error && (
          <p role="alert" className="mt-3 text-[13px] font-semibold text-danger-ink">
            {error}
          </p>
        )}
        <div className={`mt-4 grid gap-2 ${shareable ? "grid-cols-2" : "grid-cols-1"}`}>
          {shareable && (
            <button type="button" disabled={busy || svg === null} onClick={() => run("share")} className={`${BUTTON.base} ${BUTTON.primary} ${BUTTON.lg}`}>
              {t.share}
            </button>
          )}
          <button type="button" disabled={busy || svg === null} onClick={() => run("download")} className={`${BUTTON.base} ${shareable ? BUTTON.secondary : BUTTON.primary} ${BUTTON.lg}`}>
            {t.download}
          </button>
        </div>
        <p className="mt-2 text-center text-[12px] text-faint">{name}</p>
      </div>
    </dialog>
  );
}
