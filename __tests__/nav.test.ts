import { describe, expect, it } from "vitest";
import { contentWidth, hidesBottomNav, hidesSideNav, isNavActive, NAV_ITEMS, TAB_ITEMS } from "@/lib/nav";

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
  it("BottomNav dan SideNav disembunyikan per rute", () => {
    for (const p of ["/onboarding", "/onboarding/x", "/unlock"]) {
      expect(hidesBottomNav(p)).toBe(true);
      expect(hidesSideNav(p)).toBe(true);
    }
    // Wizard program: tanpa BottomNav, tetap dengan sidebar.
    expect(hidesBottomNav("/program/baru")).toBe(true);
    expect(hidesSideNav("/program/baru")).toBe(false);
    for (const p of ["/", "/program", "/program/laporan", "/setting"]) {
      expect(hidesBottomNav(p)).toBe(false);
      expect(hidesSideNav(p)).toBe(false);
    }
  });
  it("lebar konten per rute", () => {
    for (const p of ["/", "/run", "/strength", "/program", "/program/laporan", "/insight", "/setting"]) expect(contentWidth(p)).toBe("wide");
    expect(contentWidth("/program/baru")).toBe("form");
    expect(contentWidth("/onboarding")).toBe("card");
    expect(contentWidth("/unlock")).toBe("card");
    expect(contentWidth("/bantuan")).toBe("reading");
    expect(contentWidth("/activity/123")).toBe("reading");
    expect(contentWidth("/strength/sesi")).toBe("narrow");
    expect(contentWidth("/tidak-ada")).toBe("narrow");
  });
});
