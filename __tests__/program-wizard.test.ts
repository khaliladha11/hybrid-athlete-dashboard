import { describe, expect, it } from "vitest";
import { RACES, buildProgram, parseGoal } from "@/lib/program";
import { assess } from "@/lib/program/assessment";
import { placeSessions } from "@/lib/program/day-prefs";
import { addProgram, statusOf } from "@/lib/program/status";
import { parseProgramSettings, serializeProgramSettings } from "@/lib/program/settings";
import { programShape } from "@/lib/program/timeline";
import {
  WIZARD_STEPS,
  back,
  canFinish,
  draftFromProgram,
  emptyDraft,
  next,
  parseDraft,
  serializeDraft,
  stepNumber,
  templateFor,
  templateGoalSec,
  toProgram,
  validateStep,
  type WizardDraft,
} from "@/lib/program/wizard";
import { timeForVdot, vdot } from "@/lib/run-zones";

const TODAY = "2026-02-11";
const NOW = "2026-02-11T03:00:00.000Z";
const ctx = { today: TODAY, band: "green" as const };
const filled = (patch: Partial<WizardDraft> = {}): WizardDraft => ({ ...emptyDraft(NOW), name: "Jakim", raceDate: "2026-06-28", goal: "2:10:00", ...patch });

describe("langkah & nomor", () => {
  it("6 langkah tampil, langkah 3 punya empat layar", () => {
    expect(WIZARD_STEPS.map(stepNumber)).toEqual([1, 2, 3, 3, 3, 3, 4, 5, 6]);
  });
  it("lanjut hanya bila sah, kembali selalu bisa", () => {
    const d = emptyDraft(NOW);
    expect(next(d, ctx).step).toBe("acara");
    expect(validateStep(d, "acara", ctx).map((i) => i.field)).toEqual(["name", "raceDate"]);
    const ok = next(filled(), ctx);
    expect(ok.step).toBe("kondisi");
    expect(back(ok).step).toBe("acara");
    expect(back(emptyDraft(NOW)).step).toBe("acara");
  });
});

describe("validasi per langkah", () => {
  it("acara: Hari H di masa depan, target sah, jarak custom 2–43", () => {
    expect(validateStep(filled({ raceDate: TODAY }), "acara", ctx)).toEqual([{ field: "raceDate", code: "past" }]);
    expect(validateStep(filled({ goal: "abc" }), "acara", ctx)).toEqual([{ field: "goal", code: "invalid" }]);
    expect(validateStep(filled({ distance: "custom", customKm: 1 }), "acara", ctx)).toEqual([{ field: "customKm", code: "range" }]);
    expect(validateStep(filled({ distance: "custom", customKm: 43 }), "acara", ctx)).toEqual([]);
  });
  it("hari: minimal 3 lari, long run dari hari lari, strength 0 atau 2+", () => {
    expect(validateStep(filled({ run: ["Selasa", "Minggu"] }), "hari-lari", ctx)).toEqual([{ field: "days", issue: { code: "min-run", min: 3 } }]);
    expect(validateStep(filled({ long: "Sabtu" }), "hari-long", ctx)).toEqual([{ field: "days", issue: { code: "long-not-run" } }]);
    expect(validateStep(filled({ strength: ["Senin"] }), "hari-st", ctx)).toEqual([{ field: "days", issue: { code: "strength-one" } }]);
  });
  it("mulai: tidak di masa lalu, sebelum Hari H", () => {
    expect(validateStep(filled({ start: { date: "2026-02-01" } }), "mulai", ctx)).toEqual([{ field: "start", code: "past" }]);
    expect(validateStep(filled({ start: { date: "2026-07-01" } }), "mulai", ctx)).toEqual([{ field: "raceDate", code: "before-start" }]);
  });
  it("target: band merah butuh centang, tidak bisa disusun memblokir, kuning tidak", () => {
    expect(validateStep(filled(), "target", { today: TODAY, band: "red" })).toEqual([{ field: "band", code: "risk-ack" }]);
    expect(validateStep(filled({ riskAck: true }), "target", { today: TODAY, band: "red" })).toEqual([]);
    expect(validateStep(filled(), "target", { today: TODAY, band: "blocked" })).toEqual([{ field: "band", code: "blocked" }]);
    expect(validateStep(filled(), "target", { today: TODAY, band: "yellow" })).toEqual([]);
    expect(canFinish(filled(), ctx)).toBe(true);
  });
});

describe("draf", () => {
  it("disimpan & dilanjutkan di langkah yang sama", () => {
    const d = { ...filled({ run: ["Senin", "Rabu", "Jumat", "Minggu"], strength: ["Selasa", "Kamis"], start: { date: "2026-02-16" } }), step: "hari-st" as const };
    expect(parseDraft(serializeDraft(d))).toEqual(d);
  });
  it("rusak atau versi lain → mulai baru", () => {
    expect(parseDraft("{")).toBeNull();
    expect(parseDraft(JSON.stringify({ ...filled(), version: 99 }))).toBeNull();
    expect(parseDraft(null)).toBeNull();
  });
});

