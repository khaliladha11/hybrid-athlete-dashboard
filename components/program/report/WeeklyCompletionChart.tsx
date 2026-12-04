"use client";

import { ChartCard } from "@/components/charts/ChartCard";
import { useT } from "@/lib/i18n/client";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";
import type { ReportWeek } from "@/lib/program/recap";

const BAR = 22;
const GAP = 12;
const PAD = 8;
const HEIGHT = 150;
const TOP = 22;
const BOTTOM = 34;

/**
 * Sesi terpenuhi per minggu (1.4.0, PROGRAM-SETUP §4.3): batang setinggi rencana minggu itu, terisi oranye untuk
 * terpenuhi dan oranye redup untuk sebagian (model 0.14.3; tanpa merah, tanpa streak). Minggu jeda dan di luar
 * jangkauan data berupa label mono, bukan batang. Program panjang digeser horizontal; minggu berjalan ditandai.
 */
export function WeeklyCompletionChart({ weeks, wide = false }: { weeks: ReportWeek[]; wide?: boolean }) {
  const t = useT(PROGRAM_REPORT).weeks;
  const full = weeks.filter((w) => w.total > 0 && w.done === w.total).length;
  const label = (w: ReportWeek) => (w.state === "berjalan" || w.state === "jeda" || w.state === "tanpa-data" ? t.state[w.state] : undefined);
  return (
    <ChartCard
      wide={wide}
      title={t.title}
      summary={t.summary(weeks.length, full)}
      drawable={weeks.length > 0}
      table={{
        columns: [t.table.week, t.table.done, t.table.partial, t.table.total, t.table.state],
        rows: weeks.map((w) => [String(w.week), w.total ? String(w.done) : undefined, w.total ? String(w.partial) : undefined, w.total ? String(w.total) : undefined, label(w)]),
      }}
      legend={
        <>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-2 rounded-sm bg-brand" />
            {t.legend.done}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-2 rounded-sm bg-brand opacity-45" />
            {t.legend.partial}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2 w-2 rounded-sm bg-subtle-strong" />
            {t.legend.open}
          </span>
        </>
      }
    >
      <Bars weeks={weeks} aria={t.aria(weeks.length)} scroll={t.scroll} labels={t.state} />
    </ChartCard>
  );
}

function Bars({ weeks, aria, scroll, labels }: { weeks: ReportWeek[]; aria: string; scroll: string; labels: { berjalan: string; jeda: string; "tanpa-data": string } }) {
  const width = PAD * 2 + weeks.length * BAR + Math.max(0, weeks.length - 1) * GAP;
  const max = Math.max(1, ...weeks.map((w) => w.total));
  const plotH = HEIGHT - TOP - BOTTOM;
  const h = (n: number) => (n / max) * plotH;
  const base = HEIGHT - BOTTOM;
  return (
    // Region yang bisa difokus supaya bisa digeser dengan keyboard.
    <div role="region" aria-label={scroll} tabIndex={0} className="-mx-1 overflow-x-auto px-1 pb-1 focus-visible:outline-2 focus-visible:outline-brand">
      {/* Lebar tambahan dipakai (maks 1,6x): minWidth menjaga geser horizontal di layar sempit. */}
      <svg viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={aria} className="block h-auto w-full" style={{ minWidth: width, maxWidth: Math.round(width * 1.6) }}>
        <line x1={0} x2={width} y1={base} y2={base} className="stroke-line" strokeWidth={1} />
        {weeks.map((w, i) => {
          const x = PAD + i * (BAR + GAP);
          const cx = x + BAR / 2;
          const now = w.state === "berjalan";
          const tag = w.state === "jeda" ? labels.jeda : w.state === "tanpa-data" ? labels["tanpa-data"] : undefined;
          return (
            <g key={w.week}>
              {w.total > 0 && !tag ? (
                <>
                  <rect x={x} y={base - h(w.total)} width={BAR} height={h(w.total)} rx={3} className="fill-subtle-strong" />
                  {w.partial > 0 && <rect x={x} y={base - h(w.done + w.partial)} width={BAR} height={h(w.done + w.partial)} rx={3} className="fill-brand" opacity={0.45} />}
                  {w.done > 0 && <rect x={x} y={base - h(w.done)} width={BAR} height={h(w.done)} rx={3} className="fill-brand" />}
                  <text x={cx} y={base - h(w.total) - 6} textAnchor="middle" className="fill-ink font-mono text-[10px] tabular-nums">
                    {w.done}/{w.total}
                  </text>
                </>
              ) : (
                <text x={cx} y={base - 8} textAnchor="start" transform={`rotate(-90 ${cx} ${base - 8})`} dy="0.35em" className="fill-muted font-mono text-[10px] uppercase tracking-[0.08em]">
                  {tag ?? "·"}
                </text>
              )}
              {now && <rect x={x - 3} y={TOP - 4} width={BAR + 6} height={base - TOP + 6} rx={5} className="fill-none stroke-ink" strokeWidth={1} strokeDasharray="3 3" />}
              <text x={cx} y={base + 14} textAnchor="middle" className={`font-mono text-[11px] tabular-nums ${now ? "fill-ink font-semibold" : "fill-muted"}`}>
                {w.week}
              </text>
              {now && <path d={`M${cx - 4} ${base + 28} L${cx + 4} ${base + 28} L${cx} ${base + 22} Z`} className="fill-ink" />}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
