"use client";

import { ChartCard } from "@/components/charts/ChartCard";
import { axisNumber, bandLayout, linearScale, linePath, niceTicks } from "@/components/charts/chart-scale";
import { useWidth } from "@/components/charts/useWidth";
import { formatDateId } from "@/lib/date";
import { useLocale, useT } from "@/lib/i18n/client";
import { formatNumber } from "@/lib/i18n/format";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { PHASE_LABEL } from "@/lib/program";
import type { WeekRow } from "@/lib/program/wizard-view";
import { PHASE_STYLE } from "./phase-style";

const HEIGHT = 176;
const LEFT = 30;
const RIGHT = 8;
const TOP = 22;
const BOTTOM = 22;

/**
 * Ringkasan satu siklus program (1.4.0, PROGRAM-SETUP §4.1 langkah 6): batang km rencana per minggu diwarnai fase,
 * garis + titik long run, penanda `Kamu di sini` dan garis Hari H. Angka rencana sendiri, tanpa kurva pembanding
 * (P3a). Minggu yang sudah lewat dan terpenuhi (`done`) oranye. Tanpa animasi; "Lihat tabel" lewat ChartCard.
 */
export function PlanOverviewChart({ rows, raceDate, current, done, title }: { rows: WeekRow[]; raceDate: string; current?: number; done?: ReadonlySet<number>; title?: string }) {
  const locale = useLocale();
  const t = useT(PROGRAM_SETUP).summary;
  const km = (v: number) => formatNumber(locale, v);
  const peak = Math.max(0, ...rows.map((r) => r.longKm));
  const phases = [...new Set(rows.map((r) => r.phase))];
  return (
    <ChartCard
      title={title ?? t.chart}
      summary={t.chartAria(rows.length, km(peak))}
      drawable={rows.length > 0}
      table={{
        columns: [t.table.week, t.table.phase, t.table.km, t.table.long],
        rows: rows.map((r) => [String(r.week), PHASE_LABEL[r.phase], km(r.km), km(r.longKm)]),
      }}
      legend={
        <>
          {phases.map((p) => (
            <span key={p} className="inline-flex items-center gap-1.5">
              <span aria-hidden className={`h-2 w-2 rounded-sm ${PHASE_STYLE[p].fill}`} />
              {PHASE_LABEL[p]}
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-3 bg-ink" />
            {t.long}
          </span>
        </>
      }
    >
      <Plot rows={rows} raceDate={raceDate} current={current} done={done} ariaLabel={t.chartAria(rows.length, km(peak))} labels={{ here: t.here, race: t.raceDay }} locale={locale} />
    </ChartCard>
  );
}

function Plot({
  rows,
  raceDate,
  current,
  done,
  ariaLabel,
  labels,
  locale,
}: {
  rows: WeekRow[];
  raceDate: string;
  current?: number;
  done?: ReadonlySet<number>;
  ariaLabel: string;
  labels: { here: string; race: string };
  locale: ReturnType<typeof useLocale>;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const n = rows.length;
  const max = Math.max(0, ...rows.map((r) => Math.max(r.km, r.longKm)));
  const { domain, ticks } = niceTicks(0, max, { zero: true, maxTicks: 4 });
  const plotW = width - LEFT - RIGHT;
  const y = linearScale(domain, [HEIGHT - BOTTOM, TOP]);
  const bars = bandLayout(n, plotW, 0.25);
  const cx = (i: number) => LEFT + bars[i].x + bars[i].w / 2;
  const line = linePath(rows.map((r, i) => ({ x: cx(i), y: y(r.longKm) })));
  const hereIdx = current ? rows.findIndex((r) => r.week === current) : -1;
  const raceX = width - RIGHT;
  return (
    <div ref={ref} className="w-full">
      <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={ariaLabel} className="block">
        {/* Pita fase di latar. */}
        {bars.map((b, i) => (
          <rect key={`band-${i}`} x={LEFT + b.x - 1} y={TOP} width={b.w + 2} height={HEIGHT - TOP - BOTTOM} className={PHASE_STYLE[rows[i].phase].svg} opacity={0.1} />
        ))}
        {ticks.map((tk) => (
          <g key={tk}>
            <line x1={LEFT} x2={width - RIGHT} y1={y(tk)} y2={y(tk)} className="stroke-line" strokeWidth={1} />
            <text x={LEFT - 6} y={y(tk)} dy="0.32em" textAnchor="end" className="fill-muted font-mono text-[11px] tabular-nums">
              {axisNumber(tk, locale)}
            </text>
          </g>
        ))}
        {bars.map((b, i) => {
          const r = rows[i];
          const h = Math.max(1, HEIGHT - BOTTOM - y(r.km));
          return <rect key={`bar-${i}`} x={LEFT + b.x} y={HEIGHT - BOTTOM - h} width={b.w} height={h} className={done?.has(r.week) ? "fill-brand" : PHASE_STYLE[r.phase].svg} opacity={r.cutback ? 0.55 : 0.85} />;
        })}
        <path d={line} className="fill-none stroke-ink" strokeWidth={1.5} />
        {rows.map((r, i) => (
          <circle key={`dot-${i}`} cx={cx(i)} cy={y(r.longKm)} r={n > 20 ? 1.75 : 2.5} className="fill-ink" />
        ))}
        {hereIdx >= 0 && (
          <g>
            <line x1={cx(hereIdx)} x2={cx(hereIdx)} y1={TOP - 4} y2={HEIGHT - BOTTOM} className="stroke-ink" strokeWidth={1} strokeDasharray="3 3" />
            <text x={Math.min(Math.max(cx(hereIdx), LEFT + 40), width - RIGHT - 40)} y={TOP - 8} textAnchor="middle" className="fill-ink font-mono text-[10px] font-semibold uppercase tracking-[0.08em]">
              {labels.here}
            </text>
          </g>
        )}
        <line x1={raceX} x2={raceX} y1={TOP - 4} y2={HEIGHT - BOTTOM} className="stroke-ink" strokeWidth={1.5} />
        <text x={raceX} y={HEIGHT - 6} textAnchor="end" className="fill-muted font-mono text-[11px]">
          {labels.race} · {formatDateId(raceDate, locale)}
        </text>
        <text x={LEFT} y={HEIGHT - 6} textAnchor="start" className="fill-muted font-mono text-[11px]">
          1
        </text>
      </svg>
    </div>
  );
}
