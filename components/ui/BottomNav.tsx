"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { CHROME } from "@/lib/i18n/messages/chrome";

const ITEMS: { href: string; label: "profile" | "run" | "program" | "strength" | "setting"; icon: string }[] = [
  { href: "/", label: "profile", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" },
  { href: "/run", label: "run", icon: "M13 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M9.5 21l2-6 3 2v4m-7-9 3-3 3 1 2 3 3 1" },
  { href: "/program", label: "program", icon: "M5 21V4m0 0h12l-2.5 4L17 12H5" },
  { href: "/strength", label: "strength", icon: "M3 10v4m3-6v8m0-4h12m0-4v8m3-6v4" },
  { href: "/setting", label: "setting", icon: "M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1M15 4v4M9 10v4M17 16v4" },
];

export function BottomNav() {
  const pathname = usePathname();
  const t = useT(CHROME).nav;
  // Onboarding, halaman kunci sandi, dan wizard program (1.4.0) tampil tanpa navigasi tab.
  if (pathname.startsWith("/onboarding") || pathname === "/unlock" || pathname.startsWith("/program/baru")) return null;
  return (
    <nav
      aria-label={t.label}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 backdrop-blur-md"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" || pathname.startsWith("/activity") || pathname.startsWith("/insight") : pathname.startsWith(item.href);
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
