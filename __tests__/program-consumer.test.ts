import { describe, expect, it } from "vitest";
import { buildProgram, parseGoal } from "@/lib/program";
import { profile } from "@/lib/profile";
import { buildPlan, historyCutoff, type PlanSource, prefillLive, programOfSession, visibleSessions } from "@/lib/program/consumer";
import { planSessions } from "@/lib/program/sessions";
import { activeProgramId, activate, addProgram, deactivate, archive, statusOf } from "@/lib/program/status";
import { programIdOf, type ProgramSettings } from "@/lib/program/settings";
import { programShape } from "@/lib/program/timeline";

// Data fiktif (1.4.0): program tidak aktif = seperti tanpa program.
const TODAY = "2026-02-11"; // Rabu minggu 2
const NOW = "2026-02-11T03:00:00.000Z";
const own = (id: string, extra: Partial<ProgramSettings> = {}) => ({
  id,
  race: "hm" as const,
  goal: "2:10:00",
  startDate: "2026-02-02",
  raceDate: "2026-06-28",
  runsPerWeek: 3 as const,
  overrides: [],
  ...extra,
});
const ok = <T extends { ok: boolean }>(r: T) => {
  if (!r.ok) throw new Error("refused");
  return (r as unknown as { settings: ProgramSettings }).settings;
};
const plan = (s: Omit<PlanSource, "id"> & { id?: string }) => buildPlan({ ...s, id: programIdOf(s) }, 10, profile, "id")!;

describe("buildPlan", () => {
  it("tanpa hari pilihan identik dengan alur lama", () => {
    const s = own("a");
    const shape = programShape("hm", s.startDate, s.raceDate)!;
    const old = buildProgram(
      { race: "hm", goalSec: parseGoal(s.goal)!, startDate: s.startDate, runsPerWeek: 3, currentLongRunKm: 10, weeks: shape.mainWeeks, preBaseWeeks: shape.preBaseWeeks, rawLongestKm: 10, raceDate: s.raceDate },
      profile,
      "id",
    );
    expect(plan(s).sessions).toEqual(planSessions(old, "a", [], undefined, "id"));
    // Hari bawaan tersimpan (migrasi 2) juga identik.
    expect(plan({ ...s, days: { run: ["Selasa", "Kamis", "Minggu"], long: "Minggu", strength: [] } }).sessions).toEqual(planSessions(old, "a", [], undefined, "id"));
  });

  it("hari pilihan dipakai untuk lari dan ST", () => {
    const p = plan(own("a", { days: { run: ["Senin", "Rabu", "Sabtu"], long: "Sabtu", strength: ["Selasa", "Kamis"] } }));
    const w2 = p.sessions.filter((x) => x.week === 2);
    const byKind = Object.fromEntries(w2.map((x) => [x.kind, x.day]));
    expect(byKind).toMatchObject({ quality: "Senin", easy: "Rabu", long: "Sabtu", "st-lower": "Selasa", "st-upper": "Kamis" });
    expect(w2.find((x) => x.kind === "long")!.id).toBe("a:2:sabtu:long");
  });
});

describe("program tidak aktif = tanpa program", () => {
  const base = () => addProgram(null, own("a"), { makeActive: true, today: "2026-02-02", now: NOW });

  it("aktif: semua sesi tampil", () => {
    const s = base();
    expect(historyCutoff(s, TODAY)).toBeNull();
    expect(visibleSessions(plan(s).sessions, s, TODAY)).toHaveLength(plan(s).sessions.length);
    expect(activeProgramId(s, true, TODAY)).toBe("a");
  });

  it("dinonaktifkan: hanya riwayat sebelum jeda, tanpa sesi hari ini & mendatang", () => {
    const off = ok(deactivate(base(), TODAY, NOW));
    expect(statusOf(off, TODAY)).toBe("nonaktif");
    expect(activeProgramId(off, true, TODAY)).toBeNull();
    const vis = visibleSessions(plan(off).sessions, off, TODAY);
    expect(vis.length).toBeGreaterThan(0);
    expect(vis.every((x) => x.plannedDate < TODAY)).toBe(true);
  });

  it("diaktifkan lagi: minggu jeda tidak dihitung, sesi sesudahnya tampil", () => {
    const off = ok(deactivate(base(), TODAY, NOW));
    const on = ok(activate(off, "a", "2026-02-25", NOW));
    const vis = visibleSessions(plan(on).sessions, on, "2026-02-25");
    expect(vis.some((x) => x.plannedDate >= TODAY && x.plannedDate < "2026-02-25")).toBe(false);
    expect(vis.some((x) => x.plannedDate >= "2026-02-25")).toBe(true);
  });

  it("tidak pernah aktif: tanpa riwayat; diarsipkan: riwayat sampai arsip; selesai: riwayat penuh", () => {
    const s = addProgram(base(), own("b", { raceDate: "2026-09-27" }), { makeActive: false, today: TODAY, now: NOW });
    const b = s.others![0];
    expect(visibleSessions(plan(b).sessions, b, TODAY)).toEqual([]);
    // Hari H program yang tidak pernah aktif sudah lewat: tetap tanpa riwayat.
    expect(visibleSessions(plan(b).sessions, b, "2026-10-05")).toEqual([]);
    const ar = ok(archive(ok(deactivate(base(), TODAY, NOW)), "a", TODAY, NOW));
    expect(historyCutoff(ar, TODAY)).toBe(TODAY);
    const done = base();
    expect(historyCutoff(done, "2026-06-29")).toBeNull();
  });

  it("generator: isian dari program yang tidak aktif diabaikan", () => {
    expect(programOfSession("hm-2026-02-02-2026-06-28:3:selasa:quality")).toBe("hm-2026-02-02-2026-06-28");
    expect(prefillLive("a:3:selasa:quality", "a")).toBe(true);
    expect(prefillLive("a:3:selasa:quality", null)).toBe(false);
    expect(prefillLive("a:3:selasa:quality", "b")).toBe(false);
    expect(prefillLive(undefined, null)).toBe(true);
  });
});
