"use client";

import { usePathname } from "next/navigation";
import { SideNav } from "@/components/ui/SideNav";
import { useT } from "@/lib/i18n/client";
import { CHROME } from "@/lib/i18n/messages/chrome";
import { contentWidth, hidesSideNav, type ContentWidth } from "@/lib/nav";

/**
 * Bingkai halaman (1.5.0). Markup sama di semua lebar; tablet/desktop menambah kolom navigasi lewat CSS grid.
 * Lebar konten dipilih per rute (pathname identik di server dan client, jadi tanpa beda hydration).
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const chrome = !hidesSideNav(pathname);
  return (
    <div className={chrome ? "md:grid md:grid-cols-[var(--rail-w)_minmax(0,1fr)] lg:grid-cols-[var(--sidebar-w)_minmax(0,1fr)]" : undefined}>
      <SideNav />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Tautan "lewati ke konten": elemen pertama yang bisa difokus, hanya terlihat saat difokus. */
export function SkipLink() {
  const t = useT(CHROME).nav;
  return (
    <a
      href="#konten"
      className="fixed top-2 left-2 z-[60] -translate-y-24 rounded-control bg-brand px-4 py-3 font-semibold text-on-brand focus:translate-y-[env(safe-area-inset-top)]"
    >
      {t.skip}
    </a>
  );
}

const WIDTH: Record<ContentWidth, string> = {
  wide: "md:max-w-[var(--content-max)]",
  form: "md:max-w-[40rem]",
  card: "md:max-w-[35rem] md:pt-16",
  reading: "md:max-w-[45rem]",
  narrow: "",
};

/** `<main>`: ponsel satu kolom 36rem; dari tablet lebarnya mengikuti rute (lihat `contentWidth`). Padding bawah memberi ruang BottomNav (<768). */
export function MainFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const width = contentWidth(pathname);
  return (
    <main id="konten" tabIndex={-1} className={`safe-x mx-auto w-full max-w-xl pt-3 pb-[calc(7rem+env(safe-area-inset-bottom))] outline-none md:px-[var(--gutter)] md:pt-8 md:pb-12 ${WIDTH[width]}`}>
      {children}
    </main>
  );
}
