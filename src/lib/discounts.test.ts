import { describe, expect, it } from "vitest";
import {
  LEGACY_BUNDLE_CODE,
  bestDiscount,
  bundleCode,
  discountLabel,
  legacyBundleAmount,
  wheelAmount,
} from "./discounts";

const pairs = (n: number, price = 5990) => [{ price, quantity: n }];

describe("bestDiscount", () => {
  it("nema popusta za jedan par bez točka", () => {
    expect(bestDiscount(pairs(1), 0)).toMatchObject({ amount: 0, source: null, pct: 0 });
  });
  it("EXIT DUO i EXIT TRIO: cene koje je vlasnik zadao", () => {
    const duo = bestDiscount(pairs(2), 0);
    expect(duo).toMatchObject({ amount: 990, source: "bundle", pct: 0 });
    expect(2 * 5990 - duo.amount).toBe(10990);
    const trio = bestDiscount(pairs(3), 0);
    expect(trio.amount).toBe(2980);
    expect(3 * 5990 - trio.amount).toBe(14990);
    expect(bundleCode(duo.bundle)).toBe("EXIT DUO");
    expect(bundleCode(trio.bundle)).toBe("EXIT TRIO");
  });
  it("točak sreće za jedan par, zaokružen na 10 din", () => {
    expect(bestDiscount(pairs(1), 5)).toMatchObject({ amount: 300, source: "wheel", pct: 5 });
    expect(wheelAmount(5990, 15)).toBe(900);
  });
  it("ne sabira se: važi veći iznos, a pri jednakom paket", () => {
    // 2 para: paket 990; točak 5% = 600, 10% = 1.200, 15% = 1.800
    expect(bestDiscount(pairs(2), 5)).toMatchObject({ amount: 990, source: "bundle" });
    expect(bestDiscount(pairs(2), 10)).toMatchObject({ amount: 1200, source: "wheel", pct: 10 });
    expect(bestDiscount(pairs(2), 15)).toMatchObject({ amount: 1800, source: "wheel" });
    // 3 para: paket 2.980; točak 15% = 2.700
    expect(bestDiscount(pairs(3), 15)).toMatchObject({ amount: 2980, source: "bundle" });
    // isti iznos: 9.900 din × 10% = 990
    expect(bestDiscount([{ price: 4950, quantity: 2 }], 10).source).toBe("bundle");
  });
  it("paket se računa samo na modele koji učestvuju, točak na sve", () => {
    const lines = [
      { price: 5990, quantity: 1 },
      { price: 7500, quantity: 1, eligible: false },
    ];
    expect(bestDiscount(lines, 0)).toMatchObject({ amount: 0, source: null });
    expect(bestDiscount(lines, 10)).toMatchObject({ amount: 1350, source: "wheel" });
  });
  it("odbacuje procenat koji točak ne daje", () => {
    expect(bestDiscount(pairs(1), 50)).toMatchObject({ amount: 0, source: null });
  });
});

it("naziv popusta po kodu, i za stare porudžbine", () => {
  expect(discountLabel("EXIT DUO")).toBe("Paket EXIT DUO");
  expect(discountLabel("EXIT TRIO + EXIT DUO")).toBe("Paket EXIT TRIO + EXIT DUO");
  expect(discountLabel(LEGACY_BUNDLE_CODE)).toBe("Popust za 2+ komada");
  expect(discountLabel("TOCAK-10-AB12")).toBe("Točak sreće (TOCAK-10-AB12)");
  expect(discountLabel(null)).toBe("Popust");
});

it("staro pravilo za prelazni period: 10% od 2 komada", () => {
  expect(legacyBundleAmount(11980, 2)).toBe(1200);
  expect(legacyBundleAmount(5990, 1)).toBe(0);
  // Za 3 para paket je povoljniji od starog pravila, pa prelaz nikad ne povećava cenu.
  expect(bestDiscount([{ price: 5990, quantity: 3 }], 0).amount).toBeGreaterThan(
    legacyBundleAmount(17970, 3),
  );
});
