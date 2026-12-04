import { describe, expect, it } from "vitest";
import { initialState, STEPS, TERMS_VERSION, gateDecision, needsServerProbe, restoredState, type OnboardingState } from "@/lib/onboarding";
import { classifyProbe } from "@/lib/sync/probe";

// Data fiktif.
const done = (termsVersion = TERMS_VERSION): OnboardingState => ({ ...initialState(), currentStep: "summary", completed: [...STEPS], termsVersion, completedAt: "2026-01-01T00:00:00.000Z" });
const parts = (o: Record<string, unknown>) => ({ enabled: true, parts: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { rev: 1, data: v }])) });

describe("classifyProbe", () => {
  it("gagal, bentuk aneh, atau versi aplikasi lebih baru → unreachable", () => {
    for (const x of [null, undefined, "x", {}, { enabled: true }, { enabled: true, blocked: "schema-newer" }]) expect(classifyProbe(x)).toBe("unreachable");
  });
  it("sinkron tidak aktif → off", () => expect(classifyProbe({ enabled: false })).toBe("off"));
  it("server kosong atau hanya bawaan → empty; ada data nyata → restorable", () => {
    expect(classifyProbe(parts({}))).toBe("empty");
    expect(classifyProbe(parts({ settings: { conditions: [] }, preferences: {}, profile: null }))).toBe("empty");
    expect(classifyProbe(parts({ onboarding: done() }))).toBe("restorable");
    expect(classifyProbe(parts({ log: [{ id: "a" }] }))).toBe("restorable");
  });
});

describe("gate perangkat baru (1.4.1)", () => {
  it("hanya browser baru dengan sinkron aktif yang bertanya ke server", () => {
    expect(needsServerProbe(null, false, true)).toBe(true);
    expect(needsServerProbe(null, false, false)).toBe(false);
    expect(needsServerProbe(null, true, true)).toBe(false); // pengguna lama: aturan 0.11
    expect(needsServerProbe(initialState(), false, true)).toBe(false);
  });

  it("selama bertanya: tahan (probe), bukan wizard", () => {
    expect(gateDecision(null, false, TERMS_VERSION, "pending")).toBe("probe");
  });

  it("server kosong, tidak terjangkau, atau tidak ditanya: wizard seperti sebelumnya", () => {
    for (const p of ["empty", "unreachable", "idle"] as const) expect(gateDecision(null, false, TERMS_VERSION, p)).toBe("onboarding");
    expect(gateDecision(null, false)).toBe("onboarding");
  });

  it("aturan pengguna lama (0.11) menang atas bertanya", () => {
    expect(gateDecision(null, true, TERMS_VERSION, "pending")).toBe("migrate");
  });

  it("setelah pulih: langsung ok bila disclaimer versi sekarang sudah disetujui, tanpa wizard", () => {
    expect(gateDecision(done(), false, TERMS_VERSION, "restored")).toBe("ok");
  });

  it("setelah pulih dengan disclaimer versi lama: hanya disclaimer", () => {
    expect(gateDecision(done(TERMS_VERSION - 1), false, TERMS_VERSION, "restored")).toBe("terms");
  });

  it("wizard setengah jadi tetap wizard, apa pun hasil bertanya", () => {
    for (const p of ["idle", "pending", "empty", "unreachable"] as const) expect(gateDecision(initialState(), false, TERMS_VERSION, p)).toBe("onboarding");
  });
});

describe("restoredState", () => {
  it("state selesai dari server dipakai apa adanya", () => {
    const s = done();
    expect(restoredState(s, "2026-02-01T00:00:00.000Z")).toBe(s);
  });
  it("server berisi data tanpa onboarding selesai → selesai (migrated), disclaimer tetap ditanyakan sekali", () => {
    const r = restoredState(null, "2026-02-01T00:00:00.000Z");
    expect(r.completedAt).toBe("2026-02-01T00:00:00.000Z");
    expect(r.migrated).toBe(true);
    expect(gateDecision(r, false)).toBe("terms");
  });
  it("persetujuan disclaimer dan tur yang sudah ada tidak hilang", () => {
    const half: OnboardingState = { ...initialState(), currentStep: "conditions", termsVersion: TERMS_VERSION, termsAcceptedAt: "2026-02-01T00:00:00.000Z", tourCompletedAt: "2026-02-01T00:00:00.000Z" };
    const r = restoredState(half, "2026-02-02T00:00:00.000Z");
    expect(gateDecision(r, false)).toBe("ok");
    expect(r.tourCompletedAt).toBeTruthy();
  });
});
