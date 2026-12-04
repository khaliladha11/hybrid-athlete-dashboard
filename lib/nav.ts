/**
 * Navigasi utama (murni): daftar item, aturan "aktif", rute tanpa chrome, dan lebar konten per rute (1.5.0).
 * Dipakai BottomNav (ponsel), SideNav (rail tablet dan sidebar desktop), dan bingkai halaman.
 */
export type NavLabel = "profile" | "run" | "program" | "strength" | "trend" | "setting";
export interface NavItem {
  href: string;
  label: NavLabel;
  icon: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/", label: "profile", icon: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" },
  { href: "/run", label: "run", icon: "M13 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M9.5 21l2-6 3 2v4m-7-9 3-3 3 1 2 3 3 1" },
  { href: "/program", label: "program", icon: "M5 21V4m0 0h12l-2.5 4L17 12H5" },
  { href: "/strength", label: "strength", icon: "M3 10v4m3-6v8m0-4h12m0-4v8m3-6v4" },
  { href: "/insight", label: "trend", icon: "M3 17l5-5 4 4 8-8M15 8h5v5" },
  { href: "/setting", label: "setting", icon: "M4 6h9m4 0h3M4 12h3m4 0h9M4 18h11m4 0h1M15 4v4M9 10v4M17 16v4" },
];

/** Ponsel: Tren bukan tab (dibuka dari Profil), jadi `/insight` dihitung bagian Profil seperti sebelum 1.5.0. */
export const TAB_ITEMS: readonly NavItem[] = NAV_ITEMS.filter((i) => i.label !== "trend");

export type NavVariant = "tabs" | "side";

export function isNavActive(item: NavItem, pathname: string, variant: NavVariant): boolean {
  if (item.href === "/") return pathname === "/" || pathname.startsWith("/activity") || (variant === "tabs" && pathname.startsWith("/insight"));
  return pathname.startsWith(item.href);
}

/** BottomNav tersembunyi: onboarding, halaman kunci sandi, dan wizard program (footer lengket miliknya sendiri). */
export function hidesBottomNav(pathname: string): boolean {
  return hidesSideNav(pathname) || pathname.startsWith("/program/baru");
}

/** Rail/sidebar tersembunyi (1.5.1): hanya onboarding dan kunci sandi; wizard program tetap berdampingan dengan sidebar di desktop. */
export function hidesSideNav(pathname: string): boolean {
  return pathname.startsWith("/onboarding") || pathname === "/unlock";
}

/**
 * Lebar konten per rute (tablet ke atas; ponsel selalu satu kolom `max-w-xl`):
 * wide 1120 (halaman dengan grid), form 640 (wizard program), card 560 (onboarding, kunci sandi), reading 720 (bantuan, offline, detail aktivitas).
 */
export type ContentWidth = "wide" | "form" | "card" | "reading" | "narrow";
export function contentWidth(pathname: string): ContentWidth {
  if (hidesSideNav(pathname)) return "card";
  if (pathname.startsWith("/program/baru")) return "form";
  // Mode latihan (/strength/sesi) adalah overlay layar penuh dengan lebarnya sendiri.
  if (pathname.startsWith("/strength/sesi")) return "narrow";
  if (["/", "/run", "/strength", "/program", "/insight", "/setting"].some((r) => (r === "/" ? pathname === "/" : pathname === r || pathname.startsWith(`${r}/`)))) return "wide";
  if (pathname.startsWith("/bantuan") || pathname.startsWith("/offline") || pathname.startsWith("/activity")) return "reading";
  return "narrow";
}
