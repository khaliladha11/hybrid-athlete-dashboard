import { describe, expect, it } from "vitest";
import { parseProgramSettings, programIdOf, serializeProgramSettings, type ProgramSettings } from "@/lib/program/settings";
import { activate, addProgram, archive, deactivate, endProgram, ensureSingleActive, isMainActive, listPrograms, statusOf } from "@/lib/program/status";

const TODAY = "2026-02-11"; // Rabu
const NOW = "2026-02-11T03:00:00.000Z";
const LATER = "2026-02-12T03:00:00.000Z";

const own = (id: string, raceDate: string, extra: Partial<ProgramSettings> = {}) => ({
  id,
  race: "hm" as const,
  goal: "2:00:00",
  startDate: "2026-01-05",
  raceDate,
  runsPerWeek: 3 as const,
  overrides: [],
  ...extra,
});
const round = (s: ProgramSettings, today = TODAY) => parseProgramSettings(serializeProgramSettings(s), today);
const activeCount = (s: ProgramSettings, today = TODAY) => listPrograms(s, today).filter((p) => p.status === "aktif").length;

describe("status", () => {
  it("data lama tanpa status = aktif sampai Hari H, sesudahnya selesai", () => {
    const s = parseProgramSettings(JSON.stringify(own("a", "2026-03-29")), TODAY);
    expect(statusOf(s, TODAY)).toBe("aktif");
    expect(statusOf(s, "2026-03-29")).toBe("aktif");
    expect(statusOf(s, "2026-03-30")).toBe("selesai");
    expect(statusOf({ ...s, endedAt: TODAY }, TODAY)).toBe("selesai");
    expect(statusOf({ ...s, status: "diarsipkan" }, TODAY)).toBe("diarsipkan");
  });

  it("program lama tetap tertulis byte-identik", () => {
    const raw = JSON.stringify({ race: "hm", goal: "2:00:00", startDate: "2026-01-05", raceDate: "2026-03-29", runsPerWeek: 3, id: "a" });
    expect(serializeProgramSettings(parseProgramSettings(raw, TODAY))).toBe(raw);
  });
});

