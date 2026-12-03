import { describe, expect, it } from "vitest";
import { RACES, buildProgram, type RaceTarget } from "@/lib/program";
import {
  DAYS,
  applyDayPrefs,
  dayWarnings,
  defaultDays,
  placeSessions,
  runsPerWeekOf,
  startDateOf,
  validateDayPrefs,
  type DayPrefs,
} from "@/lib/program/day-prefs";
import { planSessions } from "@/lib/program/sessions";
import { programShape } from "@/lib/program/timeline";

const START = "2026-01-05"; // Senin

function plan(race: RaceTarget, runsPerWeek: 3 | 4, raceDate: string, prefs?: DayPrefs) {
  const shape = programShape(race, START, raceDate)!;
  const p = buildProgram({ race, goalSec: RACES[race].defaultGoalSec, startDate: START, runsPerWeek, currentLongRunKm: 8, weeks: shape.mainWeeks, preBaseWeeks: shape.preBaseWeeks, rawLongestKm: 8, raceDate });
  const pl = prefs ? placeSessions(prefs) : null;
  const prog = applyDayPrefs(p, pl);
  return { p, prog, sessions: planSessions(prog, "x", [], undefined, "id", pl ? { lower: pl.stLower, upper: pl.stUpper } : undefined) };
}

describe("validasi hari", () => {
  it("minimal 3 hari lari untuk semua jarak", () => {
    expect(validateDayPrefs({ run: ["Selasa", "Minggu"], long: "Minggu", strength: [] })).toEqual([{ code: "min-run", min: 3 }]);
    expect(validateDayPrefs(defaultDays(3))).toEqual([]);
  });
  it("long run harus salah satu hari lari", () => {
    expect(validateDayPrefs({ run: ["Selasa", "Kamis", "Sabtu"], long: "Minggu", strength: [] }).map((i) => i.code)).toEqual(["long-not-run"]);
  });
  it("strength: kosong (bawaan) atau dua hari", () => {
    expect(validateDayPrefs({ ...defaultDays(3), strength: ["Senin"] }).map((i) => i.code)).toEqual(["strength-one"]);
    expect(validateDayPrefs({ ...defaultDays(3), strength: ["Senin", "Rabu"] })).toEqual([]);
  });
  it("≥ 4 hari → 4 lari, hari ke-5 cadangan", () => {
    expect(runsPerWeekOf(defaultDays(3))).toBe(3);
    const pl = placeSessions({ run: ["Senin", "Selasa", "Kamis", "Jumat", "Minggu"], long: "Minggu", strength: [] })!;
    expect(pl).toMatchObject({ quality: "Selasa", recovery: "Senin", easy: "Kamis", spare: ["Jumat"] });
  });
});

