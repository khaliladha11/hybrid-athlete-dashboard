/**
 * Status program & satu program aktif (1.4.0, docs/PROGRAM-SETUP.md §4.2, P2). Murni.
 *
 * Program utama (akar `ProgramSettings`) satu-satunya yang boleh `aktif`; program lain ada di `others` (nonaktif atau
 * diarsipkan). Mengaktifkan program lain = tukar: program utama lama pindah ke `others` sebagai nonaktif. Program lama
 * yang diarsipkan saat Hari H diganti (0.13.3, `archived`) tampil sebagai diarsipkan dan hanya bisa diduplikat.
 *
 * `selesai` tidak disimpan: Hari H sudah lewat atau program diakhiri (`endedAt`). Program selesai tidak bisa
 * diaktifkan; tawarannya "Duplikat dengan tanggal baru".
 */
import type { RaceTarget } from "@/lib/program";
import {
  mergeOthers,
  mergePauses,
  programIdOf,
  type ArchivedProgram,
  type ProgramEvent,
  type ProgramSettings,
  type StoredProgram,
} from "./settings";

export type ProgramStatus = "aktif" | "nonaktif" | "selesai" | "diarsipkan";

export interface ProgramEntry {
  id: string;
  where: "main" | "other" | "legacy";
  status: ProgramStatus;
  race: RaceTarget;
  goal: string;
  startDate: string;
  raceDate: string;
  event?: ProgramEvent;
}

type Own = Pick<ProgramSettings, "raceDate" | "endedAt" | "status">;

/** Status tampil sebuah program. `today` WIB. */
export function statusOf(p: Own, today: string): ProgramStatus {
  if (p.status === "diarsipkan") return "diarsipkan";
  if (p.endedAt || p.raceDate < today) return "selesai";
  return p.status === "nonaktif" ? "nonaktif" : "aktif";
}

/** Program utama aktif sekarang: status aktif (atau data lama tanpa status) dan belum selesai. */
export const isMainActive = (s: ProgramSettings, today: string) => statusOf(s, today) === "aktif";

/** Semua program untuk daftar: utama, lainnya, lalu arsip lama (0.13.3). */
export function listPrograms(s: ProgramSettings, today: string, saved = true): ProgramEntry[] {
  const out: ProgramEntry[] = [];
  if (saved)
    out.push({ id: programIdOf(s), where: "main", status: statusOf(s, today), race: s.race, goal: s.goal, startDate: s.startDate, raceDate: s.raceDate, ...(s.event ? { event: s.event } : {}) });
  for (const o of s.others ?? [])
    out.push({ id: o.id, where: "other", status: statusOf(o, today), race: o.race, goal: o.goal, startDate: o.startDate, raceDate: o.raceDate, ...(o.event ? { event: o.event } : {}) });
  for (const a of s.archived) out.push({ id: a.id, where: "legacy", status: "diarsipkan", race: a.race, goal: a.goal, startDate: a.startDate, raceDate: a.raceDate });
  return out;
}

export type Refusal = "not-found" | "selesai" | "diarsipkan" | "already-active" | "not-active";
export type Result = { ok: true; settings: ProgramSettings } | { ok: false; reason: Refusal };

const closePause = (pauses: ProgramSettings["pauses"], today: string) => {
  const list = mergePauses(pauses);
  return list.map((p) => (p.to ? p : { from: p.from, to: today < p.from ? p.from : today }));
};
const openPause = (pauses: ProgramSettings["pauses"], today: string) => mergePauses(pauses, [{ from: today }]);

/** Pindahkan program utama ke `others` dengan status tertentu. */
function mainAsOther(s: ProgramSettings, status: StoredProgram["status"], today: string, now: string): StoredProgram {
  const { archived: _a, others: _o, activation: _act, status: _st, id: _id, ...own } = s;
  const wasActive = statusOf(s, today) === "aktif";
  return {
    ...own,
    id: programIdOf(s),
    status,
    ...(wasActive ? { pauses: openPause(s.pauses, today) } : {}),
    updatedAt: now,
  };
}