describe("satu program aktif", () => {
  const base = (): ProgramSettings => addProgram(null, own("a", "2026-03-29"), { makeActive: true, today: TODAY, now: NOW });

  it("program baru aktif menonaktifkan yang lama, jeda tercatat", () => {
    const s = addProgram(base(), own("b", "2026-05-31"), { makeActive: true, today: TODAY, now: LATER });
    expect(programIdOf(s)).toBe("b");
    expect(activeCount(s)).toBe(1);
    const a = s.others!.find((o) => o.id === "a")!;
    expect(a.status).toBe("nonaktif");
    expect(a.pauses).toEqual([{ from: TODAY }]);
    expect(s.activation).toEqual({ programId: "b", at: LATER });
  });

  it("program baru tanpa 'Jadikan aktif' masuk nonaktif, utama tetap", () => {
    const s = addProgram(base(), own("b", "2026-05-31"), { makeActive: false, today: TODAY, now: LATER });
    expect(programIdOf(s)).toBe("a");
    expect(s.others!.map((o) => [o.id, o.status])).toEqual([["b", "nonaktif"]]);
  });

  it("aktifkan program lain = tukar; override ikut masing-masing; invarian setelah serialisasi", () => {
    let s = addProgram(base(), own("b", "2026-05-31", { overrides: [{ sessionId: "b:1:selasa:quality", action: "skip", decidedAt: NOW }] }), { makeActive: false, today: TODAY, now: NOW });
    s = { ...s, overrides: [{ sessionId: "a:2:kamis:easy", action: "skip", decidedAt: NOW }] };
    const r = activate(s, "b", TODAY, LATER);
    expect(r.ok).toBe(true);
    const t = round((r as { settings: ProgramSettings }).settings);
    expect(programIdOf(t)).toBe("b");
    expect(t.overrides.map((o) => o.sessionId)).toEqual(["b:1:selasa:quality"]);
    expect(t.others!.find((o) => o.id === "a")!.overrides.map((o) => o.sessionId)).toEqual(["a:2:kamis:easy"]);
    expect(activeCount(t)).toBe(1);
  });

  it("nonaktifkan lalu aktifkan lagi sebelum Hari H: jeda ditutup, sesi tidak dibawa", () => {
    const off = deactivate(base(), TODAY, NOW);
    expect(off.ok && isMainActive(off.settings, TODAY)).toBe(false);
    const on = activate((off as { settings: ProgramSettings }).settings, "a", "2026-02-25", LATER);
    expect(on.ok).toBe(true);
    const s = (on as { settings: ProgramSettings }).settings;
    expect(s.pauses).toEqual([{ from: TODAY, to: "2026-02-25" }]);
    expect(s.startDate).toBe("2026-01-05");
    expect(s.overrides).toEqual([]);
  });

  it("setelah Hari H tidak bisa diaktifkan", () => {
    const off = (deactivate(base(), TODAY, NOW) as { settings: ProgramSettings }).settings;
    expect(activate(off, "a", "2026-03-30", LATER)).toEqual({ ok: false, reason: "selesai" });
  });

  it("arsip & akhiri", () => {
    const s = addProgram(base(), own("b", "2026-05-31"), { makeActive: false, today: TODAY, now: NOW });
    expect(archive(s, "a", TODAY, LATER)).toEqual({ ok: false, reason: "already-active" });
    const ar = archive(s, "b", TODAY, LATER);
    expect(ar.ok && ar.settings.others![0].status).toBe("diarsipkan");
    expect(activate((ar as { settings: ProgramSettings }).settings, "b", TODAY, LATER)).toEqual({ ok: false, reason: "diarsipkan" });
    const end = endProgram(s, "a", TODAY, LATER);
    expect(end.ok && statusOf(end.settings, TODAY)).toBe("selesai");
    expect(end.ok && end.settings.activation).toEqual({ programId: null, at: LATER });
  });

  it("arsip lama 0.13.3 tampil diarsipkan dan tidak bisa diaktifkan", () => {
    const s: ProgramSettings = { ...base(), archived: [{ id: "old", race: "10k", goal: "55:00", startDate: "2025-10-06", raceDate: "2025-12-14", runsPerWeek: 3, overrides: [], endedAt: "2025-11-01" }] };
    expect(listPrograms(s, TODAY).map((p) => [p.id, p.where, p.status])).toEqual([
      ["a", "main", "aktif"],
      ["old", "legacy", "diarsipkan"],
    ]);
    expect(activate(s, "old", TODAY, LATER)).toEqual({ ok: false, reason: "diarsipkan" });
  });

  it("susun ulang: sumber diarsipkan, program baru aktif", () => {
    const s = addProgram(base(), own("a2", "2026-03-29", { startDate: "2026-02-09", activeFrom: TODAY }), { makeActive: true, today: TODAY, now: LATER, replaces: "a" });
    expect(programIdOf(s)).toBe("a2");
    expect(s.others!.map((o) => [o.id, o.status])).toEqual([["a", "diarsipkan"]]);
    expect(s.others![0].pauses).toEqual([{ from: TODAY, to: TODAY }]);
  });

  it("status 'aktif' di others (data rusak) dibaca nonaktif", () => {
    const raw = JSON.stringify({ ...own("a", "2026-03-29"), others: [{ ...own("b", "2026-05-31"), status: "aktif" }] });
    const s = parseProgramSettings(raw, TODAY);
    expect(s.others![0].status).toBe("nonaktif");
    expect(activeCount(s)).toBe(1);
  });

  it("ensureSingleActive: aktivasi menunjuk program di others → ditukar", () => {
    const s = addProgram(base(), own("b", "2026-05-31"), { makeActive: false, today: TODAY, now: NOW });
    const fixed = ensureSingleActive({ ...s, activation: { programId: "b", at: LATER } }, TODAY, LATER);
    expect(programIdOf(fixed)).toBe("b");
    expect(activeCount(fixed)).toBe(1);
    expect(ensureSingleActive(s, TODAY, LATER)).toBe(s);
  });
});