describe("jarak custom (Q1)", () => {
  it("templat terdekat ke atas", () => {
    expect([2, 5, 5.1, 10, 15, 21.0975, 21.2, 30, 43].map(templateFor)).toEqual(["5k", "5k", "10k", "10k", "hm", "hm", "fm", "fm", "fm"]);
  });
  it("target setara di jarak templat dengan VDOT yang sama", () => {
    const d = filled({ distance: "custom", customKm: 15, goal: "1:30:00" });
    const eq = templateGoalSec(d)!;
    expect(eq).toBe(Math.round(timeForVdot(RACES.hm.km * 1000, vdot(15000, 5400))));
    const p = toProgram(d, { today: TODAY, now: NOW })!;
    expect(p.race).toBe("hm");
    expect(p.event).toMatchObject({ customKm: 15 });
    // Kembali ke jarak acara saat diduplikat.
    expect(Math.abs(parseGoal(draftFromProgram(p, "duplicate", p.id!, NOW).goal)! - 5400)).toBeLessThanOrEqual(1);
  });
});

describe("draf → program", () => {
  it("mulai di tengah minggu: Senin + activeFrom; hari & id", () => {
    const p = toProgram(filled({ start: "tomorrow", run: ["Senin", "Rabu", "Jumat", "Minggu"] }), { today: TODAY, now: NOW, takenIds: ["hm-2026-02-09-2026-06-28"] })!;
    expect(p).toMatchObject({ startDate: "2026-02-09", activeFrom: "2026-02-12", runsPerWeek: 4, id: "hm-2026-02-09-2026-06-28-2", event: { name: "Jakim" } });
    expect(p.days).toEqual({ run: ["Senin", "Rabu", "Jumat", "Minggu"], long: "Minggu", strength: [] });
  });
  it("tersimpan, terbaca, dan aktif lewat addProgram", () => {
    const p = toProgram(filled({ weeklyKm4w: 18, longest30dKm: 8, edited: ["weeklyKm4w"] }), { today: TODAY, now: NOW })!;
    const s = parseProgramSettings(serializeProgramSettings(addProgram(null, p, { makeActive: true, today: TODAY, now: NOW })), TODAY);
    expect(statusOf(s, TODAY)).toBe("aktif");
    expect(s.baseline).toEqual({ weeklyKm4w: 18, longest30dKm: 8, edited: ["weeklyKm4w"] });
  });
  it("susun ulang: Hari H sama; duplikat: Hari H baru wajib", () => {
    const p = toProgram(filled(), { today: TODAY, now: NOW })!;
    expect(draftFromProgram(p, "rebuild", p.id!, NOW)).toMatchObject({ mode: "rebuild", raceDate: "2026-06-28", sourceId: p.id, name: "Jakim" });
    const dup = draftFromProgram(p, "duplicate", p.id!, NOW);
    expect(dup.raceDate).toBeUndefined();
    expect(validateStep(dup, "acara", ctx).map((i) => i.field)).toEqual(["raceDate"]);
  });
});

describe("penilaian (aturan lama, tanpa ambang baru)", () => {
  const prog = (longest?: number) => {
    const shape = programShape("hm", "2026-02-09", "2026-06-28")!;
    return buildProgram({ race: "hm", goalSec: 7800, startDate: "2026-02-09", runsPerWeek: 3, currentLongRunKm: longest, weeks: shape.mainWeeks, preBaseWeeks: shape.preBaseWeeks, rawLongestKm: longest, raceDate: "2026-06-28" });
  };
  it("daya tahan & volume dari kesiapan, kualitas dari selisih VDOT", () => {
    const a = assess({ race: "hm", goalSec: 6600, weeklyKm4w: 12, longest30dKm: 6, currentVdot: 36, completedBefore: false, program: prog(6) });
    // Long run 6 km < long run awal HM 10 km; rata-rata 12 km < 25 km; peringatan diurutkan menurut selisih relatif.
    expect(a.abilities.map((x) => x.key)).toEqual(["endurance", "volume", "quality"]);
    const q = a.abilities.find((x) => x.key === "quality")!;
    expect(q.key === "quality" && q.currentVdot).toBe(36);
  });
  it("kondisi sudah cukup → tanpa baris", () => {
    const a = assess({ race: "hm", goalSec: 9000, weeklyKm4w: 40, longest30dKm: 16, currentVdot: 45, completedBefore: true, program: prog(16) });
    expect(a.abilities).toEqual([]);
  });
  it("5K tanpa syarat volume; tanpa data VDOT tanpa baris kualitas", () => {
    const a = assess({ race: "5k", goalSec: 1500, completedBefore: false, program: null });
    expect(a.abilities.map((x) => x.key)).toEqual(["endurance"]);
  });
  it("sesi ditekankan dari porsi km rencana", () => {
    const a = assess({ race: "hm", goalSec: 7800, weeklyKm4w: 30, longest30dKm: 12, completedBefore: false, program: prog(12) });
    expect(a.emphasis[0].kind).toBe("long");
    expect(a.emphasis.reduce((t, e) => t + e.share, 0)).toBeLessThanOrEqual(100);
  });
});

describe("hari pilihan tetap memakai aturan program", () => {
  it("placeSessions dari draf", () => {
    expect(placeSessions({ run: filled().run, long: filled().long!, strength: [] })).toMatchObject({ quality: "Selasa", easy: "Kamis", long: "Minggu" });
  });
});
