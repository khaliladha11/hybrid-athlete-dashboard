import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/intervals/types";
import type { SessionResult, SessionStatus } from "@/lib/program/compliance";
import { parseRecap } from "@/lib/program/recap";
import { canFreeze, computeRecap, programReport, reportEnd, type ReportInput, type ReportProgram } from "@/lib/program/report";
import type { PlannedSession } from "@/lib/program/sessions";
import { parseProgramSettings, serializeProgramSettings } from "@/lib/program/settings";
import type { StSession } from "@/lib/st-session";
import { addDays } from "@/lib/date";

// Data fiktif (1.4.0). Program 3 minggu mulai Senin 2026-01-05, Hari H Minggu 2026-01-25.
const START = "2026-01-05";
const mon = (w: number) => addDays(START, 7 * (w - 1));
const ses = (week: number, day: number, kind: PlannedSession["kind"], km?: number): PlannedSession => {
  const date = addDays(mon(week), day);
  return { id: `p:${week}:${day}:${kind}`, week, day: String(day), plannedDate: date, date, kind, title: kind, intensity: "easy", ...(km ? { km } : {}) };
};
// Tiap minggu: ST Senin, quality Selasa, easy Kamis, long Minggu.
const SESSIONS = [1, 2, 3].flatMap((w) => [ses(w, 0, "st-lower"), ses(w, 1, "quality", 6), ses(w, 3, "easy", 5), ses(w, 6, w === 3 ? "race" : "long", 8 + w)]);
const results = (m: Record<string, SessionStatus>) => new Map<string, SessionResult>(Object.entries(m).map(([k, status]) => [k, { status, activityIds: [] }]));
const run = (id: string, date: string, km: number, calories?: number): Activity => ({ id, name: "Run", type: "Run", category: "run", date, distanceKm: km, movingTimeSec: km * 360, ...(calories ? { calories } : {}) });
const PROGRAM: ReportProgram = { id: "p", race: "hm", goal: "2:10:00", startDate: START, raceDate: "2026-01-25", status: "aktif" };
const input = (patch: Partial<ReportInput> = {}): ReportInput => ({
  program: PROGRAM,
  sessions: SESSIONS,
  results: new Map(),
  activities: [],
  stSessions: [],
  dataFrom: "2025-12-01",
  today: "2026-01-14",
  prediction: null,
  locale: "id",
  ...patch,
});

