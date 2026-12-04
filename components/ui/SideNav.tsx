"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LanguageToggle, ThemeToggle } from "@/components/ui/AppBar";
import { LogoMark } from "@/components/ui/LogoMark";
import { SyncAlert } from "@/components/sync/SyncAlert";
import { statusView } from "@/components/sync/syncStatus";
import { useLocale, useT } from "@/lib/i18n/client";
import { CHROME } from "@/lib/i18n/messages/chrome";
import { hidesSideNav, isNavActive, NAV_ITEMS } from "@/lib/nav";
import { useSyncStatus } from "@/lib/sync/client";

/**
 * Navigasi tablet dan desktop (1.5.0): rail 88px (ikon + label) di 768-1023, sidebar 256px di ≥1024. Satu elemen
 * `nav`, disembunyikan di bawah 768 (di sana BottomNav) lewat CSS, jadi hanya satu landmark yang terlihat.
 * Sticky setinggi layar dan menggulir sendiri bila isinya lebih tinggi.
 */
export function SideNav() {
  const pathname = usePathname();
  const t = useT(CHROME);
  const locale = useLocale();
  const sync = useSyncStatus();
  if (hidesSideNav(pathname)) return null;
  // Status sinkron hanya bila sinkron pernah jalan di perangkat ini; tanpa nama sumber data.
  const status = sync.state !== "off" && sync.lastSyncAt ? statusView(sync, Date.now(), locale) : null;
  return (
    <div className="sticky top-0 hidden h-dvh flex-col gap-6 overflow-y-auto border-r border-line px-2 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-6 md:flex lg:px-4">
      <Link href="/" aria-label={t.appBar.home} className="pressable flex min-h-11 items-center justify-center gap-2.5 rounded-control lg:justify-start lg:px-3">
        <LogoMark size={26} className="text-ink" />
        <span className="t-display-sm hidden pb-0 text-[19px] leading-none lg:inline">Hybrid Athlete</span>
      </Link>
      <nav aria-label={t.nav.label}>
        <ul className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(item, pathname, "side");
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`pressable flex min-h-11 flex-col items-center justify-center gap-1 rounded-control px-1 py-2 font-mono text-[10px] tracking-[0.08em] uppercase lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:py-0 lg:text-[12px] ${
                    active ? "bg-brand-soft font-semibold text-brand-ink" : "text-muted hover:bg-subtle hover:text-ink"
                  }`}
                >
                  <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 ${active ? "text-brand" : ""}`} fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={item.icon} />
                  </svg>
                  {t.nav[item.label]}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto flex flex-col items-center gap-3 lg:items-stretch lg:px-1">
        <div className="flex flex-col items-center gap-2 lg:flex-row lg:justify-between">
          <SyncAlert />
          <LanguageToggle />
          <ThemeToggle />
        </div>
        {status && <span className="t-label hidden px-2 lg:block">{status.label}</span>}
      </div>
    </div>
  );
}
