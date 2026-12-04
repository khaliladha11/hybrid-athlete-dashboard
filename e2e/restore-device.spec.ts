import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { E2E_PASSCODE } from "../playwright.config";
import { buildBackup } from "../lib/backup";
import { ONBOARDED, SETTINGS, expectNoA11yViolations, ls, seed } from "./helpers";

// Dua perangkat (dua browser context) memakai satu server sinkron dengan Redis tiruan di memori (:3302).
// Semua data fiktif. Satu worker (serial) karena server dan Redis tiruan dipakai bersama.
test.describe.configure({ mode: "serial" });

const SYNC = "http://localhost:3302";
const OFF = "http://localhost:3300";
const ONB = "hybrid-athlete.onboarding.v1";
const SET = "hybrid-athlete.settings.v1";

test.beforeEach(async ({ request }) => {
  await request.get("http://127.0.0.1:3399/?reset");
});

async function device(browser: Browser, baseURL = SYNC, unlock = true): Promise<{ ctx: BrowserContext; page: Page }> {
  const ctx = await browser.newContext({ baseURL, locale: "id-ID", timezoneId: "Asia/Jakarta", viewport: { width: 1280, height: 800 } });
  if (unlock) expect((await ctx.request.post("/api/unlock", { data: { passcode: E2E_PASSCODE } })).ok()).toBe(true);
  return { ctx, page: await ctx.newPage() };
}

type Parts = Record<string, { rev: number; data: unknown }>;
const serverParts = async (ctx: BrowserContext): Promise<Parts> => ((await (await ctx.request.get("/api/sync")).json()) as { parts: Parts }).parts;
const revs = (p: Parts) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.rev]));

/** Ponsel: sudah selesai onboarding, bernama "Atlet Uji", dan sudah mendorong datanya ke server. */
async function phone(browser: Browser, onboarding: Record<string, unknown> = ONBOARDED) {
  const d = await device(browser);
  await seed(d.page, { [ONB]: onboarding });
  await d.page.goto("/");
  await expect.poll(async () => ((await serverParts(d.ctx)).onboarding.data as { completedAt?: string } | null)?.completedAt, { timeout: 15_000 }).toBeTruthy();
  return d;
}

/** Jalankan wizard sampai ringkasan lalu tekan selesai, dengan nama lain supaya terlihat bila data tertimpa. */
async function driveToSummary(page: Page, name: string) {
  for (let i = 0; i < 30 && !(await page.getByRole("heading", { name: "Siap latihan" }).isVisible().catch(() => false)); i++) {
    const terms = page.getByRole("checkbox", { name: "Saya mengerti dan setuju." });
    if (await terms.isVisible().catch(() => false)) await terms.check();
    const field = page.getByRole("textbox", { name: /Nama/ });
    if ((await field.isVisible().catch(() => false)) && !(await field.inputValue())) {
      await field.fill(name);
      await field.blur();
    }
    const none = page.getByRole("button", { name: "Tidak ada kondisi" });
    if ((await none.isVisible().catch(() => false)) && (await none.getAttribute("aria-pressed")) !== "true") await none.click();
    const zones = page.getByRole("radiogroup", { name: "Cara mengisi zona lari" });
    if ((await zones.isVisible().catch(() => false)) && !(await zones.getByRole("radio", { checked: true }).count())) await zones.getByRole("radio").first().click();
    for (const label of ["Mulai dari awal", "Mulai", "Setuju dan lanjut", "Lanjut dengan Demo Mode", "Nanti saja", "Simpan dan lanjut", "Lanjut"]) {
      const b = page.getByRole("button", { name: label, exact: true });
      if ((await b.isVisible().catch(() => false)) && (await b.isEnabled())) {
        await b.click();
        break;
      }
    }
    await page.waitForTimeout(300);
  }
}