/**
 * Aktifkan program `id`. Program lain yang aktif menjadi nonaktif (jeda dicatat). Program yang dijeda dilanjutkan dari
 * minggu berjalan: sesi tetap mengikuti tanggal aslinya, minggu yang terlewat tetap `belum` (D5).
 */
export function activate(s: ProgramSettings, id: string, today: string, now: string): Result {
  const mainId = programIdOf(s);
  if (id === mainId) {
    const st = statusOf(s, today);
    if (st === "aktif") return { ok: false, reason: "already-active" };
    if (st !== "nonaktif") return { ok: false, reason: st };
    return { ok: true, settings: { ...s, status: "aktif", pauses: closePause(s.pauses, today), updatedAt: now, activation: { programId: id, at: now } } };
  }
  if (s.archived.some((a) => a.id === id)) return { ok: false, reason: "diarsipkan" };
  const target = s.others?.find((o) => o.id === id);
  if (!target) return { ok: false, reason: "not-found" };
  const st = statusOf(target, today);
  if (st !== "nonaktif") return { ok: false, reason: st === "aktif" ? "already-active" : st };
  const oldMain = mainAsOther(s, statusOf(s, today) === "diarsipkan" ? "diarsipkan" : "nonaktif", today, now);
  const { status: _st, ...rest } = target;
  const others = mergeOthers((s.others ?? []).filter((o) => o.id !== id), [oldMain]);
  return {
    ok: true,
    settings: {
      ...rest,
      id,
      status: "aktif",
      pauses: closePause(target.pauses, today),
      updatedAt: now,
      archived: s.archived,
      ...(others.length ? { others } : {}),
      activation: { programId: id, at: now },
    },
  };
}

/** Nonaktifkan program utama: riwayat & override tetap, jeda dicatat mulai hari ini. */
export function deactivate(s: ProgramSettings, today: string, now: string): Result {
  if (statusOf(s, today) !== "aktif") return { ok: false, reason: "not-active" };
  return { ok: true, settings: { ...s, status: "nonaktif", pauses: openPause(s.pauses, today), updatedAt: now, activation: { programId: null, at: now } } };
}

/** Akhiri program sebelum Hari H → selesai. */
export function endProgram(s: ProgramSettings, id: string, today: string, now: string): Result {
  if (id === programIdOf(s)) {
    const st = statusOf(s, today);
    if (st === "selesai" || st === "diarsipkan") return { ok: false, reason: st };
    return {
      ok: true,
      settings: {
        ...s,
        status: "nonaktif",
        endedAt: today,
        pauses: st === "nonaktif" ? closePause(s.pauses, today) : s.pauses,
        updatedAt: now,
        ...(st === "aktif" ? { activation: { programId: null, at: now } } : {}),
      },
    };
  }
  return patchOther(s, id, today, (o) => (statusOf(o, today) === "nonaktif" ? { ...o, endedAt: today, pauses: closePause(o.pauses, today), updatedAt: now } : null));
}

/** Arsipkan program nonaktif atau selesai. Program aktif dinonaktifkan dulu. */
export function archive(s: ProgramSettings, id: string, today: string, now: string): Result {
  if (id === programIdOf(s)) {
    const st = statusOf(s, today);
    if (st === "aktif") return { ok: false, reason: "already-active" };
    if (st === "diarsipkan") return { ok: false, reason: "diarsipkan" };
    return { ok: true, settings: { ...s, status: "diarsipkan", pauses: closePause(s.pauses, today), updatedAt: now } };
  }
  return patchOther(s, id, today, (o) => (o.status === "diarsipkan" ? null : { ...o, status: "diarsipkan", pauses: closePause(o.pauses, today), updatedAt: now }));
}

