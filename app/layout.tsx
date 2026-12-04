import { headers } from "next/headers";
import { OfflineAgent } from "@/components/offline/OfflineAgent";
import type { Metadata, Viewport } from "next";
import { Archivo, Geist_Mono } from "next/font/google";
import { AppBar } from "@/components/ui/AppBar";
import { BottomNav } from "@/components/ui/BottomNav";
import { AppShell, MainFrame, SkipLink } from "@/components/ui/AppShell";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { TourProvider } from "@/components/onboarding/Tour";
import { SyncAgent } from "@/components/sync/SyncAgent";
import { DemoBanner } from "@/components/ui/DemoBanner";
import { passcodeConfig } from "@/lib/auth/config";
import { redisEnv } from "@/lib/redis";
import { availability } from "@/lib/sync/server";
import { isDemoMode } from "@/lib/intervals/data-source";
import { THEME_BOOT_SCRIPT } from "@/lib/preference-keys";
import { LocaleProvider } from "@/lib/i18n/client";
import { CHROME } from "@/lib/i18n/messages/chrome";
import { getLocale } from "@/lib/i18n/server";
import "./globals.css";

// Archivo variable (sumbu wdth untuk display condensed & ledger expanded) + Geist Mono untuk label.
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-archivo",
});
const geistMono = Geist_Mono({ subsets: ["latin"], display: "swap", variable: "--font-geist-mono" });

const METADATA: Metadata = {
  title: "Hybrid Athlete Dashboard",
  applicationName: "Hybrid App",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Hybrid App",
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

/** Deskripsi mengikuti bahasa (1.2.0). */
export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { ...METADATA, description: CHROME[locale].meta.description };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f6" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Nonce CSP dari proxy.ts (0.16) untuk script tema inline.
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  // Bahasa (1.2.0): cookie ha-lang → Accept-Language → Indonesia. Client mengikuti lewat LocaleProvider.
  const locale = await getLocale();
  return (
    // data-theme dipasang oleh script boot sebelum hydrate → abaikan perbedaan atribut.
    <html lang={locale} suppressHydrationWarning className={`${archivo.variable} ${geistMono.variable}`}>
      <head>
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh pt-[env(safe-area-inset-top)]">
        <LocaleProvider locale={locale}>
        {/* iOS standalone + black-translucent: konten tembus ke bawah status bar.
            Strip gelap ini menjaga jam/baterai (teks putih) tetap terbaca di light mode. */}
        <div aria-hidden className="fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-black" />
        {isDemoMode() && <DemoBanner />}
        {/* Mode offline (0.16): service worker, banner "Sedang offline", prompt versi baru. */}
        <OfflineAgent />
        <SkipLink />
        <AppShell>
        <AppBar />
        {/* Sinkron hanya bila server menyatakan aktif (sandi + database); browser hanya menerima boolean. */}
        <SyncAgent enabled={availability(passcodeConfig(), redisEnv()).sync} />
        <TourProvider>
          <MainFrame>
            <OnboardingGate syncEnabled={availability(passcodeConfig(), redisEnv()).sync}>{children}</OnboardingGate>
          </MainFrame>
          <BottomNav />
        </TourProvider>
        </AppShell>
        </LocaleProvider>
      </body>
    </html>
  );
}
