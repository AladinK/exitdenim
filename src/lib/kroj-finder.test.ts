import { describe, expect, it } from "vitest";
import { resolveProduct } from "./fit/resolve";
import type { SizeAdvice } from "./fit/types";
import {
  fitsForHim,
  fitsInStock,
  modelsForHim,
  noneFits,
  otherFeel,
  type DoneAdvice,
} from "./kroj-finder";
import type { ProductWithStock } from "./products.functions";

// Svi podaci su izmišljeni.
const advice = (part: Partial<SizeAdvice>): SizeAdvice => ({
  state: "ESTIMATE",
  size: "34",
  other: null,
  between: null,
  zones: null,
  reasons: [],
  noFit: null,
  verified: false,
  ...part,
});
const NO = advice({ state: "NO_FIT", size: null, noFit: "pojas-tesan" });
const results = [
  advice({}),
  advice({ size: "36" }),
  advice({ state: "NEEDS_MEASUREMENT", between: ["33", "34"] }),
  NO,
  advice({ size: null, noFit: "nema-mera" }),
];
const done = (part: Partial<DoneAdvice> = {}): DoneAdvice => ({
  ok: true,
  engine: "proba",
  measurements: 1,
  basis: "visina-tezina",
  conflict: false,
  results,
  byProduct: { a: 0, drugi: 1, granica: 2, ne: 3, bezmera: 4, rasprodat: 0 },
  fits: [
    { fit: "Relaxed", result: 0 },
    { fit: "Slim", result: 1 },
  ],
  ...part,
});
const p = (id: string, stock: Record<string, number>, extra = {}) =>
  ({
    id,
    fit: "Relaxed",
    category: "jeans",
    active: true,
    stock,
    ...extra,
  }) as unknown as ProductWithStock;
const all = [
  p("rasprodat", { "33": 2, "34": 0 }),
  p("drugi", { "34": 1, "36": 1 }),
  p("a", { "34": 1 }, { bestseller: 1 }),
  p("granica", { "34": 1 }),
  p("ne", { "34": 1 }),
  p("bezmera", { "34": 1 }),
  p("drugi-kroj", { "34": 1 }, { fit: "Slim" }),
];
const ids = (list: { product: ProductWithStock }[]) => list.map((m) => m.product.id);

describe("krojevi za kupca", () => {
  it("redosled je od motora, a krojeve koje nemamo ne nudi", () => {
    expect(fitsForHim(done(), ["Slim", "Relaxed"]).map((f) => f.fit)).toEqual(["Relaxed", "Slim"]);
    expect(fitsForHim(done(), ["Slim"]).map((f) => f.fit)).toEqual(["Slim"]);
    expect(fitsForHim(null, ["Slim"])).toEqual([]);
  });

  it("kad nijedan ne odgovara, nema kroja, ali ima pravi razlog", () => {
    const none = done({ fits: [], results: [results[4], NO] });
    expect(fitsForHim(none, ["Slim"])).toEqual([]);
    expect(noneFits(none)).toMatchObject({ state: "NO_FIT", noFit: "pojas-tesan" });
    expect(noneFits(done())).toBeNull();
    expect(noneFits(null)).toBeNull();
  });

  it("na stanju su samo aktivne farmerke", () => {
    expect(
      fitsInStock([
        p("1", { "34": 1 }),
        p("2", { "34": 0 }, { fit: "Slim" }),
        p("3", { "34": 1 }, { fit: "Bootcut", active: false }),
        p("4", { "34": 1 }, { fit: "Cropped", category: "chino" }),
      ]),
    ).toEqual(["Relaxed"]);
  });
});

describe("modeli za kupca", () => {
  const models = modelsForHim(all, "Relaxed", (x) => resolveProduct(done(), x));

  it("svaki model ima svoj broj, najprodavaniji je prvi", () => {
    expect(models.ready.map((m) => [m.product.id, m.size])).toEqual([
      ["a", "34"],
      ["drugi", "36"],
    ]);
  });

  it("rasprodat broj i broj na granici nisu „za tebe“", () => {
    expect(ids(models.out)).toEqual(["rasprodat"]);
    expect(models.out[0].advice.size).toBe("34");
    expect(ids(models.unsure)).toEqual(["granica"]);
  });

  it("model koji ne odgovara i model bez mera se ne prikazuju", () => {
    const shown = [...ids(models.ready), ...ids(models.unsure), ...ids(models.out)];
    expect(shown).not.toContain("ne");
    expect(shown).not.toContain("bezmera");
    expect(shown).not.toContain("drugi-kroj");
  });
});

it("„uže / komotnije“ menja samo želju", () => {
  expect(otherFeel({ size: "33", feel: "uze" })).toBe("uze");
  expect(otherFeel({ size: "36", feel: "komotnije" })).toBe("komotno");
});
