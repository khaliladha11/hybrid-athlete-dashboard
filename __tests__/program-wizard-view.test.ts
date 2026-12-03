import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/intervals/types";
import { profile } from "@/lib/profile";
import { emptyDraft, type WizardDraft } from "@/lib/program/wizard";
import { dataCondition, phaseRuns, previewPlan, startOf, syncCondition, weekRows, wizardAssessment, wizardBand } from "@/lib/program/wizard-view";

// Data fiktif (1.4.0).
const TODAY = "2026-02-11"; // Rabu
const NOW = "2026-02-11T03:00:00.000Z";
const run = (id: string, date: string, km: number, min: number): Activity => ({ id, name: "Easy", type: "Run", category: "run", date, startLocal: `${date}T06:00:00`, distanceKm: km, movingTimeSec: min * 60 });
const ACTS = [run("1", "2026-01-20", 8, 50), run("2", "2026-01-27", 12, 78), run("3", "2026-02-03", 6, 36), run("4", "2026-02-08", 10, 62)];
const draft = (patch: Partial<WizardDraft> = {}): WizardDraft => ({ ...emptyDraft(NOW), name: "Uji", raceDate: "2026-06-28", goal: "2:10:00", ...patch });

describe("kondisi dari data (langkah 2)", () => {
  it("rata-rata 4 minggu, long run terjauh 30 hari, perkiraan di jarak acara", () => {
    const c = dataCondition(draft(), ACTS, [], TODAY);
    expect(c.weeklyKm4w).toBe(9);
    expect(c.longest30dKm).toBe(12);
    expect(c.predictionSec).toBeGreaterThan(0);
    expect(c.completedBefore).toBe(false);
    // Jarak custom 15 km: perkiraan untuk 15 km, lebih cepat dari HM.
    const custom = dataCondition(draft({ distance: "custom", customKm: 15 }), ACTS, [], TODAY);
    expect(custom.predictionSec!).toBeLessThan(c.predictionSec!);
  });

  it("tanpa data: kosong, wizard memakai bawaan", () => {
    expect(dataCondition(draft(), [], [], TODAY)).toEqual({ completedBefore: false, prediction: null });
  });

  it("nilai yang diubah pengguna tidak ditimpa data; sama = objek yang sama", () => {
    const data = dataCondition(draft(), ACTS, [], TODAY);
    const d = syncCondition(draft({ weeklyKm4w: 30, edited: ["weeklyKm4w"] }), data);
    expect(d.weeklyKm4w).toBe(30);
    expect(d.longest30dKm).toBe(12);
    expect(syncCondition(d, data)).toBe(d);
  });
});

describe("pratinjau & penilaian memakai kondisi langkah 2", () => {
  it("mulai besok: Senin minggu ini + hari pertama", () => {
    expect(startOf({ start: "tomorrow" }, TODAY)).toEqual({ monday: "2026-02-09", first: "2026-02-12" });
  });

  it("band Hari H dan program yang akan dibuat", () => {
    const d = syncCondition(draft(), dataCondition(draft(), ACTS, [], TODAY));
    expect(wizardBand(d, TODAY, "id")?.band).toBeDefined();
    const p = previewPlan(d, { today: TODAY, now: NOW }, profile, "id")!;
    expect(p.own.id).toBe("hm-2026-02-09-2026-06-28");
    expect(p.sessions.every((s) => s.plannedDate >= TODAY)).toBe(true);
    const rows = weekRows(p.program);
    expect(rows).toHaveLength(p.program.weeks.length);
    expect(phaseRuns(p.program).reduce((t, x) => t + x.weeks, 0)).toBe(rows.length);
    expect(wizardAssessment(d, p, undefined)?.abilities.map((a) => a.key)).toContain("volume");
  });

  it("tanpa Hari H tidak ada pratinjau", () => {
    expect(previewPlan(draft({ raceDate: undefined }), { today: TODAY, now: NOW }, profile, "id")).toBeNull();
  });
});
