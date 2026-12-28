import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, ls, seed } from "./helpers";

/** Layout responsif 1.6.0 (Demo Mode, data fiktif): semua halaman di 375, 768, 1024, 1440, 1920, gelap dan terang. */
const WIDTHS = [375, 768, 1024, 1440, 1920] as const;
const SCHEMES = ["dark", "light"] as const;
const heightFor = (w: number) => (w < 768 ? 812 : 900);

const wib = (offsetDays = 0) => new Date(Date.now() + 7 * 3600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10);
const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
const plus = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const START = mondayOf(wib(-21));
const PROGRAM = {
  id: "hm-uji",
  race: "hm",
  goal: "2:10:00",
  startDate: START,
  raceDate: plus(START, 7 * 14 - 1),
  runsPerWeek: 3,
  status: "aktif",
  event: { name: "Lomba Uji" },
  baseline: { predictionSec: 8100 },
  pauses: [],
  overrides: [],
  others: [],
};

const PAGES = ["/", "/run", "/strength", "/program", "/program/laporan?id=hm-uji", "/insight", "/setting", "/bantuan", "/offline"] as const;

async function open(page: Page, path: string, w: number, scheme: "dark" | "light") {
  await page.setViewportSize({ width: w, height: heightFor(w) });
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
  await page.goto(path);
  await expect(page.locator("main")).toBeVisible();
}
const noOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.describe("responsif semua halaman", () => {
  test.beforeEach(async ({ page }) => seed(page, { "hybrid-athlete.schema": "2", "hybrid-athlete.program": PROGRAM }));

  for (const w of WIDTHS)
    for (const scheme of SCHEMES)
      for (const path of PAGES)
        test(`${path} ${w}px ${scheme}: tanpa gulir horizontal dan a11y`, async ({ page }) => {
          await open(page, path, w, scheme);
          await page.waitForTimeout(300);
          expect(await noOverflow(page)).toBe(true);
          await expectNoA11yViolations(page);
        });

  for (const w of WIDTHS)
    for (const scheme of SCHEMES) {
      test(`/program/baru ${w}px ${scheme}: wizard terpusat, tanpa gulir horizontal, a11y`, async ({ page }) => {
        await open(page, "/program/baru", w, scheme);
        await expect(page.getByText("Langkah 1/6")).toBeVisible();
        expect(await noOverflow(page)).toBe(true);
        if (w >= 768) {
          const box = (await page.locator("main").boundingBox())!;
          expect(box.width).toBeLessThanOrEqual(660);
        }
        await expectNoA11yViolations(page);
      });
    }

  for (const [lang, action] of [["id", "Buka Program"], ["en", "Open Program"]] as const)
    test(`ringkasan program (${lang}): nama tautan memuat teks yang terlihat`, async ({ page }) => {
      await open(page, "/", 375, "dark");
      if (lang === "en") await page.getByRole("button", { name: "Ganti bahasa ke English" }).click();
      const link = page.getByRole("link", { name: action });
      await expect(link).toHaveCount(1);
      const visible = (await link.locator(".t-label").allTextContents()).join(" ");
      expect(visible).toContain(" · ");
      await expect(link).toHaveAccessibleName(new RegExp(`^Program Half Marathon: ${visible.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
      await expectNoA11yViolations(page);
    });

  test("ubah ukuran: sheet gerakan tetap terbuka, jadi panel di 1440 dan sheet bawah di 375, fokus kembali", async ({ page }) => {
    await open(page, "/strength", 1440, "dark");
    const card = page.locator("ol li button").first();
    await card.click();
    const dlg = page.locator("dialog[open]");
    await expect(dlg).toBeVisible();
    const wide = (await dlg.boundingBox())!;
    expect(wide.x + wide.width).toBeGreaterThan(1440 - 8); // menempel di kanan
    expect(wide.width).toBeLessThan(600);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(dlg).toBeVisible();
    const narrow = (await dlg.boundingBox())!;
    expect(narrow.y + narrow.height).toBeGreaterThan(812 - 8); // menempel di bawah
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(dlg).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
    await expect(card).toBeFocused();
  });

  test("ubah ukuran: mode latihan tetap berjalan, set tercatat dan timer tidak hilang", async ({ page }) => {
    await open(page, "/strength", 1440, "dark");
    await page.getByRole("button", { name: "Mulai sesi", exact: true }).click();
    await expect(page).toHaveURL(/\/strength\/sesi/);
    const done = page.getByRole("button", { name: /^Selesai set/ });
    await done.click();
    await page.waitForTimeout(300);
    const setsOf = async () => JSON.parse((await ls(page, "hybrid-athlete.st-active.v1")) ?? "null").sets.flat().length;
    const before = await setsOf();
    expect(before).toBeGreaterThan(0);
    await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 7));
    for (const [w, h] of [[375, 812], [768, 1024], [1024, 768], [1920, 1080]] as const) {
      await page.setViewportSize({ width: w, height: h });
      expect(await noOverflow(page)).toBe(true);
      expect(await setsOf()).toBe(before);
    }
    expect(await page.evaluate(() => (window as unknown as { __marker: number }).__marker)).toBe(7);
    await expect(page).toHaveURL(/\/strength\/sesi/);
    await expectNoA11yViolations(page);
  });
});

// Terpisah dari describe di atas: `seed` hanya berlaku sekali per halaman, jadi status "selesai" dari beforeEach akan menang.
test.describe("responsif tanpa program atau onboarding", () => {
  test("ubah ukuran: wizard program di tengah langkah menyimpan isian", async ({ page }) => {
    await seed(page, { "hybrid-athlete.schema": "2", "hybrid-athlete.program": null });
    await open(page, "/program/baru", 1440, "dark");
    await page.getByLabel("Nama acara").fill("Uji Half");
    await page.getByRole("radio", { name: "HM" }).click();
    await page.getByLabel("Hari H").fill(wib(130));
    await page.getByRole("button", { name: "Lanjut", exact: true }).click();
    await expect(page.getByText("Langkah 2 dari 6: Kondisi saat ini")).toBeAttached();
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.getByText("Langkah 2 dari 6: Kondisi saat ini")).toBeAttached();
    await page.getByRole("button", { name: /Kembali/ }).first().click();
    await expect(page.getByLabel("Nama acara")).toHaveValue("Uji Half");
    expect(await noOverflow(page)).toBe(true);
  });

  for (const w of WIDTHS)
    for (const scheme of SCHEMES)
      test(`/onboarding ${w}px ${scheme}: kartu terpusat tanpa sidebar`, async ({ page }) => {
        await seed(page, { "hybrid-athlete.onboarding.v1": null });
        await open(page, "/onboarding", w, scheme);
        await expect(page).toHaveURL(/\/onboarding$/);
        await expect(page.getByRole("navigation", { name: "Navigasi utama" })).toHaveCount(0);
        expect(await noOverflow(page)).toBe(true);
        await expectNoA11yViolations(page);
      });
});
