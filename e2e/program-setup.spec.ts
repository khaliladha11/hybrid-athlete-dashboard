import { expect, test, type Page } from "@playwright/test";
import { expectNoA11yViolations, ls, seed } from "./helpers";

/** Setup program 1.4.0 (docs/PROGRAM-SETUP.md): wizard, draf, satu program aktif. Data fiktif, Demo Mode. */

const wib = (offsetDays = 0) => {
  const d = new Date(Date.now() + 7 * 3600_000 + offsetDays * 86_400_000);
  return d.toISOString().slice(0, 10);
};
const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};

const program = (id: string, race: string, goal: string, raceDate: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  race,
  goal,
  startDate: mondayOf(wib()),
  raceDate,
  runsPerWeek: 3,
  event: { name },
  ...extra,
});

/** A aktif, B nonaktif, C nonaktif dengan Hari H yang sudah lewat. */
const LIST = () => ({
  ...program("hm-a", "hm", "2:10:00", wib(120), "Lomba A", { status: "aktif" }),
  others: [
    program("10k-b", "10k", "55:00", wib(80), "Lomba B", { status: "nonaktif", overrides: [] }),
    program("5k-c", "5k", "25:00", wib(-3), "Lomba C", { status: "nonaktif", overrides: [], startDate: mondayOf(wib(-60)) }),
  ],
});

const next = (page: Page) => page.getByRole("button", { name: "Lanjut", exact: true }).click();

