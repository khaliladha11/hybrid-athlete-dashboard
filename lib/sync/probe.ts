/**
 * Menanyakan server sinkron tanpa menerapkan atau menulis apa pun (1.4.1, murni): perangkat baru memakai jawabannya
 * untuk memutuskan antara memulihkan dan wizard. Jawaban mentah dari `GET /api/sync`.
 */
import { serverHasRealData } from "./parts";

export type ProbeResult = "restorable" | "empty" | "unreachable" | "off";

/**
 * `null` (gagal jaringan, 401, 5xx, timeout) dan data dari versi aplikasi yang lebih baru → "unreachable";
 * sinkron tidak aktif di server → "off"; ada data nyata → "restorable"; selain itu "empty".
 */
export function classifyProbe(res: unknown): ProbeResult {
  if (!res || typeof res !== "object") return "unreachable";
  const r = res as { enabled?: unknown; blocked?: unknown; parts?: unknown };
  if (r.enabled === false) return "off";
  if (r.enabled !== true || r.blocked || !r.parts || typeof r.parts !== "object") return "unreachable";
  return serverHasRealData(r.parts as Record<string, { data: unknown }>) ? "restorable" : "empty";
}