test.describe("dua perangkat", () => {
  test("perangkat baru dengan data di server: tanpa wizard, data identik, pemberitahuan, axe hijau", async ({ browser }) => {
    const a = await phone(browser);
    const b = await device(browser);
    const visited: string[] = [];
    b.page.on("framenavigated", (f) => f === b.page.mainFrame() && visited.push(new URL(f.url()).pathname));
    await b.page.goto("/");
    await expect(b.page.getByRole("note").filter({ hasText: "Data dipulihkan dari perangkat lain" })).toBeVisible();
    expect(visited.some((p) => p.startsWith("/onboarding"))).toBe(false);
    expect(JSON.parse((await ls(b.page, SET)) ?? "{}").profile.name).toBe("Atlet Uji");
    expect(JSON.parse((await ls(b.page, ONB)) ?? "{}").completedAt).toBeTruthy();
    await expectNoA11yViolations(b.page);
    await a.ctx.close();
    await b.ctx.close();
  });

  test("perangkat baru tanpa data di server: wizard biasa", async ({ browser }) => {
    const b = await device(browser);
    await b.page.goto("/");
    await expect(b.page).toHaveURL(/\/onboarding/);
    await expect(b.page.getByRole("heading", { name: "Hybrid Athlete", level: 1 })).toBeVisible();
    await b.ctx.close();
  });

  test("sinkron tidak aktif: pilihan pulih setara, Mulai dari awal tetap ada, impor berjalan", async ({ browser }) => {
    const b = await device(browser, OFF, false);
    await b.page.goto("/");
    await expect(b.page).toHaveURL(/\/onboarding/);
    await expect(b.page.getByRole("heading", { name: "Pernah memakai di perangkat lain?" })).toBeVisible();
    const imp = b.page.getByRole("button", { name: "Impor cadangan dari perangkat lain" });
    const enable = b.page.getByRole("link", { name: "Aktifkan sinkron" });
    await expect(b.page.getByRole("button", { name: "Mulai dari awal" })).toBeVisible();
    const [ib, eb] = await Promise.all([imp.boundingBox(), enable.boundingBox()]);
    expect(ib!.width).toBeCloseTo(eb!.width, 0);
    expect(ib!.height).toBeCloseTo(eb!.height, 0);
    expect(ib!.height).toBeGreaterThanOrEqual(44);
    await expectNoA11yViolations(b.page);

    const backup = buildBackup({ log: [], settings: { ...SETTINGS, equipment: undefined } as never, program: null, onboarding: { ...ONBOARDED, termsVersion: 2 } as never, now: "2026-10-26T00:00:00.000Z" });
    await b.page.locator('input[type="file"]').setInputFiles({ name: "cadangan.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)) });
    // Impor berhasil: wizard langsung ke ringkasan (disclaimer sudah disetujui di cadangan) dan data terpasang.
    await expect(b.page.getByRole("heading", { name: "Siap latihan" })).toBeVisible();
    expect(JSON.parse((await ls(b.page, SET)) ?? "{}").profile.name).toBe("Atlet Uji");
    await b.ctx.close();
  });

  test("di tengah wizard: Profilmu ditemukan, pulihkan dan lewati pengaturan", async ({ browser }) => {
    const b = await device(browser);
    await b.page.goto("/");
    await expect(b.page).toHaveURL(/\/onboarding/);
    const a = await phone(browser);
    await b.page.getByRole("button", { name: "Mulai", exact: true }).click();
    const card = b.page.getByRole("region", { name: "Profilmu ditemukan" });
    await expect(card).toBeVisible();
    await expectNoA11yViolations(b.page);
    await card.getByRole("button", { name: "Pulihkan dan lewati pengaturan" }).click();
    await expect(b.page).not.toHaveURL(/\/onboarding/);
    expect(JSON.parse((await ls(b.page, SET)) ?? "{}").profile.name).toBe("Atlet Uji");
    await a.ctx.close();
    await b.ctx.close();
  });

  test("perangkat baru tidak mengubah server sebelum menarik", async ({ browser }) => {
    const b = await device(browser);
    await b.page.goto("/");
    await expect(b.page).toHaveURL(/\/onboarding/);
    const a = await phone(browser);
    const before = revs(await serverParts(a.ctx));
    await b.page.getByRole("button", { name: "Mulai", exact: true }).click();
    await b.page.getByRole("region", { name: "Profilmu ditemukan" }).getByRole("button", { name: "Lanjut tanpa memulihkan" }).click();
    const field = b.page.getByRole("textbox", { name: /Nama/ });
    await b.page.getByRole("checkbox", { name: "Saya mengerti dan setuju." }).check();
    await b.page.getByRole("button", { name: "Setuju dan lanjut", exact: true }).click();
    await b.page.getByRole("button", { name: "Lanjut dengan Demo Mode" }).click();
    await field.waitFor({ state: "visible", timeout: 10_000 }).catch(() => {});
    await b.page.waitForTimeout(5000);
    expect(revs(await serverParts(a.ctx))).toEqual(before);
    expect(((await serverParts(a.ctx)).profile.data as { name?: string }).name).toBe("Atlet Uji");
    await a.ctx.close();
    await b.ctx.close();
  });

  test("selesai dengan sengaja saat server berisi data: ditanya, data yang ada dipakai", async ({ browser }) => {
    const b = await device(browser);
    await b.page.goto("/");
    const a = await phone(browser);
    await b.page.getByRole("button", { name: "Mulai", exact: true }).click();
    await b.page.getByRole("region", { name: "Profilmu ditemukan" }).getByRole("button", { name: "Lanjut tanpa memulihkan" }).click();
    await driveToSummary(b.page, "Perangkat Baru");
    await b.page.getByRole("button", { name: "Mulai tur", exact: true }).click();
    const ask = b.page.getByRole("region", { name: "Data sudah ada di server" });
    await expect(ask).toBeVisible();
    await expectNoA11yViolations(b.page);
    await ask.getByRole("button", { name: "Pakai data yang sudah ada" }).click();
    await expect(b.page).not.toHaveURL(/\/onboarding/);
    expect(JSON.parse((await ls(b.page, SET)) ?? "{}").profile.name).toBe("Atlet Uji");
    expect(((await serverParts(a.ctx)).profile.data as { name?: string }).name).toBe("Atlet Uji");
    await a.ctx.close();
    await b.ctx.close();
  });

  test("selesai dengan sengaja lalu Ganti: snapshot sebelum ganti dibuat, perangkat lain menerima", async ({ browser }) => {
    const b = await device(browser);
    await b.page.goto("/");
    const a = await phone(browser);
    await b.page.getByRole("button", { name: "Mulai", exact: true }).click();
    await b.page.getByRole("region", { name: "Profilmu ditemukan" }).getByRole("button", { name: "Lanjut tanpa memulihkan" }).click();
    await driveToSummary(b.page, "Perangkat Baru");
    await b.page.getByRole("button", { name: "Lewati tur", exact: true }).click();
    await b.page.getByRole("region", { name: "Data sudah ada di server" }).getByRole("button", { name: "Ganti data di semua perangkat" }).click();
    await expect(b.page).not.toHaveURL(/\/onboarding/);
    const snaps = (await (await a.ctx.request.get("/api/sync/snapshots")).json()) as { snapshots?: { kind: string }[] } | { kind: string }[];
    const list = Array.isArray(snaps) ? snaps : (snaps.snapshots ?? []);
    expect(list.some((s) => s.kind === "before-replace")).toBe(true);
    expect(((await serverParts(a.ctx)).profile.data as { name?: string }).name).toBe("Perangkat Baru");
    await a.ctx.close();
    await b.ctx.close();
  });

  test("versi disclaimer di server lebih lama: perangkat baru hanya melihat disclaimer, data tetap", async ({ browser }) => {
    const a = await phone(browser, { ...ONBOARDED, termsVersion: 1 });
    const b = await device(browser);
    await b.page.goto("/");
    await expect(b.page.getByRole("heading", { name: "Sebelum lanjut" })).toBeVisible();
    expect(new URL(b.page.url()).pathname).not.toMatch(/^\/onboarding/);
    await b.page.getByRole("checkbox", { name: "Saya mengerti dan setuju." }).check();
    await b.page.getByRole("button", { name: "Setuju dan buka aplikasi" }).click();
    await expect(b.page.getByRole("note").filter({ hasText: "Data dipulihkan dari perangkat lain" })).toBeVisible();
    expect(JSON.parse((await ls(b.page, SET)) ?? "{}").profile.name).toBe("Atlet Uji");
    await a.ctx.close();
    await b.ctx.close();
  });
});