test.describe("setup program (1.4.0)", () => {
  test("wizard HM dari nol: enam langkah, fokus judul, lalu program aktif @smoke", async ({ page }) => {
    await seed(page, { "hybrid-athlete.schema": "2" });
    await page.goto("/program");
    await page.getByRole("link", { name: "Buat program" }).first().click();
    await expect(page).toHaveURL(/\/program\/baru$/);
    // Ponsel: layar penuh tanpa navigasi tab. Tablet/desktop (1.6.0): sidebar atau rail tetap ada.
    const phone = (page.viewportSize()?.width ?? 0) < 768;
    await expect(page.getByRole("navigation", { name: /Navigasi|Navigation/ })).toHaveCount(phone ? 0 : 1);
    await expect(page.getByText("Langkah 1/6")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "Acara" })).toBeFocused();
    await expectNoA11yViolations(page);

    await expect(page.getByRole("button", { name: "Lanjut", exact: true })).toBeDisabled();
    await page.getByLabel("Nama acara").fill("Uji Half");
    await page.getByRole("radio", { name: "HM" }).click();
    await page.getByLabel("Hari H").fill(wib(130));
    await next(page);

    await expect(page.getByRole("heading", { level: 1, name: "Kondisi saat ini" })).toBeFocused();
    await expect(page.getByText("Langkah 2 dari 6: Kondisi saat ini")).toBeAttached();
    await next(page);

    await expect(page.getByRole("heading", { level: 1, name: "Hari lari" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Selasa" })).toHaveAttribute("aria-pressed", "true");
    await expectNoA11yViolations(page);
    await next(page);
    await expect(page.getByRole("radio", { name: "Minggu" })).toHaveAttribute("aria-checked", "true");
    await next(page);
    await next(page); // strength: bawaan
    await next(page); // mulai: hari ini

    await expect(page.getByRole("heading", { level: 1, name: "Target" })).toBeVisible();
    const ack = page.getByRole("checkbox", { name: "Saya mengerti risikonya" });
    if (await ack.isVisible().catch(() => false)) await ack.check();
    await expectNoA11yViolations(page);
    await next(page);

    await expect(page.getByRole("heading", { level: 1, name: "Penilaian" })).toBeVisible();
    await next(page);
    await expect(page.getByRole("heading", { level: 1, name: "Ringkasan rencana" })).toBeVisible();
    await expect(page.getByText("Langkah 6/6")).toBeVisible();
    await expect(page.getByRole("img", { name: /Grafik rencana \d+ minggu/ })).toBeVisible();
    await expectNoA11yViolations(page);
    await page.getByRole("button", { name: "Buat program" }).click();

    await expect(page).toHaveURL(/\/program$/);
    const saved = JSON.parse((await ls(page, "hybrid-athlete.program")) ?? "{}");
    expect(saved).toMatchObject({ race: "hm", status: "aktif", event: { name: "Uji Half" }, days: { long: "Minggu" } });
    expect(await ls(page, "hybrid-athlete.program-draft")).toBeNull();
    await expect(page.getByText("Uji Half").first()).toBeVisible();
    await expect(page.getByText("Kamu di sini", { exact: false }).first()).toBeAttached();
  });

  test("draf setengah jalan ditawarkan untuk dilanjutkan", async ({ page }) => {
    await seed(page, { "hybrid-athlete.schema": "2" });
    await page.goto("/program/baru");
    await page.getByLabel("Nama acara").fill("Draf Uji");
    await page.getByLabel("Hari H").fill(wib(100));
    await next(page);
    await expect(page.getByRole("heading", { level: 1, name: "Kondisi saat ini" })).toBeVisible();
    await page.goto("/program/baru");
    await expect(page.getByRole("heading", { level: 1, name: "Ada draf program" })).toBeVisible();
    await expect(page.getByText(/Draf Uji · berhenti di langkah 2\/6/)).toBeVisible();
    await page.getByRole("button", { name: "Lanjutkan draf" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Kondisi saat ini" })).toBeVisible();
  });

  test("nonaktifkan: Profil dan generator berjalan tanpa program", async ({ page }) => {
    await seed(page, { "hybrid-athlete.schema": "2", "hybrid-athlete.program": LIST() });
    const sid = `hm-a:1:selasa:quality`;
    await page.goto(`/run?src=program&w=1&k=easy&d=30&lvl=easy&t=Easy%20run&sid=${sid}`);
    await expect(page.getByText("Dari program · Minggu 1")).toBeVisible();

    await page.goto("/program");
    await page.getByRole("button", { name: /Aksi untuk Lomba A/ }).click();
    await page.getByRole("button", { name: "Nonaktifkan" }).click();
    await expect(page.getByText(/Program dijeda\. Riwayat dan kepatuhan tetap tersimpan/)).toBeVisible();
    await page.getByRole("button", { name: "Nonaktifkan" }).click();
    await expect(page.getByText("Lomba A dinonaktifkan.")).toBeVisible();
    await expect(page.getByText("Tidak ada program aktif")).toBeVisible();
    expect(JSON.parse((await ls(page, "hybrid-athlete.program")) ?? "{}").status).toBe("nonaktif");

    await page.goto("/");
    await expect(page.locator("main")).not.toContainText(/Sesi minggu ini/);
    await page.goto(`/run?src=program&w=1&k=easy&d=30&lvl=easy&t=Easy%20run&sid=${sid}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Dari program · Minggu 1")).toHaveCount(0);
  });

  test("aktifkan program lain dengan konfirmasi; program lewat Hari H tidak bisa diaktifkan", async ({ page }) => {
    await seed(page, { "hybrid-athlete.schema": "2", "hybrid-athlete.program": LIST() });
    await page.goto("/program");
    await page.getByRole("button", { name: /Aksi untuk Lomba B/ }).click();
    await page.getByRole("button", { name: "Aktifkan" }).click();
    await expect(page.getByText("Aktifkan Lomba B? Lomba A akan dinonaktifkan.")).toBeVisible();
    await page.getByRole("button", { name: "Aktifkan" }).click();
    await expect(page.getByText("Lomba B aktif.")).toBeVisible();
    const saved = JSON.parse((await ls(page, "hybrid-athlete.program")) ?? "{}");
    expect(saved.id).toBe("10k-b");
    expect(saved.others.find((o: { id: string }) => o.id === "hm-a").status).toBe("nonaktif");

    // Lewat Hari H: hanya duplikat.
    await page.getByRole("button", { name: /Aksi untuk Lomba C/ }).click();
    await expect(page.getByText(/Hari H sudah lewat\. Duplikat dengan tanggal baru/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Aktifkan" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Duplikat dengan tanggal baru" })).toHaveAttribute("href", /mode=duplicate&from=5k-c/);
    await expectNoA11yViolations(page);
  });
});
