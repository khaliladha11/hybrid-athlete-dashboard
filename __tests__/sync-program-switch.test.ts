import { describe, expect, it } from "vitest";
import { parseProgramSettings, programIdOf, serializeProgramSettings, type ProgramSettings } from "@/lib/program/settings";
import { activate, addProgram, deactivate, ensureSingleActive, listPrograms, switchNotice } from "@/lib/program/status";
import { changedKeys, mergePart, PROGRAM_OTHERS } from "@/lib/sync/merge";

// Data fiktif (1.4.0): satu program aktif lintas perangkat.
const TODAY = "2026-02-11";
const T1 = "2026-02-11T03:00:00.000Z";
const T2 = "2026-02-11T05:00:00.000Z";

const own = (id: string, raceDate: string) => ({ id, race: "hm" as const, goal: "2:00:00", startDate: "2026-01-05", raceDate, runsPerWeek: 3 as const, overrides: [] });
const ser = (s: ProgramSettings) => serializeProgramSettings(s);
const read = (raw: string | null) => parseProgramSettings(raw, TODAY);
const ok = (r: ReturnType<typeof activate>) => {
  if (!r.ok) throw new Error(r.reason);
  return r.settings;
};
const active = (s: ProgramSettings) => listPrograms(s, TODAY).filter((p) => p.status === "aktif").map((p) => p.id);

// Awal bersama: A aktif, B & C nonaktif.
const shared = () => {
  let s = addProgram(null, own("a", "2026-03-29"), { makeActive: true, today: TODAY, now: T1 });
  s = addProgram(s, own("b", "2026-05-31"), { makeActive: false, today: TODAY, now: T1 });
  return addProgram(s, own("c", "2026-06-28"), { makeActive: false, today: TODAY, now: T1 });
};

describe("sinkron program 1.4.0", () => {
  it("perubahan daftar program lain ditandai terpisah", () => {
    const s = shared();
    const archived = { ...s, others: s.others!.map((o) => (o.id === "c" ? { ...o, status: "diarsipkan" as const, updatedAt: T2 } : o)) };
    expect(changedKeys("program", ser(s), ser(archived))).toEqual([PROGRAM_OTHERS]);
  });

  it("HP mengaktifkan B, laptop (tanpa ubah pengaturan) ikut; override laptop untuk A pindah ke A", () => {
    const hp = ok(activate(shared(), "b", TODAY, T2));
    const laptop = { ...shared(), overrides: [{ sessionId: "a:6:selasa:quality", action: "skip" as const, decidedAt: T2 }] };
    const m = read(mergePart("program", ser(hp), ser(laptop), ["overrides"]));
    expect(programIdOf(m)).toBe("b");
    expect(active(m)).toEqual(["b"]);
    expect(m.overrides).toEqual([]);
    expect(m.others!.find((o) => o.id === "a")!.overrides.map((o) => o.sessionId)).toEqual(["a:6:selasa:quality"]);
  });

  it("dua aktivasi berbeda: yang tersimpan belakangan di server menang, yang kalah jadi nonaktif, tetap satu aktif", () => {
    const hp = ok(activate(shared(), "b", TODAY, T1)); // HP lebih dulu menyimpan ke server
    const laptop = ok(activate(shared(), "c", TODAY, T2)); // laptop menyimpan belakangan (dirty)
    const m = read(mergePart("program", ser(hp), ser(laptop), ["settings", "others"]));
    expect(programIdOf(m)).toBe("c");
    expect(active(m)).toEqual(["c"]);
    expect(m.others!.map((o) => [o.id, o.status])).toEqual([
      ["a", "nonaktif"],
      ["b", "nonaktif"],
    ]);
    expect(m.others!.find((o) => o.id === "b")!.pauses).toEqual([{ from: TODAY }]);
    expect(ensureSingleActive(m, TODAY, T2)).toBe(m);

    // HP menarik hasil server: B miliknya kalah → notice sekali.
    expect(switchNotice(read(ser(hp)), m, TODAY)).toEqual({ fromId: "b", toId: "c" });
    expect(switchNotice(m, m, TODAY)).toBeNull();
  });

  it("idempoten: gabungan dengan dirinya sendiri tidak berubah", () => {
    const m = mergePart("program", ser(ok(activate(shared(), "b", TODAY, T1))), ser(ok(activate(shared(), "c", TODAY, T2))), ["settings"]);
    expect(mergePart("program", m, m, ["settings"])).toBe(m);
    expect(mergePart("program", m, m, [])).toBe(m);
  });

  it("nonaktifkan di satu perangkat: tidak ada notice pergantian (bukan karena program lain)", () => {
    const off = ok(deactivate(shared(), TODAY, T2));
    expect(active(read(mergePart("program", ser(shared()), ser(off), ["settings"])))).toEqual([]);
    expect(switchNotice(shared(), off, TODAY)).toBeNull();
  });

  it("data lama tanpa others tetap tertulis seperti sebelumnya", () => {
    const legacy = JSON.stringify({ race: "hm", goal: "2:00:00", startDate: "2026-01-05", runsPerWeek: 3 });
    expect(JSON.parse(mergePart("program", legacy, legacy, []) as string)).toEqual(JSON.parse(legacy));
  });
});
