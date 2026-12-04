"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { CHROME } from "@/lib/i18n/messages/chrome";
import { hidesBottomNav, isNavActive, TAB_ITEMS } from "@/lib/nav";

export function BottomNav() {
  const pathname = usePathname();
  const t = useT(CHROME).nav;
  // Onboarding, halaman kunci sandi, dan wizard program (1.4.0) tampil tanpa navigasi tab. Dari tablet (768) rail/sidebar mengambil alih.
  if (hidesBottomNav(pathname)) return null;
  return (
    <nav
      aria-label={t.label}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TAB_ITEMS.map((item) => {
          const active = isNavActive(item, pathname, "tabs");
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`pressable relative flex min-h-14 flex-col items-center justify-center gap-1 py-2 font-mono text-[10px] tracking-[0.08em] uppercase ${
                  active ? "font-semibold text-brand-ink" : "text-muted hover:text-ink"
                }`}
              >
                {/* Indikator aktif: garis oranye di tepi atas. */}
                <span aria-hidden className={`absolute inset-x-4 top-0 h-[3px] rounded-b-sm ${active ? "bg-brand" : "bg-transparent"}`} />
                <svg viewBox="0 0 24 24" className={`h-6 w-6 ${active ? "text-brand" : ""}`} fill="none" stroke="currentColor" strokeWidth={active ? 2.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d={item.icon} />
                </svg>
                {t[item.label]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
