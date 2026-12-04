import { baseProfile } from "@/lib/profile";
import { json, openSync } from "@/lib/sync/gate";
import { handleReplace, MAX_BODY_BYTES } from "@/lib/sync/server";

// Ganti semua data di server dengan data perangkat ini (1.4.1). Snapshot "sebelum ganti" diambil dulu.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const o = await openSync();
  if ("response" in o) return o.response;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return json({ error: "too_large" }, 413);
  try {
    const out = await handleReplace(o.store, await request.text(), baseProfile);
    return json(out.body, out.status);
  } catch {
    return json({ error: "database" }, 503);
  }
}
