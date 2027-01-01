import { describe, expect, it } from "vitest";
import { GAP_MS, placeOf, promptAllowed, promptFor, type Visit } from "@/lib/prompts";

const now = Date.parse("2027-01-01T12:00:00Z");
const fresh: Visit = { last: 0, kinds: [] };

describe("prozori koji se sami otvaraju", () => {
  it("drže razmak, ne ponavljaju se i staju posle tri", () => {
    expect(promptAllowed("korpa", fresh, {}, now)).toBe(true);
    expect(promptAllowed("broj", { last: now - GAP_MS + 1, kinds: ["popust"] }, {}, now)).toBe(false);
    expect(promptAllowed("broj", { last: now - GAP_MS, kinds: ["popust"] }, {}, now)).toBe(true);
    expect(promptAllowed("korpa", { last: 0, kinds: ["korpa"] }, {}, now)).toBe(false);
    expect(promptAllowed("kasa", { last: 0, kinds: ["popust", "broj", "korpa"] }, {}, now)).toBe(false);
  });
  it("odmaraju i u sledećoj poseti", () => {
    expect(promptAllowed("korpa", fresh, { korpa: now - 11 * 3600_000 }, now)).toBe(false);
    expect(promptAllowed("korpa", fresh, { korpa: now - 12 * 3600_000 }, now)).toBe(true);
    expect(promptAllowed("izbor", fresh, { izbor: now - 48 * 3600_000 }, now)).toBe(false);
  });
  it("samo na stranama gde kupac bira", () => {
    for (const p of ["/", "/katalog", "/jeans", "/crne-farmerke", "/farmerke-za-jace-butine"])
      expect(placeOf(p)).toBe("spisak");
    expect(placeOf("/proizvod/e-2020")).toBe("model");
    for (const p of ["/kasa", "/korpa", "/izaberi", "/porudzbina/1", "/en", "/de/shop", "/admin", "/auth",
      "/muske-farmerke-bijeljina", "/radnja/x", "/vodic-za-farmerke", "/vodic-za-farmerke/x", "/privatnost"])
      expect(placeOf(p)).toBe(null);
  });
  it("nude ono što kupcu fali", () => {
    const s = { place: "model" as const, inCart: 0, knowsSize: false, sawModel: true };
    expect(promptFor(s)).toBe("broj");
    expect(promptFor({ ...s, knowsSize: true })).toBe(null);
    expect(promptFor({ ...s, inCart: 1 })).toBe("korpa");
    expect(promptFor({ ...s, place: "spisak", sawModel: false })).toBe("izbor");
    expect(promptFor({ ...s, place: "spisak" })).toBe(null);
    expect(promptFor({ ...s, place: null, inCart: 2 })).toBe(null);
  });
});
