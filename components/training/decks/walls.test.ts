import { describe, expect, it } from "vitest";
import { wallFor, colors, key, pick } from "./walls";
import { packs, ink } from "./drawings";

describe("deck covers v1", () => {
  it("maps previous IDs consistently across the two catalogs", () => {
    expect(wallFor(1, "manual", 77)).toBe(wallFor(1, "manual", "77"));
    const ids = Array.from({length:2000}, (_, i) => wallFor(1,"manual",i+1));
    expect(new Set(ids).size).toBeGreaterThan(360);
    for (const id of ids) expect(id).toMatch(/^w1-([0-9]|1[0-9]|2[0-3])-([0-9]|1[0-5])$/);
  });
  it("provides 384 usable covers and never repeats the last shuffle", () => {
    expect(packs.length * colors.length).toBe(384);
    for (const [, icons] of packs) {
      expect(icons).toHaveLength(8);
      for (const name of icons) expect(ink[name as keyof typeof ink]).toBeTruthy();
    }
    const previous = key(0,0);
    expect(pick(previous)).not.toBe(previous);
  });
});
