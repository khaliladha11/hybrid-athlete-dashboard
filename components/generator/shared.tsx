"use client";

import type { Ref } from "react";
import { BUTTON, Kicker } from "@/components/ui/Card";
import { CopyButton } from "@/components/ui/CopyButton";
import { pillClasses, type Tone } from "@/components/ui/tones";
import { useT } from "@/lib/i18n/client";
import { GENERATOR } from "@/lib/i18n/messages/generator";

export function OutputShell({
  title,
  subtitle,
  swapKey,
  ref,
  tag,
  kicker,
  display = false,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Berubah setiap hasil generate berubah → konten memudar masuk (lihat .swap-in). */
  swapKey: string;
  ref?: Ref<HTMLElement>;
  /** Pill berwarna di samping judul, mis. tingkat kesulitan. */
  tag?: { label: string; tone: Tone };
  /** Label mono dengan titik oranye di kiri atas (kartu tag). */
  kicker?: string;
  /** Judul sebagai Display XL (satu per layar). */
  display?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      ref={ref}
      className="@container scroll-mt-4 rounded-card border border-line bg-surface p-5 shadow-card"
      aria-live="polite"
    >
      <div key={swapKey} className="swap-in">
        {display ? (
          <header className="mb-5">
            <div className="flex items-center justify-between gap-2">
              {kicker ? <Kicker>{kicker}</Kicker> : <span />}
              {tag && <span className={`shrink-0 ${pillClasses(tag.tone)}`}>{tag.label}</span>}
            </div>
            <h2 className="t-display mt-3 text-ink @[40rem]:text-[56px] @[40rem]:leading-[0.95]">{title}</h2>
            {subtitle && <p className="t-label mt-1">{subtitle}</p>}
          </header>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg leading-snug font-semibold">{title}</h2>
              {tag && <span className={`mt-0.5 shrink-0 ${pillClasses(tag.tone)}`}>{tag.label}</span>}
            </div>
            {subtitle && <p className="tabular mt-0.5 mb-4 text-[13px] text-muted">{subtitle}</p>}
          </>
        )}
        {children}
      </div>
    </section>
  );
}

/** Tombol aksi menempel di atas bottom nav supaya mudah dijangkau jempol. */
export function GeneratorActions({
  copyText,
  copyLabel,
  onRegenerate,
  canRegenerate,
  tour,
}: {
  copyText: string;
  copyLabel: string;
  onRegenerate: () => void;
  canRegenerate: boolean;
  /** Sasaran tur in-app (`data-tour`). */
  tour?: string;
}) {
  const t = useT(GENERATOR).actions;
  return (
    <div
      data-tour={tour}
      // Ponsel: menempel di atas BottomNav. Tablet (tanpa BottomNav): menempel 1rem dari bawah. Kolom hasil lebar: baris biasa rata kanan.
      className="sticky bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] z-10 rounded-card border border-line bg-surface/95 p-2 shadow-card backdrop-blur md:bottom-4 @[61rem]:static @[61rem]:border-0 @[61rem]:bg-transparent @[61rem]:p-0 @[61rem]:shadow-none @[61rem]:backdrop-blur-none"
    >
      <div className="grid grid-cols-2 gap-2 @[61rem]:flex @[61rem]:justify-end">
        <CopyButton
          text={copyText}
          label={copyLabel}
          className={`${BUTTON.secondary} whitespace-nowrap px-3 text-body`}
        />
        <button
          type="button"
          onClick={onRegenerate}
          disabled={!canRegenerate}
          className={`pressable inline-flex min-h-11 items-center justify-center rounded-control px-3 text-body font-semibold whitespace-nowrap disabled:cursor-not-allowed ${BUTTON.primary}`}
        >
          {canRegenerate ? t.another : t.fixed}
        </button>
      </div>
      {!canRegenerate && (
        <p className="px-1 pt-2 text-center text-[12px] text-muted">
          {t.onePattern}
        </p>
      )}
    </div>
  );
}

/**
 * Setelah generate ulang, pastikan awal hasil terlihat: tombolnya menempel
 * di bawah, jadi judul output sering sudah tergulir ke atas layar.
 */
export function revealIfScrolledPast(el: HTMLElement | null) {
  if (!el || el.getBoundingClientRect().top >= 0) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}