describe("rumus kelengkapan", () => {
  it("hari pertama: belum ada sesi yang dihitung → ·, bukan 0%", () => {
    const r = programReport(input({ today: START }));
    expect(r.recap.pct).toBeNull();
    expect(r.currentWeek).toBe(1);
    expect(r.notes[0]).toBe("Minggu ke-1 dari 3. Belum ada sesi yang dihitung.");
  });

  it("sebagian dihitung setengah, dilewati ikut penyebut, belum di minggu lalu dihitung", () => {
    const res = results({ "p:1:0:st-lower": "terpenuhi", "p:1:1:quality": "sebagian", "p:1:3:easy": "dilewati" });
    const r = computeRecap(input({ results: res, today: "2026-01-12" }));
    // Minggu 1 lewat: 4 sesi; minggu 2 (berjalan): Senin belum → tidak dihitung.
    expect(r.counts).toEqual({ terpenuhi: 1, sebagian: 1, belum: 1, dilewati: 1, jeda: 0 });
    expect(r.pct).toBe(38); // (1 + 0,5) / 4
  });

  it("minggu berjalan: hanya sesi yang sudah berstatus", () => {
    const res = results({ "p:1:0:st-lower": "terpenuhi", "p:1:1:quality": "terpenuhi", "p:1:3:easy": "terpenuhi", "p:1:6:long": "terpenuhi", "p:2:1:quality": "terpenuhi" });
    const r = computeRecap(input({ results: res, today: "2026-01-14" }));
    // Minggu 2 Senin ST belum (sudah lewat tanggalnya, tapi minggunya belum selesai) tidak dihitung.
    expect(r.pct).toBe(100);
    expect(r.weeks.map((w) => w.state)).toEqual(["lewat", "berjalan", "mendatang"]);
  });

  it("minggu jeda keluar dari penyebut dan tampil JEDA; jeda sebagian menyisakan x/y", () => {
    const res = results({ "p:1:0:st-lower": "terpenuhi", "p:1:1:quality": "terpenuhi", "p:1:3:easy": "terpenuhi", "p:1:6:long": "terpenuhi" });
    const full = computeRecap(input({ results: res, today: "2026-01-21", program: { ...PROGRAM, pauses: [{ from: mon(2), to: mon(3) }] } }));
    expect(full.weeks[1].state).toBe("jeda");
    expect(full.weeks[1].total).toBe(0);
    expect(full.counts.jeda).toBe(4);
    expect(full.pct).toBe(100);

    const half = computeRecap(input({ results: res, today: "2026-01-21", program: { ...PROGRAM, pauses: [{ from: addDays(mon(2), 2), to: mon(3) }] } }));
    expect(half.weeks[1]).toMatchObject({ state: "lewat", total: 2, done: 0 });
    expect(half.counts.jeda).toBe(2);
    expect(half.pct).toBe(67); // 4 / 6
  });

  it("jeda yang masih terbuka: sesi sesudahnya tidak dihitung", () => {
    const r = computeRecap(input({ today: "2026-01-21", program: { ...PROGRAM, status: "nonaktif", pauses: [{ from: mon(2) }] } }));
    expect(r.weeks.map((w) => w.state)).toEqual(["lewat", "jeda", "jeda"]);
    expect(r.counts.belum).toBe(4);
    // Status tersimpan nonaktif: laporan berhenti di awal jeda, seperti riwayat di konsumen.
    const off = computeRecap(input({ today: "2026-01-21", program: { ...PROGRAM, status: "nonaktif", stored: "nonaktif", pauses: [{ from: mon(2) }] } }));
    expect(off.weeks.map((w) => w.week)).toEqual([1]);
  });

  it("tidak pernah aktif: tanpa sesi yang dihitung walau Hari H lewat, tidak dibekukan", () => {
    const never: ReportProgram = { ...PROGRAM, status: "selesai", stored: "nonaktif" };
    const r = programReport(input({ today: "2026-03-01", program: never }));
    expect(r.recap.pct).toBeNull();
    expect(r.recap.weeks).toEqual([]);
    expect(r.notes).toEqual(["Program ini belum pernah aktif, jadi belum ada sesi yang dihitung."]);
    expect(canFreeze(never, "2025-12-01", "2026-03-01")).toBe(false);
  });

  it("di luar jangkauan data: TANPA DATA, tidak dihitung, ada keterangan", () => {
    const r = programReport(input({ dataFrom: mon(2), today: "2026-01-19" }));
    expect(r.recap.weeks[0].state).toBe("tanpa-data");
    expect(r.recap.counts.belum).toBe(4); // hanya minggu 2
    expect(r.missingDataBefore).toBe(mon(2));
  });

  it("program selesai dihitung sampai hari terakhir; arsip 0.13.3 berhenti di endedAt", () => {
    const done = computeRecap(input({ today: "2026-02-10", program: { ...PROGRAM, status: "selesai" } }));
    expect(done.until).toBe("2026-01-25");
    expect(done.counts.belum).toBe(12);
    const legacy: ReportProgram = { ...PROGRAM, status: "legacy", endedAt: mon(2) };
    expect(reportEnd(legacy)).toBe(mon(2));
    const r = computeRecap(input({ today: "2026-02-10", program: legacy }));
    expect(r.weeks).toHaveLength(1);
    expect(r.until).toBe(addDays(mon(2), -1));
  });

  it("program kosong: tanpa sesi, tanpa angka, satu kalimat", () => {
    const r = programReport(input({ sessions: [], today: "2026-01-14" }));
    expect(r.recap.pct).toBeNull();
    expect(r.recap.weeks).toEqual([]);
    expect(r.notes).toHaveLength(1);
  });
});

