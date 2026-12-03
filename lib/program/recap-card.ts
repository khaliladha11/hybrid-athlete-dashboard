/**
 * Kartu PNG rekap program (1.4.0, PROGRAM-SETUP §4.3 opsional). Murni: layout di kanvas 1080 lebar dengan elemen yang
 * sama dengan kartu mingguan (`lib/week-run-card.ts`), digambar oleh `lib/share-card.ts` (transparan, tinta terang
 * atau gelap, story 1080×1920 / feed 1080×1350).
 *
 * Privasi: hanya angka rekap (kelengkapan, sesi per minggu, km lari, sesi ST, perubahan perkiraan). Tanpa nama atlet,
 * tanpa alamat deploy, tanpa tanggal. Nama acara hanya bila atlet menyalakannya di sheet.
 */
import { formatGoal } from "@/lib/program";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";
import type { CardElement, CardLang, CardSpan } from "@/lib/week-run-card";
import type { ReportWeek } from "./recap";

export interface ProgramCardModel {
  pct: number | null;
  weeks: Pick<ReportWeek, "done" | "partial" | "total" | "state">[];
  weeksTotal: number;
  /** Label jarak (5K, HM, 15 km). */
  race: string;
  runKm: number;
  stCount: number;
  deltaSec?: number;
  trend?: "down" | "up" | "same";
  /** Nama acara, hanya bila dipilih tampil. */
  eventName?: string;
}

const X0 = 120;
const X1 = 960;
const LABEL = 40;
const SPACING = 0.12;
/** Garis dasar & tinggi maksimum batang mingguan. */
export const PROGRAM_BASELINE = 1240;
const BAR_MAX = 240;

/** Kotak blok konten (viewBox pratinjau & pemusatan PNG). */
export const PROGRAM_BLOCK = { x: 80, y: 540, w: 920, h: 1060 } as const;

const num = (v: number, lang: CardLang) => (lang === "id" ? v.toFixed(1).replace(".", ",") : v.toFixed(1));

/** Nilai perubahan perkiraan: "−3:20", "+0:45", atau "SAMA". Tanpa data: "·". */
export function changeText(m: Pick<ProgramCardModel, "deltaSec" | "trend">, lang: CardLang): string {
  if (m.trend === undefined || m.deltaSec === undefined) return "·";
  if (m.trend === "same") return PROGRAM_REPORT[lang].card.same;
  return `${m.trend === "down" ? "−" : "+"}${formatGoal(Math.abs(m.deltaSec))}`;
}

export function programCardElements(m: ProgramCardModel, lang: CardLang, opts: { watermark?: boolean } = {}): CardElement[] {
  const t = PROGRAM_REPORT[lang].card;
  const els: CardElement[] = [
    { kind: "text", key: "label", x: X0, y: 600, size: LABEL, font: "mono", weight: 500, role: "ink", spacing: SPACING, spans: [{ text: t.label(m.race, m.weeksTotal) }] },
    {
      kind: "text",
      key: "pct",
      x: X0,
      y: 820,
      size: 220,
      font: "display",
      weight: 800,
      role: m.pct === null ? "faint" : "ink",
      spans: [{ text: m.pct === null ? "·" : String(m.pct) }, ...(m.pct === null ? [] : [{ text: "%", role: "brand", font: "mono", size: 52, weight: 700, dx: 20 } as CardSpan])],
    },
    { kind: "text", key: "completion", x: X0, y: 890, size: 34, font: "mono", weight: 500, role: "dim", spacing: SPACING, spans: [{ text: t.completion }] },
  ];

  // Batang per minggu: tinggi = rencana, isi oranye = terpenuhi, oranye redup = sebagian. Jeda/tanpa data = titik.
  const n = Math.max(1, m.weeks.length);
  const slot = (X1 - X0) / n;
  const w = Math.min(56, Math.max(10, slot * 0.62));
  const max = Math.max(1, ...m.weeks.map((x) => x.total));
  const h = (v: number) => (v / max) * BAR_MAX;
  m.weeks.forEach((wk, i) => {
    const cx = X0 + slot * (i + 0.5);
    const x = cx - w / 2;
    const rx = Math.min(12, w / 3);
    if (wk.total === 0 || wk.state === "jeda" || wk.state === "tanpa-data") {
      els.push({ kind: "circle", key: `gap-${i}`, cx, cy: PROGRAM_BASELINE - 8, r: Math.min(8, w / 3), role: "faint" });
      return;
    }
    els.push({ kind: "rect", key: `plan-${i}`, x, y: PROGRAM_BASELINE - h(wk.total), w, h: h(wk.total), rx, role: "faint" });
    if (wk.partial) els.push({ kind: "rect", key: `partial-${i}`, x, y: PROGRAM_BASELINE - h(wk.done + wk.partial), w, h: h(wk.done + wk.partial), rx, role: "brandDim" });
    if (wk.done) els.push({ kind: "rect", key: `done-${i}`, x, y: PROGRAM_BASELINE - h(wk.done), w, h: h(wk.done), rx, role: "brand" });
  });
  els.push({ kind: "line", key: "rule", x1: X0, x2: X1, y: 1300, width: 2, role: "rule" });

  const stats: [string, string][] = [
    [num(m.runKm, lang), t.km],
    [String(m.stCount), t.st],
    [changeText(m, lang), t.change],
  ];
  stats.forEach(([value, label], i) => {
    const x = X0 + i * 290;
    els.push({ kind: "text", key: `stat-${i}`, x, y: 1400, size: 72, font: "sans", weight: 600, role: "ink", spans: [{ text: value }] });
    els.push({ kind: "text", key: `stat-label-${i}`, x, y: 1452, size: 30, font: "mono", weight: 500, role: "ink", spacing: SPACING, spans: [{ text: label }] });
  });
  if (m.eventName) els.push({ kind: "text", key: "event", x: X0, y: 1530, size: 34, font: "mono", weight: 500, role: "ink", spacing: SPACING, spans: [{ text: m.eventName.toUpperCase().slice(0, 40) }] });
  if (opts.watermark) els.push({ kind: "text", key: "watermark", x: X0, y: 1590, size: 24, font: "mono", weight: 500, role: "dim", spacing: 0.2, spans: [{ text: "HYBRID ATHLETE" }] });
  return els;
}

/** Kalimat aksesibel kartu (bahasa kartu). */
export function programCardAria(m: ProgramCardModel, lang: CardLang): string {
  return PROGRAM_REPORT[lang].card.aria(m.pct === null ? "·" : `${m.pct}%`, m.weeksTotal, num(m.runKm, lang), m.stCount);
}
