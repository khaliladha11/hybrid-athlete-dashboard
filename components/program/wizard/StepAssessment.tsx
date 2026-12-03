"use client";

import { useLocale, useT } from "@/lib/i18n/client";
import { formatNumber } from "@/lib/i18n/format";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { RACES, type RaceTarget } from "@/lib/program";
import type { Assessment } from "@/lib/program/assessment";

/**
 * Penilaian (langkah 5, juga di header halaman Program): tiap baris kemampuan, angka, satu kalimat alasan. Tanpa
 * ambang baru; urutan dari `assess`. Lalu sesi yang ditekankan (porsi km rencana).
 */
export function AssessmentView({ a, race }: { a: Assessment; race: RaceTarget }) {
  const locale = useLocale();
  const t = useT(PROGRAM_SETUP).assess;
  const kind = useT(PROGRAM_SETUP).days.kind;
  const n = (v: number) => formatNumber(locale, v);
  return (
    <div className="space-y-4">
      {a.abilities.length === 0 ? (
        <p className="text-body text-ink">{t.none}</p>
      ) : (
        <ul className="space-y-3">
          {a.abilities.map((x) => (
            <li key={x.key} className="rounded-inner bg-subtle px-3 py-2.5">
              <p className="text-body font-semibold">{x.key === "endurance" ? t.endurance : x.key === "volume" ? t.volume : t.quality}</p>
              <p className="mt-0.5 text-[14px] text-ink">
                {x.key === "endurance" && t.enduranceLine(n(x.longestKm), n(x.peakKm))}
                {x.key === "volume" && (
                  <>
                    {x.needKm > 0 && t.volumeLine(n(x.avgKm), n(x.needKm), RACES[race].short)}
                    {x.longestKm !== undefined && x.needLongestKm !== undefined && t.volumeLongest(n(x.longestKm), n(x.needLongestKm))}
                  </>
                )}
                {x.key === "quality" && t.qualityLine(n(x.requiredVdot), n(x.currentVdot), n(Math.round((x.requiredVdot - x.currentVdot) * 10) / 10), n(x.gapPct))}
              </p>
            </li>
          ))}
        </ul>
      )}
      {a.emphasis.length > 0 && (
        <div>
          <p className="t-label mb-2">{t.emphasis}</p>
          <ul className="space-y-1.5">
            {a.emphasis.map((e) => (
              <li key={e.kind} className="flex items-baseline justify-between gap-3 text-[14px]">
                <span className="text-ink">{kind[e.kind]}</span>
                <span className="tabular text-muted">{t.share(n(e.km), e.share)}</span>
              </li>
            ))}
          </ul>
          {a.stSessions > 0 && <p className="mt-2 text-[13px] text-muted">{t.st(a.stSessions)}</p>}
        </div>
      )}
    </div>
  );
}
