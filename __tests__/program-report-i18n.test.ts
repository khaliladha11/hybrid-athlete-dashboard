import { describe, expect, it } from "vitest";
import { PROGRAM_REPORT } from "@/lib/i18n/messages/program-report";

// Kamus laporan program 1.4.0: kalimat Catatan Gita berangka, tanpa vonis, dua bahasa.
describe("kamus laporan program", () => {
  it("kalimat posisi & kelengkapan", () => {
    expect(PROGRAM_REPORT.id.notes.week(6, 14, 78)).toBe("Minggu ke-6 dari 14, kelengkapan 78%.");
    expect(PROGRAM_REPORT.en.notes.week(6, 14, 78)).toBe("Week 6 of 14, 78% complete.");
    expect(PROGRAM_REPORT.en.notes.paused(1)).toBe("1 paused week is not counted.");
  });

  it("konsistensi dan perkiraan", () => {
    const n = PROGRAM_REPORT.id.notes;
    expect(`${n.best(n.kinds.long, 6, 6)}; ${n.worst(n.kinds.easy, 3, 6)}.`).toBe("Paling konsisten: long run (6/6); paling sering tertinggal: easy (3/6).");
    expect(n.predDown("HM", "3:20")).toBe("Perkiraan HM turun 3:20 sejak awal program.");
  });

  it("tanpa tanda seru dan tanpa em/en dash", () => {
    const flat = (v: unknown): string[] =>
      typeof v === "string" ? [v] : typeof v === "function" ? [String((v as (...a: unknown[]) => unknown)("a", 1, 2))] : v && typeof v === "object" ? Object.values(v).flatMap(flat) : [];
    for (const l of ["id", "en"] as const) for (const s of flat(PROGRAM_REPORT[l])) expect(s).not.toMatch(/[!—–]/);
  });
});
