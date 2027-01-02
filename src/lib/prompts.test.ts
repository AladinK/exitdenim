import { describe, expect, it } from "vitest";
import {
  candidates,
  GAP_MS,
  placeOf,
  promptAllowed,
  VISIT_MS,
  type Shopper,
  type Visit,
} from "@/lib/prompts";

const now = Date.parse("2027-01-01T12:00:00Z");
const HOUR = 3600_000;
const fresh: Visit = { last: 0, kinds: [] };

describe("prozori koji se sami otvaraju", () => {
  it("drže razmak, ne ponavljaju se i staju posle četiri", () => {
    const last = now - GAP_MS;
    expect(promptAllowed("korpa", fresh, {}, now)).toBe(true);
    expect(promptAllowed("broj", { last: last + 1, kinds: ["popust"] }, {}, now)).toBe(false);
    expect(promptAllowed("broj", { last, kinds: ["popust"] }, {}, now)).toBe(true);
    expect(promptAllowed("korpa", { last, kinds: ["korpa"] }, {}, now)).toBe(false);
    const four: Visit = { last, kinds: ["popust", "broj", "korpa", "izbor"] };
    expect(promptAllowed("podseti", four, {}, now)).toBe(false);
    expect(promptAllowed("kasa", four, {}, now)).toBe(true);
  });
  it("posle pola sata je nova poseta i kad kartica ostane otvorena", () => {
    const old: Visit = { last: now - VISIT_MS - 1, kinds: ["popust", "broj", "korpa", "izbor"] };
    expect(promptAllowed("popust", old, {}, now)).toBe(true);
  });
  it("odmaraju i u sledećoj poseti", () => {
    expect(promptAllowed("korpa", fresh, { korpa: now - 3 * HOUR }, now)).toBe(false);
    expect(promptAllowed("korpa", fresh, { korpa: now - 4 * HOUR }, now)).toBe(true);
    expect(promptAllowed("izbor", fresh, { izbor: now - 23 * HOUR }, now)).toBe(false);
  });
  it("znaju na kojoj su strani", () => {
    const where = {
      spisak: ["/", "/katalog", "/jeans", "/crne-farmerke", "/farmerke-za-jace-butine"],
      model: ["/proizvod/e-2020"],
      tekst: ["/muske-farmerke-bijeljina", "/vodic-za-farmerke", "/vodic-za-farmerke/x", "/exit-ili-levis", "/kontakt"],
      korpa: ["/korpa"],
      radnje: ["/prodajna-mesta"],
      partner: ["/postani-partner", "/private-label"],
      strani: ["/en", "/de/shop", "/en/product/x", "/de/produkt/x"],
    };
    for (const [place, paths] of Object.entries(where))
      for (const p of paths) expect([p, placeOf(p)]).toEqual([p, place]);
    for (const p of ["/kasa", "/izaberi", "/porudzbina/1", "/admin", "/auth", "/radnja/x", "/privatnost",
      "/uslovi-kupovine", "/en/private-label", "/en/manufacturing", "/reset-password"])
      expect([p, placeOf(p)]).toEqual([p, null]);
  });
  it("nude ono što kupcu fali, popust prvi", () => {
    const s: Shopper = {
      place: "model",
      inCart: 0,
      hasPromo: false,
      guest: false,
      canOffer: true,
      knowsSize: false,
      sawModel: true,
    };
    const kinds = (x: Partial<Shopper>) => candidates({ ...s, ...x }).map(([k]) => k);
    expect(kinds({})).toEqual(["popust", "broj"]);
    expect(kinds({ canOffer: false, knowsSize: true })).toEqual([]);
    expect(kinds({ hasPromo: true, knowsSize: true })).toEqual(["podseti"]);
    expect(kinds({ inCart: 1 })).toEqual(["popust", "korpa"]);
    expect(kinds({ inCart: 1, hasPromo: true })).toEqual(["korpa"]);
    expect(kinds({ place: "korpa", inCart: 2, canOffer: false })).toEqual(["korpa"]);
    expect(kinds({ place: "spisak", sawModel: false })).toEqual(["popust", "izbor"]);
    expect(kinds({ place: "tekst" })).toEqual(["popust"]);
    expect(kinds({ guest: true })).toEqual(["popust", "broj", "nalog"]);
    expect(kinds({ guest: true, place: "korpa", inCart: 1 })).toEqual(["popust", "nalog", "korpa"]);
    expect(kinds({ inCart: 1, hasPromo: true, guest: true })).toEqual(["korpa", "nalog"]);
  });
  it("popust za kupce se ne nudi buticima, na stranim jezicima i kod prodajnih mesta", () => {
    for (const place of ["partner", "strani", "radnje", null] as const)
      expect(
        candidates({ place, inCart: 0, hasPromo: false, guest: true, canOffer: true, knowsSize: false, sawModel: false })
          .map(([k]) => k),
      ).not.toContain("popust");
  });
});
