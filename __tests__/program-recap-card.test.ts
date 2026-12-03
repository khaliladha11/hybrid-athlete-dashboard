import { describe, expect, it } from "vitest";
import { changeText, programCardAria, programCardElements, type ProgramCardModel } from "@/lib/program/recap-card";
import { BRAND_HEX, DEFAULT_SHARE, INKS, programCardSvg, programFileName, programOffsetY } from "@/lib/share-card";

// Data fiktif (1.4.0).
const MODEL: ProgramCardModel = {
  pct: 78,
  weeks: [
    { done: 4, partial: 1, total: 5, state: "lewat" },
    { done: 0, partial: 0, total: 0, state: "jeda" },
    { done: 2, partial: 0, total: 5, state: "berjalan" },
  ],
  weeksTotal: 14,
  race: "HM",
  runKm: 123.45,
  stCount: 9,
  deltaSec: -200,
  trend: "down",
};

describe("kartu rekap program", () => {
  it("story dan feed transparan, blok di tengah", () => {
    const story = programCardSvg(MODEL, DEFAULT_SHARE);
    expect(story).toContain('width="1080" height="1920"');
    expect(story).toContain(`translate(0 ${programOffsetY("story")})`);
    const feed = programCardSvg(MODEL, { ...DEFAULT_SHARE, format: "feed" });
    expect(feed).toContain('width="1080" height="1350"');
    expect(feed).toContain(`translate(0 ${programOffsetY("feed")})`);
    expect(story).not.toMatch(/<rect[^>]*width="1080"/);
  });

  it("tinta terang/gelap; sebagian oranye redup, terpenuhi oranye", () => {
    const dark = programCardSvg(MODEL, { ...DEFAULT_SHARE, ink: "dark" });
    expect(dark).toContain(`fill="${INKS.dark.ink}"`);
    expect(dark).toContain(`fill="${BRAND_HEX}" fill-opacity="0.45"`);
    expect(dark).toContain(`fill="${BRAND_HEX}"`);
  });

  it("teks EN/ID, angka, dan minggu jeda sebagai titik", () => {
    const en = programCardSvg(MODEL, DEFAULT_SHARE);
    for (const t of [">HM PROGRAM · 14 WEEKS<", ">78<", ">COMPLETION<", ">123.5<", ">RUN KM<", ">9<", ">−3:20<"]) expect(en).toContain(t);
    const id = programCardSvg(MODEL, { ...DEFAULT_SHARE, lang: "id" });
    for (const t of [">PROGRAM HM · 14 MINGGU<", ">KELENGKAPAN<", ">123,5<", ">SESI ST<"]) expect(id).toContain(t);
    const els = programCardElements(MODEL, "en");
    expect(els.filter((e) => e.key.startsWith("gap-"))).toHaveLength(1);
    expect(els.filter((e) => e.key.startsWith("done-"))).toHaveLength(2);
  });

  it("tanpa nama atlet atau alamat; nama acara hanya bila dipilih", () => {
    const plain = programCardSvg(MODEL, { ...DEFAULT_SHARE, watermark: false });
    expect(plain).not.toContain("HYBRID ATHLETE");
    expect(plain).not.toMatch(/https?:\/\/(?!www\.w3\.org)|vercel|\.app\b/i);
    expect(plain).not.toContain("LOMBA UJI");
    expect(programCardSvg({ ...MODEL, eventName: "Lomba Uji Half" }, DEFAULT_SHARE)).toContain(">LOMBA UJI HALF<");
  });

  it("perubahan perkiraan dan nilai kosong", () => {
    expect(changeText({ deltaSec: 45, trend: "up" }, "en")).toBe("+0:45");
    expect(changeText({ deltaSec: 10, trend: "same" }, "id")).toBe("SAMA");
    expect(changeText({}, "id")).toBe("·");
    expect(programCardSvg({ ...MODEL, pct: null }, DEFAULT_SHARE)).toContain(">·<");
    expect(programCardAria(MODEL, "id")).toBe("Rekap program: kelengkapan 78%, 14 minggu, lari 123,5 km, 9 sesi ST.");
  });

  it("nama file dari id program", () => {
    expect(programFileName("hm-2026-02-02-2026-06-28")).toBe("hybrid-athlete-program-hm-2026-02-02-2026-06-28.png");
    expect(programFileName("a/b c")).toBe("hybrid-athlete-program-a-b-c.png");
  });
});
