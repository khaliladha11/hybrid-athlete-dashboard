import { describe, expect, it } from "vitest";
import { ONBOARDING } from "@/lib/i18n/messages/onboarding";

// Teks pemulihan di perangkat baru (1.4.1): pilihan jelas, tanpa tanda seru atau dash panjang, kedua bahasa.
const texts = (o: unknown): string[] => (typeof o === "string" ? [o] : o && typeof o === "object" ? Object.values(o).flatMap(texts) : []);

describe("teks pulih di perangkat baru", () => {
  it("kartu perangkat lain: dua pilihan setara dan mulai dari awal", () => {
    expect(ONBOARDING.id.wizard.otherDevice.importOther).toBe("Impor cadangan dari perangkat lain");
    expect(ONBOARDING.id.wizard.otherDevice.enableSync).toBe("Aktifkan sinkron");
    expect(ONBOARDING.id.wizard.otherDevice.startFresh).toBe("Mulai dari awal");
    expect(ONBOARDING.en.wizard.otherDevice.importOther).toBe("Import a backup from another device");
  });

  it("jaring pengaman dan pertanyaan ganti", () => {
    expect(ONBOARDING.id.wizard.found.title).toBe("Profilmu ditemukan");
    expect(ONBOARDING.id.wizard.found.restore).toBe("Pulihkan dan lewati pengaturan");
    expect(ONBOARDING.id.wizard.ask.keep).toBe("Pakai data yang sudah ada");
    expect(ONBOARDING.id.wizard.ask.replace).toBe("Ganti data di semua perangkat");
    expect(ONBOARDING.id.gate.restored).toBe("Data dipulihkan dari perangkat lain");
  });

  it("tanpa tanda seru atau dash panjang di string baru", () => {
    for (const l of ["id", "en"] as const) {
      const all = [...texts(ONBOARDING[l].wizard.otherDevice), ...texts(ONBOARDING[l].wizard.found), ...texts(ONBOARDING[l].wizard.ask), ONBOARDING[l].wizard.unreachable, ONBOARDING[l].gate.restoring, ONBOARDING[l].gate.restored];
      for (const t of all) expect(t, t).not.toMatch(/[!—–]/);
    }
  });
});
