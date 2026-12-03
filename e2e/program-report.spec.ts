import { expect, test } from "@playwright/test";
import { expectNoA11yViolations, ls, seed } from "./helpers";

/** Laporan program 1.4.0 (docs/PROGRAM-SETUP.md §4.3). Data fiktif, Demo Mode. */

const wib = (offsetDays = 0) => new Date(Date.now() + 7 * 3600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10);
const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
const plus = (iso: string, days: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

// Program aktif minggu ke-4: minggu 2 dijeda, easy minggu 3 dilewati. Program arsip 10 minggu, selesai sebelum hari ini.
const START = mondayOf(wib(-21));
const ARCH = mondayOf(wib(-120));
const PROGRAM = () => ({
  id: "hm-uji",
  race: "hm",
  goal: "2:10:00",
  startDate: START,
  raceDate: plus(START, 7 * 14 - 1),
  runsPerWeek: 3,
  status: "aktif",
  event: { name: "Lomba Uji" },
  baseline: { predictionSec: 8100 },
  pauses: [{ from: plus(START, 7), to: plus(START, 14) }],
  overrides: [{ sessionId: "hm-uji:3:kamis:easy", action: "skip", decidedAt: `${plus(START, 17)}T01:00:00.000Z` }],
  others: [{ id: "10k-arsip", race: "10k", goal: "55:00", startDate: ARCH, raceDate: plus(ARCH, 7 * 10 - 1), runsPerWeek: 3, status: "diarsipkan", event: { name: "Lomba Arsip" }, pauses: [{ from: plus(ARCH, 49) }], overrides: [] }],
});

test.describe("laporan program (1.4.0)", () => {
  test.beforeEach(async ({ page }) => {
    await seed(page, { "hybrid-athlete.schema": "2", "hybrid-athlete.program": PROGRAM() });
  });

  test("program aktif: Catatan Gita, kelengkapan, minggu jeda, tabel @smoke", async ({ page }) => {
    await page.goto("/program");
    await page.getByRole("link", { name: "Laporan program" }).first().click();
    await expect(page).toHaveURL(/\/program\/laporan\?id=hm-uji$/);
    await expect(page.getByRole("heading", { level: 1, name: "Lomba Uji" })).toBeVisible();
    await expect(page.getByText(/^Minggu ke-4 dari 14, /)).toBeVisible();
    await expect(page.getByText("1 minggu jeda tidak dihitung.", { exact: false })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kelengkapan program" })).toBeVisible();
    // Minggu dengan sesi dilewati: tetap dihitung di penyebut.
    await expect(page.getByRole("listitem").filter({ hasText: /^1 dilewati$/ })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: /saat jeda$/ })).not.toHaveText(/^0 /);
    await expect(page.getByRole("img", { name: /Grafik sesi terpenuhi per minggu, 14 minggu/ })).toBeVisible();
    await page.getByRole("button", { name: "Lihat tabel" }).click();
    const table = page.getByRole("table");
    await expect(table.getByRole("row").filter({ hasText: /^2/ })).toContainText("Jeda");
    await expect(table.getByRole("row").filter({ hasText: /^4/ })).toContainText("Minggu ini");
    await expectNoA11yViolations(page);
  });

  test("program arsip: rekap dibekukan sekali dan dibaca dari program", async ({ page }) => {
    await page.goto("/program");
    await page.getByRole("button", { name: /Aksi untuk Lomba Arsip/ }).click();
    await page.getByRole("link", { name: "Laporan program" }).last().click();
    await expect(page.getByRole("heading", { level: 1, name: "Lomba Arsip" })).toBeVisible();
    await expect(page.getByText("Diarsipkan", { exact: true })).toBeVisible();
    await expect(page.getByText(/^Program 10 minggu selesai /)).toBeVisible();
    await expect(page.getByText(/^Rekap dibekukan /)).toBeVisible();
    const saved = JSON.parse((await ls(page, "hybrid-athlete.program")) ?? "{}");
    const arch = saved.others.find((o: { id: string }) => o.id === "10k-arsip");
    expect(arch.recap).toMatchObject({ v: 1 });
    // Jeda yang tidak ditutup: laporan berhenti di awal jeda (7 minggu).
    expect(arch.recap.weeks).toHaveLength(7);
    await expectNoA11yViolations(page);
  });

  test("bagikan rekap: PNG story dari sheet", async ({ page }) => {
    await page.goto("/program/laporan?id=hm-uji");
    await page.getByRole("button", { name: "Bagikan rekap" }).click();
    const dialog = page.getByRole("dialog", { name: "Bagikan rekap program" });
    await expect(dialog.getByRole("img", { name: /1080×1920/ })).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: "Unduh PNG" }).click()]);
    expect(download.suggestedFilename()).toBe("hybrid-athlete-program-hm-uji.png");
  });

  test("id tidak dikenal: pesan, tanpa grafik", async ({ page }) => {
    await page.goto("/program/laporan?id=tidak-ada");
    await expect(page.getByText("Program ini tidak ditemukan di perangkat ini.")).toBeVisible();
  });
});
