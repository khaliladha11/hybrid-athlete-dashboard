import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Token layout 1.5.0: nilai di globals.css dan DESIGN-SYSTEM 4a harus sama. */
const css = readFileSync("app/globals.css", "utf8");
const doc = readFileSync("docs/DESIGN-SYSTEM.md", "utf8");

describe("token layout", () => {
  const tokens = ["--breakpoint-md: 48rem", "--breakpoint-lg: 64rem", "--breakpoint-wide: 90rem", "--sidebar-w: 16rem", "--rail-w: 5.5rem", "--content-max: 70rem", "--gutter: clamp(1rem, 3vw, 2.5rem)"];
  it.each(tokens)("%s ada di CSS", (t) => expect(css).toContain(t));
  it.each(tokens.map((t) => t.split(":")[0]))("%s dicatat di DESIGN-SYSTEM", (name) => expect(doc).toContain(`\`${name}\``));
});
