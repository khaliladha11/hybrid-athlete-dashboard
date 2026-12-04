import { describe, expect, it } from "vitest";
import { serverHasRealData } from "@/lib/sync/parts";

describe("serverHasRealData (1.4.1)", () => {
  const p = (o: Partial<Record<string, unknown>>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { data: v }])) as never;
  it("kosong, atau hanya Setting bawaan → tidak", () => {
    expect(serverHasRealData(p({}))).toBe(false);
    expect(serverHasRealData(p({ settings: { conditions: [] }, preferences: { theme: "dark" }, profile: {} }))).toBe(false);
    expect(serverHasRealData(p({ profile: { name: "  " } }))).toBe(false);
  });
  it("onboarding selesai, log, program, atau profil bernama → ya", () => {
    expect(serverHasRealData(p({ onboarding: { version: 1, currentStep: "summary", completed: [], skipped: [], completedAt: "2026-01-01T00:00:00.000Z" } }))).toBe(true);
    expect(serverHasRealData(p({ onboarding: { version: 1, currentStep: "profile", completed: [], skipped: [] } }))).toBe(false);
    expect(serverHasRealData(p({ log: [{ id: "x" }] }))).toBe(true);
    expect(serverHasRealData(p({ program: "{}" }))).toBe(true);
    expect(serverHasRealData(p({ profile: { name: "Alex" } }))).toBe(true);
  });
});
