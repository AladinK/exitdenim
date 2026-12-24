import { describe, expect, it } from "vitest";
import { alternatesFor, euroHint, hreflangLinks, langOf } from "./intl";
import { FIT_LABEL, FIT_TEXT, LOOKS, intlDescription, intlFabric, intlName } from "./intl-products";
import { INTL_TEXT } from "./intl-text";

const model = {
  name: "Srednje plave farmerke Regular Slim EXIT E-1006",
  slug: "x",
  fit: "Regular Slim",
  color: "Srednje plava",
  category: "jeans",
  fabric: "98% pamuk, 2% elastin",
};

describe("engleska i nemačka prodavnica", () => {
  it("prepoznaje jezik po adresi", () => {
    expect([langOf("/en"), langOf("/de/shop"), langOf("/"), langOf("/dezen")]).toEqual(["en", "de", "sr", "sr"]);
  });

  it("jezičke veze su uzajamne i iste sa svake strane", () => {
    for (const p of ["/", "/en", "/de/", "/katalog", "/de/shop", "/proizvod/a", "/en/product/a", "/de/produkt/a", "/en/sizes-and-ordering", "/de/produktion"]) {
      const alt = alternatesFor(p)!;
      for (const other of [alt.sr, alt.en, alt.de]) if (other) expect(alternatesFor(other)).toEqual(alt);
      expect(hreflangLinks(p).map((l) => l.hrefLang)).toContain("x-default");
    }
    expect(hreflangLinks("/korpa")).toEqual([]);
  });

  it("prevodi model", () => {
    expect(intlName(model, "en")).toBe("Mid-blue Regular Slim jeans E-1006");
    expect(intlName(model, "de")).toBe("Mittelblaue Jeans E-1006, Regular Slim");
    expect(intlFabric(model, "de")).toBe("98 % Baumwolle, 2 % Elasthan");
    expect(intlDescription(model, "en")).toHaveLength(3);
    expect(Object.keys(FIT_TEXT).sort()).toEqual(Object.keys(FIT_LABEL).sort());
  });

  it("cene u tekstu odgovaraju kursu, a tekst nema srpskih slova", () => {
    const all = JSON.stringify([INTL_TEXT, LOOKS, FIT_TEXT]).replaceAll("Kovačevića", "");
    for (const rsd of [5990, 6990, 7500]) expect(all).toContain(`€${euroHint(rsd)}`);
    expect(all).not.toMatch(/[čćžšđ]/i);
  });
});
