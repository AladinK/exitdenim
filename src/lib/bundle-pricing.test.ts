import { describe, expect, it } from "vitest";
import {
  BUNDLE_BASE_TOTALS,
  bundleForLines,
  bundleOptions,
  bundlePlan,
  bundleSentence,
  bundleShort,
} from "./bundle-pricing";

describe("bundlePlan", () => {
  it("jedan par nema paket", () => {
    expect(bundlePlan(1)).toMatchObject({ saving: 0, label: null, singles: 1 });
    expect(bundlePlan(0).saving).toBe(0);
    expect(bundlePlan(-3).saving).toBe(0);
    expect(bundlePlan(Number.NaN).saving).toBe(0);
  });
  it("DUO i TRIO", () => {
    expect(bundlePlan(2)).toMatchObject({
      duos: 1,
      trios: 0,
      singles: 0,
      saving: 990,
      label: "EXIT DUO",
    });
    expect(bundlePlan(3)).toMatchObject({
      duos: 0,
      trios: 1,
      singles: 0,
      saving: 2980,
      label: "EXIT TRIO",
    });
  });
  it("više od tri para: što više TRIO paketa, pa DUO", () => {
    expect(bundlePlan(4)).toMatchObject({
      trios: 1,
      duos: 0,
      singles: 1,
      saving: 2980,
      label: "EXIT TRIO",
    });
    expect(bundlePlan(5)).toMatchObject({
      trios: 1,
      duos: 1,
      singles: 0,
      saving: 3970,
      label: "EXIT TRIO + EXIT DUO",
    });
    expect(bundlePlan(6)).toMatchObject({
      trios: 2,
      duos: 0,
      saving: 5960,
      label: "2 × EXIT TRIO",
    });
    expect(bundlePlan(8)).toMatchObject({
      trios: 2,
      duos: 1,
      saving: 6950,
      label: "2 × EXIT TRIO + EXIT DUO",
    });
  });
  it("raspored je uvek najpovoljniji za kupca", () => {
    // Svaka podela n parova na TRIO, DUO i pojedinačne: nijedna ne štedi više.
    for (let n = 0; n <= 20; n++) {
      let best = 0;
      for (let t = 0; 3 * t <= n; t++)
        for (let d = 0; 3 * t + 2 * d <= n; d++) best = Math.max(best, t * 2980 + d * 990);
      expect(bundlePlan(n).saving).toBe(best);
    }
  });
  it("više pari nikad ne košta manje ukupno, niti više po paru", () => {
    let previousTotal = 0;
    for (let n = 1; n <= 12; n++) {
      const total = n * 5990 - bundlePlan(n).saving;
      expect(total).toBeGreaterThan(previousTotal);
      expect(total / n).toBeLessThanOrEqual(5990);
      previousTotal = total;
    }
  });
});

describe("bundleForLines", () => {
  it("broji količine i različite modele zajedno", () => {
    expect(
      bundleForLines([
        { price: 5990, quantity: 1 },
        { price: 6990, quantity: 1 },
        { price: 7500, quantity: 1 },
      ]),
    ).toMatchObject({ pairs: 3, saving: 2980 });
    expect(bundleForLines([{ price: 5990, quantity: 2 }]).label).toBe("EXIT DUO");
  });
  it("modeli isključeni iz ponude se ne broje", () => {
    expect(
      bundleForLines([
        { price: 5990, quantity: 1 },
        { price: 5990, quantity: 1, eligible: false },
      ]),
    ).toMatchObject({ pairs: 1, saving: 0 });
  });
  it("neispravne stavke se preskaču", () => {
    expect(
      bundleForLines([
        { price: 0, quantity: 2 },
        { price: 5990, quantity: 0 },
      ]).saving,
    ).toBe(0);
  });
});

describe("bundleOptions", () => {
  it("cene koje je vlasnik zadao za par od 5.990 din", () => {
    const [single, duo, trio] = bundleOptions(5990);
    expect(single).toMatchObject({ key: "single", total: 5990, saving: 0, step: 5990 });
    expect(duo).toMatchObject({
      key: "duo",
      name: "EXIT DUO",
      total: 10990,
      saving: 990,
      step: 5000,
      perPair: 5495,
    });
    expect(trio).toMatchObject({
      key: "trio",
      name: "EXIT TRIO",
      total: 14990,
      saving: 2980,
      step: 4000,
      perPair: 4997,
    });
    expect(BUNDLE_BASE_TOTALS).toEqual({ duo: 10990, trio: 14990 });
  });
  it("ista ušteda i za skuplji model", () => {
    const [, duo, trio] = bundleOptions(7500);
    expect(duo).toMatchObject({ total: 14010, saving: 990 });
    expect(trio).toMatchObject({ total: 19520, saving: 2980 });
  });
});

it("tekstovi nose iznose iz pravila", () => {
  expect(bundleSentence()).toContain("990 din manje");
  expect(bundleSentence()).toContain("10.990 din, odnosno 14.990 din");
  expect(bundleShort()).toBe("2 para po izboru 990 din manje, 3 para 2.980 din manje");
});