describe("total & seri mingguan", () => {
  it("kalori disembunyikan bila tidak ada, keterangan bila sebagian", () => {
    const none = computeRecap(input({ activities: [run("a", "2026-01-06", 6)] }));
    expect(none.totals.calories).toBeUndefined();
    const some = computeRecap(input({ activities: [run("a", "2026-01-06", 6, 400), run("b", "2026-01-08", 5)] }));
    expect(some.totals.calories).toEqual({ kcal: 400, withData: 1, of: 2 });
  });

  it("lari, durasi, ST tanpa hitung dobel; di luar rentang & saat jeda tidak dihitung", () => {
    const st: StSession = { id: "s1", date: "2026-01-05", startedAt: "2026-01-05T06:00:00.000Z", durationMin: 40, rpe: 6 } as StSession;
    const strength: Activity = { id: "st", name: "Strength", type: "WeightTraining", category: "strength", date: "2026-01-07", movingTimeSec: 1800 };
    const r = computeRecap(
      input({
        activities: [run("a", "2026-01-06", 6), run("b", "2026-01-11", 12.25), run("x", "2026-01-01", 30), run("p", "2026-01-13", 8), strength],
        stSessions: [st],
        program: { ...PROGRAM, pauses: [{ from: "2026-01-13", to: "2026-01-14" }] },
      }),
    );
    expect(r.totals).toMatchObject({ runs: 2, runKm: 18.3, stCount: 2, stMin: 70, longestRunKm: 12.3 });
  });

  it("x/y per minggu dan long run rencana", () => {
    const res = results({ "p:1:0:st-lower": "terpenuhi", "p:1:1:quality": "sebagian", "p:1:6:long": "terpenuhi" });
    const r = computeRecap(input({ results: res }));
    expect(r.weeks[0]).toMatchObject({ week: 1, monday: START, done: 2, partial: 1, total: 4, longKm: 9 });
    expect(r.weeks[2].longKm).toBe(11);
  });
});

describe("perkiraan & Catatan Gita", () => {
  const all = results(Object.fromEntries(SESSIONS.filter((s) => s.week === 1).map((s) => [s.id, s.kind === "easy" ? "belum" : "terpenuhi"])) as Record<string, SessionStatus>);
  const withBase = { ...PROGRAM, baseline: { predictionSec: 8000 } };

  it("perubahan sejak awal: turun, naik, relatif sama, tanpa baseline", () => {
    const at = (sec: number, program: ReportProgram = withBase) => programReport(input({ program, prediction: { seconds: sec, confidence: "rendah" } })).prediction;
    expect(at(7800)).toMatchObject({ startSec: 8000, deltaSec: -200, trend: "down" });
    expect(at(8300).trend).toBe("up");
    expect(at(8050).trend).toBe("same");
    expect(at(7800, PROGRAM)).toEqual({ goalSec: 7800, now: { seconds: 7800, confidence: "rendah" } });
  });

  it("kalimat ID dari data yang ada, maks 4", () => {
    const r = programReport(input({ program: withBase, results: all, activities: [run("a", "2026-01-11", 9.5)], prediction: { seconds: 7800, confidence: "rendah" } }));
    // Setiap jenis baru 1 sesi dihitung → tanpa kalimat konsistensi.
    expect(r.notes).toEqual(["Minggu ke-2 dari 3, kelengkapan 75%.", "Perkiraan HM turun 3:20 sejak awal program.", "Long run terjauh 9,5 km, rencana minggu ini 10 km."]);
  });

  it("konsistensi per jenis: hanya jenis dengan 2 sesi atau lebih", () => {
    const res = results({
      "p:1:0:st-lower": "terpenuhi",
      "p:1:1:quality": "terpenuhi",
      "p:1:3:easy": "belum",
      "p:1:6:long": "terpenuhi",
      "p:2:0:st-lower": "terpenuhi",
      "p:2:1:quality": "terpenuhi",
      "p:2:3:easy": "terpenuhi",
      "p:2:6:long": "terpenuhi",
    });
    const r = programReport(input({ results: res, today: "2026-01-21" }));
    expect(r.notes[1]).toBe("Paling konsisten: long run (2/2); paling sering tertinggal: easy (1/2).");
    const en = programReport(input({ results: res, today: "2026-01-21", locale: "en", program: { ...PROGRAM, pauses: [{ from: mon(3), to: "2026-01-26" }] } }));
    expect(en.notes[0]).toBe("Week 3 of 3, 88% complete. 1 paused week is not counted.");
    expect(en.notes[1]).toBe("Most consistent: long run (2/2); most often missed: easy (1/2).");
  });

  it("program belum mulai dan program selesai", () => {
    expect(programReport(input({ today: "2026-01-01" })).notes[0]).toBe("Program 3 minggu mulai 5 Jan.");
    const done = programReport(input({ today: "2026-02-01" })).notes;
    expect(done[0]).toBe("Program 3 minggu selesai 25 Jan, kelengkapan 0%.");
    // Tidak ada yang terpenuhi: tanpa kalimat "paling konsisten".
    expect(done).toHaveLength(1);
  });
});

