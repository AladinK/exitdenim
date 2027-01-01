import { describe, expect, it } from "vitest";
import { LANDING_PAGES, landingByPath, landingHasModels, landingItems } from "./landing-pages";

const products = [
  { fit: "Slim", category: "jeans" },
  { fit: "Relaxed", category: "jeans" },
  { fit: "Cargo", category: "jeans" },
  { fit: "Slim", category: "chino" },
];

describe("stranice kroja bez modela", () => {
  it("prepoznaje kroj koji trenutno nema nijedan model", () => {
    expect(landingHasModels(landingByPath("/cropped-farmerke"), products)).toBe(false);
    expect(landingHasModels(landingByPath("/regular-slim-farmerke"), products)).toBe(false);
  });
  it("broji modele po kroju i po kategoriji", () => {
    expect(landingHasModels(landingByPath("/slim-farmerke"), products)).toBe(true);
    expect(landingHasModels(landingByPath("/wide-flare"), products)).toBe(true);
    expect(landingHasModels(landingByPath("/cargo"), products)).toBe(true);
    expect(landingHasModels(landingByPath("/chino"), products)).toBe(true);
  });
  it("bez proizvoda nijedna stranica nema modele (landingHead tada gleda i stanje kataloga)", () => {
    expect(landingHasModels(landingByPath("/jeans"), [])).toBe(false);
  });
});

describe("cene u čestim pitanjima kategorija", () => {
  it("navodi sve tri cene, bez starih", () => {
    const answer = landingByPath("/jeans").faq.find((f) => f.q.startsWith("Koliko košta"))?.a ?? "";
    expect(answer).toContain("6.950 din");
    expect(answer).toContain("7.990 din");
    expect(answer).toContain("8.750 din");
    expect(JSON.stringify(LANDING_PAGES)).not.toMatch(/5\.990|6\.990|7\.500/);
  });
});

describe("stranice po pretrazi", () => {
  const jeans = (fit: string, color: string, description: string) => ({ category: "jeans", fit, color, description });
  it("„bez cepanja“ ne prikazuje oštećene modele ni modele bez opisa", () => {
    const page = landingByPath("/farmerke-bez-cepanja");
    expect(page.match(jeans("Slim", "Crna", "Crna, bez cepanja."))).toBe(true);
    expect(page.match(jeans("Slim", "Crna", "Slim kroj sa sitnim oštećenjima na butini."))).toBe(false);
    expect(page.match(jeans("Slim", "Siva", "Sa pohabanim detaljima."))).toBe(false);
    expect(page.match(jeans("Slim", "Siva", ""))).toBe(false);
  });
  it("„za jače butine“ nema Slim, a „za visoke“ nema Cropped", () => {
    expect(landingByPath("/farmerke-za-jace-butine").match(jeans("Slim", "Crna", "x"))).toBe(false);
    expect(landingByPath("/farmerke-za-visoke-muskarce").match(jeans("Cropped", "Crna", "x"))).toBe(false);
  });
  it("Slim ne ide prvi na stranicama po boji", () => {
    const items = landingItems(landingByPath("/crne-farmerke"), [jeans("Slim", "Crna", "x"), jeans("Regular Slim", "Crna", "x")]);
    expect(items.map((p) => p.fit)).toEqual(["Regular Slim", "Slim"]);
  });
  it("naslovi i opisi staju u rezultat pretrage i ne ponavljaju se", () => {
    for (const l of LANDING_PAGES) {
      expect(l.title.length, l.path).toBeLessThanOrEqual(66);
      expect(l.description.length, l.path).toBeLessThanOrEqual(160);
    }
    expect(new Set(LANDING_PAGES.map((l) => l.title)).size).toBe(LANDING_PAGES.length);
    expect(new Set(LANDING_PAGES.map((l) => l.h1)).size).toBe(LANDING_PAGES.length);
  });
});
