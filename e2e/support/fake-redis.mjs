// Upstash Redis REST tiruan di memori, hanya untuk e2e (1.4.1): perintah yang dipakai sinkron & batas percobaan sandi.
// Dijalankan oleh Playwright (`webServer`) di port 3399. Data hilang saat proses berhenti. Bukan rahasia apa pun.
import http from "node:http";

const kv = new Map(); // string biasa
const hashes = new Map(); // key -> Map(field -> string)
const hash = (k) => hashes.get(k) ?? hashes.set(k, new Map()).get(k);

function run(cmd) {
  const [name, ...a] = cmd;
  switch (String(name).toUpperCase()) {
    case "GET":
      return kv.get(String(a[0])) ?? null;
    case "SET": {
      const nx = a.slice(2).some((x) => String(x).toUpperCase() === "NX");
      if (nx && kv.has(String(a[0]))) return null;
      kv.set(String(a[0]), String(a[1]));
      return "OK";
    }
    case "EXISTS":
      return kv.has(String(a[0])) || hashes.has(String(a[0])) ? 1 : 0;
    case "DEL": {
      let n = 0;
      for (const k of a) n += Number(kv.delete(String(k))) + Number(hashes.delete(String(k)));
      return n;
    }
    case "HGET":
      return hashes.get(String(a[0]))?.get(String(a[1])) ?? null;
    case "HGETALL":
      return [...(hashes.get(String(a[0])) ?? new Map()).entries()].flat();
    case "HSET": {
      const h = hash(String(a[0]));
      let n = 0;
      for (let i = 1; i + 1 < a.length; i += 2) {
        n += h.has(String(a[i])) ? 0 : 1;
        h.set(String(a[i]), String(a[i + 1]));
      }
      return n;
    }
    case "HDEL": {
      const h = hashes.get(String(a[0]));
      let n = 0;
      for (const f of a.slice(1)) n += Number(h?.delete(String(f)) ?? false);
      return n;
    }
    case "INCR": {
      const v = Number(kv.get(String(a[0])) ?? 0) + 1;
      kv.set(String(a[0]), String(v));
      return v;
    }
    case "EXPIRE":
      return 1;
    case "TTL":
      return -1;
    case "EVAL": {
      const script = String(a[0]);
      const n = Number(a[1]);
      const keys = a.slice(2, 2 + n).map(String);
      const argv = a.slice(2 + n).map(String);
      if (script.includes("'rev', r + 1, 'data', ARGV[2]")) {
        const h = hash(keys[0]);
        const r = Number(h.get("rev") ?? 0);
        if (r !== Number(argv[0])) return [0, r, h.get("data") ?? ""];
        h.set("rev", String(r + 1));
        h.set("data", argv[1]);
        return [1, r + 1, ""];
      }
      if (script.includes("'epoch', e")) {
        keys.forEach((k, i) => {
          const h = hash(k);
          h.set("rev", String(Number(h.get("rev") ?? 0) + 1));
          h.set("epoch", String(Number(h.get("epoch") ?? 0) + 1));
          h.set("data", argv[i]);
        });
        return keys.length;
      }
      throw new Error("EVAL tidak dikenal");
    }
    default:
      throw new Error(`perintah tidak didukung: ${name}`);
  }
}

const port = Number(process.env.FAKE_REDIS_PORT ?? 3399);
http
  .createServer((req, res) => {
    if (req.method === "GET") {
      // Pemeriksaan kesiapan untuk Playwright; `?reset` mengosongkan data antar test.
      if (req.url?.includes("reset")) {
        kv.clear();
        hashes.clear();
      }
      res.writeHead(200).end("ok");
      return;
    }
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        const cmds = JSON.parse(body);
        const out = cmds.map((c) => {
          try {
            return { result: run(c) };
          } catch (e) {
            return { error: String(e.message) };
          }
        });
        res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(out));
      } catch {
        res.writeHead(400).end("bad");
      }
    });
  })
  .listen(port, "127.0.0.1", () => console.log(`fake redis :${port}`));
