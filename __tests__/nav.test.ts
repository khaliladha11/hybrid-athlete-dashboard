import { describe, expect, it } from "vitest";
import { isChromeless, isNavActive, isWideRoute, NAV_ITEMS, TAB_ITEMS } from "@/lib/nav";

const item = (label: string) => NAV_ITEMS.find((i) => i.label === label)!;

describe("navigasi", () => {
  it("tab ponsel 5 item tanpa Tren; sisi 6 item", () => {
    expect(TAB_ITEMS.map((i) => i.label)).toEqual(["profile", "run", "program", "strength", "setting"]);
    expect(NAV_ITEMS).toHaveLength(6);
  });
  it("Profil di ponsel juga aktif untuk /insight, di sidebar tidak (Tren sendiri)", () => {
    expect(isNavActive(item("profile"), "/insight", "tabs")).toBe(true);
    expect(isNavActive(item("profile"), "/insight", "side")).toBe(false);
    expect(isNavActive(item("trend"), "/insight", "side")).toBe(true);
    expect(isNavActive(item("profile"), "/activity/123", "side")).toBe(true);
  });
  it("Profil tidak aktif di rute lain; item lain mencocokkan awalan", () => {
    expect(isNavActive(item("profile"), "/run", "tabs")).toBe(false);
    expect(isNavActive(item("program"), "/program/laporan", "side")).toBe(true);
    expect(isNavActive(item("strength"), "/strength/sesi", "tabs")).toBe(true);
  });
  it("rute tanpa chrome", () => {
    for (const p of ["/onboarding", "/onboarding/x", "/unlock", "/program/baru"]) expect(isChromeless(p)).toBe(true);
    for (const p of ["/", "/program", "/program/laporan", "/setting"]) expect(isChromeless(p)).toBe(false);
  });
  it("lebar: hanya Profil dan Lari", () => {
    expect(isWideRoute("/")).toBe(true);
    expect(isWideRoute("/run")).toBe(true);
    expect(isWideRoute("/strength")).toBe(false);
  });
});
