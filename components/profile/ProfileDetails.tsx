"use client";

import Link from "next/link";
import { BUTTON, Card, Chip } from "@/components/ui/Card";
import { useIsClient, useResolvedProfile } from "@/lib/settings-store";
import { useLocale, useT } from "@/lib/i18n/client";
import { formatDay } from "@/lib/i18n/format";
import { PROFILE } from "@/lib/i18n/messages/profile";

/** Header Profil dari profil efektif di perangkat. Sebelum localStorage terbaca: kerangka, bukan nama default. */
export function ProfileHeader({ today }: { today?: string }) {
  const t = useT(PROFILE).header;
  const locale = useLocale();
  const profile = useResolvedProfile();
  const ready = useIsClient();
  if (!ready) {
    return (
      <header className="min-w-0 space-y-1.5" aria-busy="true">
        <div className="h-6 w-40 rounded-control bg-subtle" />
        <div className="h-4 w-56 rounded-control bg-subtle" />
      </header>
    );
  }
  return (
    <header className="flex min-w-0 flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        {/* Tablet/desktop (1.5.0): label tanggal di atas nama. Ponsel tidak berubah. */}
        {today && <p className="t-label mb-1.5 hidden md:block">{formatDay(locale, today, { weekday: "long", day: "numeric", month: "short" })}</p>}
        <h1 className="truncate text-[22px] leading-tight font-semibold md:text-[26px]">{profile.name || t.athlete}</h1>
        <p className="truncate text-[13px] text-muted">
          {[profile.age ? t.age(profile.age) : null, profile.occupation].filter(Boolean).join(" · ")}
        </p>
        {profile.category && <p className="truncate text-[13px] font-medium text-brand-ink">{profile.category}</p>}
      </div>
      <Link href="/run" className={`${BUTTON.base} ${BUTTON.primary} px-4 max-md:hidden`}>
        {t.workoutToday}
      </Link>
    </header>
  );
}

export function TargetsCard() {
  const t = useT(PROFILE).targets;
  const profile = useResolvedProfile();
  const ready = useIsClient();
  const goals = profile.targets?.goals ?? [];
  const races = profile.targets?.raceTargets ?? [];
  if (!ready) return null;
  if (!goals.length && !races.length) {
    return (
      <Card title={t.title}>
        <p className="text-body text-muted">{t.empty}</p>
        <Link href="/setting#profil" className="mt-2 inline-flex min-h-11 items-center text-body font-semibold text-brand-ink hover:underline">
          {t.fill}
        </Link>
      </Card>
    );
  }
  return (
    <Card title={t.title}>
      <div className="flex flex-wrap gap-1.5">
        {races.map((r) => (
          <Chip key={r} tone="accent">
            {r}
          </Chip>
        ))}
      </div>
      {goals.length > 0 && (
        <ul className="mt-3 space-y-1 text-body text-ink">
          {goals.map((g) => (
            <li key={g} className="flex gap-2">
              <span className="text-brand-ink" aria-hidden>
                ✓
              </span>
              {g}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