describe("rekap dibekukan", () => {
  it("hanya program selesai dengan data lengkap, bukan arsip lama", () => {
    expect(canFreeze({ ...PROGRAM, status: "selesai" }, "2025-12-01", "2026-02-01")).toBe(true);
    expect(canFreeze({ ...PROGRAM, status: "aktif" }, "2025-12-01", "2026-01-14")).toBe(false);
    expect(canFreeze({ ...PROGRAM, status: "selesai" }, mon(2), "2026-02-01")).toBe(false);
    expect(canFreeze({ ...PROGRAM, status: "legacy", endedAt: mon(2) }, "2025-12-01", "2026-02-01")).toBe(false);
  });

  it("rekap yang dibekukan dipakai apa adanya dan tahan simpan/baca", () => {
    const recap = computeRecap(input({ today: "2026-02-01", program: { ...PROGRAM, status: "selesai" }, prediction: { seconds: 7900, confidence: "sedang" } }));
    expect(recap.prediction).toEqual({ sec: 7900, confidence: "sedang" });
    expect(parseRecap(JSON.parse(JSON.stringify(recap)))).toEqual(recap);
    const r = programReport(input({ today: "2026-09-01", dataFrom: "2026-03-01", program: { ...PROGRAM, status: "selesai", recap } }));
    expect(r.frozen).toBe(true);
    expect(r.recap).toBe(recap);
    expect(r.missingDataBefore).toBeUndefined();
    expect(r.prediction.now).toEqual({ seconds: 7900, confidence: "sedang" });

    const raw = JSON.stringify({ race: "hm", goal: "2:10:00", startDate: START, raceDate: "2026-01-25", runsPerWeek: 3, id: "p", recap, others: [{ id: "q", race: "5k", goal: "25:00", startDate: START, raceDate: "2026-01-18", runsPerWeek: 3, status: "diarsipkan", recap }] });
    const s = parseProgramSettings(raw, "2026-09-01");
    expect(s.recap).toEqual(recap);
    expect(s.others?.[0].recap).toEqual(recap);
    expect(parseProgramSettings(serializeProgramSettings(s), "2026-09-01").recap).toEqual(recap);
    expect(parseRecap({ ...recap, pct: 140 })).toBeUndefined();
  });
});

describe("rekap ikut sinkron", () => {
  it("gabungan program lain per id mempertahankan rekap dari sisi mana pun", async () => {
    const { mergeOthers } = await import("@/lib/program/settings");
    const recap = computeRecap(input({ today: "2026-02-01", program: { ...PROGRAM, status: "selesai" } }));
    const base = { id: "q", race: "5k" as const, goal: "25:00", startDate: START, raceDate: "2026-01-18", runsPerWeek: 3 as const, overrides: [], status: "diarsipkan" as const };
    const a = { ...base, updatedAt: "2026-02-02T00:00:00.000Z" };
    const b = { ...base, updatedAt: "2026-02-01T00:00:00.000Z", recap };
    expect(mergeOthers([a], [b])[0].recap).toEqual(recap);
    expect(mergeOthers([b], [a])[0].recap).toEqual(recap);
  });
});