function patchOther(s: ProgramSettings, id: string, today: string, f: (o: StoredProgram) => StoredProgram | null): Result {
  if (s.archived.some((a) => a.id === id)) return { ok: false, reason: "diarsipkan" };
  const o = s.others?.find((x) => x.id === id);
  if (!o) return { ok: false, reason: "not-found" };
  const next = f(o);
  if (!next) return { ok: false, reason: statusOf(o, today) as Refusal };
  return { ok: true, settings: { ...s, others: mergeOthers(s.others!.filter((x) => x.id !== id), [next]) } };
}

/** Program baru dari wizard. `makeActive`: jadi program utama aktif (utama lama → nonaktif). `replaces`: diarsipkan. */
export function addProgram(
  s: ProgramSettings | null,
  program: Omit<ProgramSettings, "archived" | "others" | "activation" | "status">,
  o: { makeActive: boolean; today: string; now: string; replaces?: string },
): ProgramSettings {
  const id = programIdOf(program);
  let base: ProgramSettings | null = s;
  if (base && o.replaces) {
    // Susun ulang: program sumber diarsipkan (yang aktif dinonaktifkan dulu supaya jedanya tercatat).
    const off = o.replaces === programIdOf(base) ? deactivate(base, o.today, o.now) : null;
    const r = archive(off?.ok ? off.settings : base, o.replaces, o.today, o.now);
    if (r.ok) base = r.settings;
  }
  const fresh = { ...program, id, updatedAt: o.now };
  if (!base) return { ...fresh, status: o.makeActive ? "aktif" : "nonaktif", archived: [], ...(o.makeActive ? { activation: { programId: id, at: o.now } } : {}) };
  if (o.makeActive) {
    const oldMain = mainAsOther(base, statusOf(base, o.today) === "diarsipkan" ? "diarsipkan" : "nonaktif", o.today, o.now);
    const others = mergeOthers((base.others ?? []).filter((x) => x.id !== id), [oldMain]);
    return { ...fresh, status: "aktif", archived: base.archived, ...(others.length ? { others } : {}), activation: { programId: id, at: o.now } };
  }
  const others = mergeOthers(base.others ?? [], [{ ...fresh, status: "nonaktif" }]);
  return { ...base, others };
}

/**
 * Perbaiki invarian setelah gabungan atau data rusak: hanya program utama yang boleh aktif. Bila `activation` menunjuk
 * program di `others` (aktivasi dari perangkat lain yang belum sempat ditukar), program itu jadi utama.
 */
export function ensureSingleActive(s: ProgramSettings, today: string, now: string): ProgramSettings {
  const want = s.activation?.programId;
  if (want && want !== programIdOf(s) && s.others?.some((o) => o.id === want && statusOf(o, today) === "nonaktif")) {
    const r = activate(s, want, today, now);
    if (r.ok) return { ...r.settings, activation: s.activation };
  }
  return s;
}

/** Id program aktif (atau null). */
export const activeProgramId = (s: ProgramSettings, saved: boolean, today: string) => (saved && isMainActive(s, today) ? programIdOf(s) : null);

/** Riwayat arsip lama dalam bentuk entri (untuk duplikat). */
export const legacyById = (s: ProgramSettings, id: string): ArchivedProgram | undefined => s.archived.find((a) => a.id === id);

/**
 * Notice di perangkat yang kalah (1.4.0, docs/SYNC.md): program yang aktif di perangkat ini menjadi nonaktif karena
 * program lain diaktifkan di perangkat lain. `null` bila tidak ada pergantian seperti itu.
 */
export interface SwitchNotice {
  fromId: string;
  toId: string | null;
}

export function switchNotice(prev: ProgramSettings | null, next: ProgramSettings | null, today: string): SwitchNotice | null {
  if (!prev || !next || !isMainActive(prev, today)) return null;
  const fromId = programIdOf(prev);
  const nextId = programIdOf(next);
  if (nextId === fromId) return null;
  const moved = next.others?.find((o) => o.id === fromId);
  if (!moved || moved.status !== "nonaktif") return null;
  return { fromId, toId: isMainActive(next, today) ? nextId : null };
}