describe("penempatan", () => {
  it("bawaan = jadwal lama", () => {
    expect(placeSessions(defaultDays(4))).toEqual({ quality: "Selasa", easy: "Kamis", recovery: "Jumat", long: "Minggu", stLower: "Senin", stUpper: "Rabu", spare: [] });
    expect(placeSessions(defaultDays(3))).toMatchObject({ quality: "Selasa", easy: "Kamis", long: "Minggu" });
  });
  it("quality ≥ 2 hari dari long run (minggu berulang), paling awal", () => {
    // Senin = 2 hari setelah long run Sabtu (minggu berulang): sah, dan paling awal.
    expect(placeSessions({ run: ["Senin", "Rabu", "Kamis", "Sabtu"], long: "Sabtu", strength: [] })).toMatchObject({ quality: "Senin", easy: "Rabu", recovery: "Kamis" });
    // Jumat hanya sehari sebelum long run: bukan kandidat quality.
    expect(placeSessions({ run: ["Rabu", "Jumat", "Sabtu"], long: "Sabtu", strength: [] })).toMatchObject({ quality: "Rabu", easy: "Jumat" });
  });
  it("tanpa kandidat ≥ 2 hari → jarak terbesar + peringatan", () => {
    const pl = placeSessions({ run: ["Sabtu", "Minggu", "Senin"], long: "Minggu", strength: [] })!;
    // Sabtu & Senin sama-sama 1 hari dari long run Minggu; seri → hari paling awal dalam minggu.
    expect(pl.quality).toBe("Senin");
    expect(dayWarnings(pl, false)).toEqual([{ code: "hard-gap", quality: "Senin", long: "Minggu", days: 1 }]);
  });
  it("ST sehari sebelum long run atau quality → peringatan lunak", () => {
    const pl = placeSessions({ run: ["Selasa", "Kamis", "Minggu"], long: "Minggu", strength: ["Senin", "Sabtu"] })!;
    expect(pl).toMatchObject({ stLower: "Senin", stUpper: "Sabtu" });
    expect(dayWarnings(pl, true).map((w) => w.code).sort()).toEqual(["st-before-long", "st-before-quality"]);
    expect(dayWarnings(placeSessions({ ...defaultDays(3), strength: ["Senin", "Rabu"] })!, true)).toEqual([{ code: "st-before-quality", day: "Senin" }]);
  });
  it("tanggal mulai", () => {
    expect(startDateOf("today", "2026-01-07")).toBe("2026-01-07");
    expect(startDateOf("tomorrow", "2026-01-07")).toBe("2026-01-08");
    expect(startDateOf({ date: "2026-02-02" }, "2026-01-07")).toBe("2026-02-02");
  });
});

describe("identitas: pilihan bawaan = alur lama", () => {
  for (const race of ["5k", "10k", "hm", "fm"] as RaceTarget[])
    for (const runs of [3, 4] as const)
      for (const raceDate of ["2026-06-28", "2026-06-24", "2026-06-23", "2026-09-27"]) // Minggu, Rabu, Selasa, jauh (pre-Base)
        it(`${race} ${runs}x Hari H ${raceDate}`, () => {
          const shape = programShape(race, START, raceDate);
          if (!shape) return;
          const a = plan(race, runs, raceDate);
          const b = plan(race, runs, raceDate, defaultDays(runs));
          expect(b.prog).toEqual(a.p);
          expect(b.sessions).toEqual(a.sessions);
        });
});

describe("hari pilihan", () => {
  const prefs: DayPrefs = { run: ["Senin", "Rabu", "Jumat", "Sabtu"], long: "Sabtu", strength: ["Selasa", "Kamis"] };
  it("sesi pindah tanpa mengubah isi atau jarak minggu", () => {
    const { p, prog, sessions } = plan("hm", 4, "2026-03-29", prefs); // Hari H Minggu
    expect(prog.weeks.slice(0, -1).map((w) => w.totalKm)).toEqual(p.weeks.slice(0, -1).map((w) => w.totalKm));
    expect(prog.weeks[0].sessions.map((s) => s.title).sort()).toEqual(p.weeks[0].sessions.map((s) => s.title).sort());
    expect(sessions.filter((s) => s.week === 1).map((s) => `${s.day}:${s.kind}`)).toEqual([
      "Senin:quality",
      "Selasa:st-lower",
      "Rabu:easy",
      "Kamis:st-upper",
      "Jumat:recovery",
      "Sabtu:long",
    ]);
  });
  it("minggu lomba: hanya sesi sebelum Hari H, lomba tetap di Hari H", () => {
    const { prog } = plan("10k", 3, "2026-03-11", { run: ["Senin", "Rabu", "Sabtu"], long: "Sabtu", strength: [] }); // Hari H Rabu
    const last = prog.weeks.at(-1)!;
    const raceIdx = DAYS.indexOf("Rabu");
    for (const s of last.sessions) {
      if (s.kind === "race") expect(s.day).toBe("Rabu");
      else expect(DAYS.indexOf(s.day as (typeof DAYS)[number])).toBeLessThan(raceIdx);
    }
  });
  it("tanpa pilihan → program apa adanya", () => {
    const { p } = plan("5k", 3, "2026-03-01");
    expect(applyDayPrefs(p, null)).toBe(p);
  });
});
