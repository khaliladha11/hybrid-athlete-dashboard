import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, seed } from "./helpers";

/** Layout responsif 1.5.0 (Demo Mode): Profil dan Lari di 375, 768, 1024, 1440, 1920, gelap dan terang. */
const WIDTHS = [375, 768, 1024, 1440, 1920] as const;
const SCHEMES = ["dark", "light"] as const;
const PATHS = ["/", "/run"] as const;
const NAV = { name: "Navigasi utama" };

const heightFor = (w: number) => (w < 768 ? 812 : 900);

async function open(page: Page, path: string, w: number, scheme: "dark" | "light") {
  await page.setViewportSize({ width: w, height: heightFor(w) });
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
  await page.goto(path);
  await expect(page.locator("main")).toBeVisible();
}

test.describe("responsif", () => {
  test.beforeEach(async ({ page }) => seed(page));

  for (const w of WIDTHS)
    for (const scheme of SCHEMES)
      for (const path of PATHS) {
        test(`${path} ${w}px ${scheme}: tanpa gulir horizontal, satu navigasi, a11y`, async ({ page }) => {
          await open(page, path, w, scheme);
          const over = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
          expect(over.sw).toBeLessThanOrEqual(over.cw);

          // Hanya satu landmark navigasi yang terlihat.
          const nav = page.getByRole("navigation", NAV);
          await expect(nav).toHaveCount(1);
          const box = (await nav.boundingBox())!;
          if (w < 768) expect(box.y).toBeGreaterThan(heightFor(w) / 2);
          else if (w < 1024) expect(box.width).toBeLessThan(120);
          else expect(box.width).toBeGreaterThanOrEqual(220);

          // Area sentuh >= 44px untuk setiap tautan navigasi.
          for (const l of await nav.getByRole("link").all()) expect((await l.boundingBox())!.height).toBeGreaterThanOrEqual(44);

          await expectNoA11yViolations(page);
        });
      }

  test("keyboard: Tab pertama = lewati ke konten, lalu navigasi, fokus terlihat", async ({ page }) => {
    await open(page, "/", 1440, "dark");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Lewati ke konten" });
    await expect(skip).toBeFocused();
    expect(await skip.evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe("none");
    await page.keyboard.press("Tab");
    // Sidebar lebih dulu daripada konten utama (tautan logo, lalu item navigasi).
    const focusedInside = await page.evaluate(() => !!document.activeElement?.closest("nav, a[aria-label]") && !document.activeElement?.closest("main"));
    expect(focusedInside).toBe(true);
    await page.keyboard.press("Tab");
    await expect(page.getByRole("navigation", NAV).getByRole("link", { name: "Profil", exact: true })).toBeFocused();
    expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).not.toBe("none");
  });

  test("lewati ke konten memindahkan fokus ke main", async ({ page }) => {
    await open(page, "/run", 1440, "dark");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    expect(await page.evaluate(() => document.activeElement?.id)).toBe("konten");
  });

  test("ubah ukuran jendela: tanpa muat ulang, hasil generate dan isian tetap, navigasi benar", async ({ page }) => {
    await open(page, "/run", 1440, "dark");
    await page.getByRole("radio", { name: "30'" }).click();
    await page.getByRole("radio", { name: /High/ }).click();
    const title = page.locator("section[aria-live=polite] h2");
    const before = { title: await title.innerText(), seed: await page.locator("section[aria-live=polite] p.t-label").first().innerText() };
    await page.evaluate(() => ((window as unknown as { __marker: number }).__marker = 42));

    await page.setViewportSize({ width: 375, height: 812 });
    await expect(page.getByRole("navigation", NAV).getByRole("link", { name: "Lari", exact: true })).toHaveAttribute("aria-current", "page");
    expect((await page.getByRole("navigation", NAV).boundingBox())!.y).toBeGreaterThan(400);
    await expect(page.getByRole("radio", { name: "30'" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("radio", { name: /High/ })).toHaveAttribute("aria-checked", "true");
    expect(await title.innerText()).toBe(before.title);

    await page.setViewportSize({ width: 1440, height: 900 });
    expect((await page.getByRole("navigation", NAV).boundingBox())!.width).toBeGreaterThanOrEqual(220);
    expect(await title.innerText()).toBe(before.title);
    expect(await page.locator("section[aria-live=polite] p.t-label").first().innerText()).toBe(before.seed);
    expect(await page.evaluate(() => (window as unknown as { __marker: number }).__marker)).toBe(42);
    const over = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    expect(over).toBe(true);
  });

  for (const path of PATHS)
    test(`${path} 1440px: pergeseran layout saat muat kecil (CLS)`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.addInitScript(() => {
        (window as unknown as { __cls: number }).__cls = 0;
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(0.1);
    });
});
