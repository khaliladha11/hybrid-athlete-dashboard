import { describe, expect, it } from "vitest";
import { PROGRAM_SETUP } from "@/lib/i18n/messages/program-setup";
import { TOTAL_STEPS, WIZARD_STEPS, stepNumber } from "@/lib/program/wizard";

// Kamus setup program 1.4.0: setiap layar wizard punya judul & pengantar, label langkah sesuai DESIGN-SYSTEM.
describe("kamus setup program", () => {
  it("setiap layar wizard punya judul & pengantar di dua bahasa", () => {
    for (const l of ["id", "en"] as const)
      for (const s of WIZARD_STEPS) {
        expect(PROGRAM_SETUP[l].title[s]).toBeTruthy();
        expect(PROGRAM_SETUP[l].intro[s]).toBeTruthy();
      }
  });

  it("label langkah dan pengumuman pembaca layar", () => {
    const id = PROGRAM_SETUP.id.wizard;
    expect(id.step(stepNumber("hari-st"), TOTAL_STEPS)).toBe("Langkah 3/6");
    expect(id.stepSr(3, TOTAL_STEPS, PROGRAM_SETUP.id.title["hari-lari"])).toBe("Langkah 3 dari 6: Hari lari");
    expect(PROGRAM_SETUP.en.wizard.stepSr(6, TOTAL_STEPS, PROGRAM_SETUP.en.title.ringkasan)).toBe("Step 6 of 6: Plan summary");
  });

  it("konfirmasi pindah program menyebut dua nama", () => {
    expect(PROGRAM_SETUP.id.list.switchAsk("Jakarta Half", "Bali 10K")).toBe("Aktifkan Jakarta Half? Bali 10K akan dinonaktifkan.");
    expect(PROGRAM_SETUP.id.notice.switched("Bali 10K", "Jakarta Half")).toBe("Bali 10K dinonaktifkan karena Jakarta Half diaktifkan di perangkat lain.");
  });
});
