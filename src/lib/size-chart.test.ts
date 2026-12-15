import { describe, expect, it } from "vitest";
import { SIZE_STEPS } from "./size-calc";
import {
  MEASURES,
  chartFits,
  chartFor,
  chartTable,
  inseamsFor,
  measureFor,
  measuresLine,
  numberCm,
  shownValue,
} from "./size-chart";

describe("tabele mera: ispravnost prepisa sa lista", () => {
  it("postoji tabela za Cropped", () => {
    expect(chartFits()).toContain("Cropped");
    expect(chartFor("Cropped")?.sizes).toEqual(["30", "31", "32", "33", "34", "36", "38", "40"]);
    expect(chartFor("constructor")).toBeNull();
    expect(chartFor(null)).toBeNull();
  });

  for (const fit of chartFits()) {
    const chart = chartFor(fit)!;

    it(`${fit}: svaka mera ima vrednost za svaki broj`, () => {
      expect(new Set(chart.sizes).size).toBe(chart.sizes.length);
      for (const [key, values] of Object.entries(chart.values)) {
        expect(values, key).toHaveLength(chart.sizes.length);
        expect(values!.every((v) => Number.isFinite(v) && v > 0), key).toBe(true);
      }
    });

    it(`${fit}: mere ne opadaju kad broj raste`, () => {
      for (const [key, values] of Object.entries(chart.values)) {
        values!.forEach((v, i) => {
          if (i > 0) expect(v, `${key} u broju ${chart.sizes[i]}`).toBeGreaterThanOrEqual(values![i - 1]);
        });
      }
    });

    it(`${fit}: struk prati broj u inčima (polovina obima, korak 1,27 cm po inču)`, () => {
      const belt = chart.values.belt!;
      chart.sizes.forEach((size, i) => {
        // Cela farmerka je oko 2 cm šira od broja u inčima.
        const ease = belt[i] * 2 - Number(size) * 2.54;
        expect(ease, `struk u broju ${size}`).toBeGreaterThan(0.5);
        expect(ease, `struk u broju ${size}`).toBeLessThan(4);
        if (i > 0) {
          const inches = Number(size) - Number(chart.sizes[i - 1]);
          expect(Math.abs((belt[i] - belt[i - 1]) / inches - 1.27), `korak do ${size}`).toBeLessThan(0.1);
        }
      });
    });

    it(`${fit}: dužina nogavice je u dozvoljenom rasponu`, () => {
      for (const v of chart.values.inseam ?? []) {
        expect(v).toBeGreaterThanOrEqual(50);
        expect(v).toBeLessThanOrEqual(120);
      }
    });

    it(`${fit}: svaki broj koji prodajemo ima sve prikazane mere`, () => {
      const table = chartTable(fit, SIZE_STEPS)!;
      expect(table.rows.map((r) => r.size)).toEqual(SIZE_STEPS);
      for (const row of table.rows) expect(row.cells.every((v) => v != null)).toBe(true);
    });
  }

  it("Cropped: vrednosti sa slike su na svom mestu", () => {
    const c = chartFor("Cropped")!;
    expect(c.values.belt).toEqual([39.2, 40.4, 41.7, 42.9, 44.2, 46.7, 49.2, 51.7]);
    expect(c.values.hip).toEqual([48, 49.25, 50.5, 51.7, 53, 55.5, 58, 60.5]);
    expect(c.values.thigh).toEqual([28.6, 29.3, 30, 30.7, 31.4, 32.8, 34.2, 35.6]);
    expect(c.values.knee).toEqual([18, 18.5, 19, 19.5, 20, 20.8, 21.6, 22.4]);
    expect(c.values.hem).toEqual([13.7, 14.1, 14.5, 15.9, 16.3, 17.1, 17.9, 18.7]);
    expect(c.values.frontRise).toEqual([18.5, 19, 19.5, 20, 20.5, 21.2, 21.9, 22.6]);
    expect(c.values.backRise).toEqual([33, 33.5, 34, 34.5, 35, 35.9, 36.8, 37.7]);
    expect(c.values.inseam).toEqual([70, 70, 70, 70, 72, 72, 74, 74]);
    expect(c.values.beltHeight).toEqual([4, 4, 4, 4, 4, 4, 4, 4]);
  });
});

describe("mere za kupca", () => {
  it("obimi su dvostruka mera sa lista, dužine su kao na listu", () => {
    expect(shownValue("belt", 41.7)).toBe(83.4);
    expect(shownValue("hip", 49.25)).toBe(98.5);
    expect(shownValue("thigh", 28.6)).toBe(57.2);
    expect(shownValue("inseam", 72)).toBe(72);
    expect(measureFor("Cropped", "belt", "32")).toBe(83.4);
    expect(measureFor("Cropped", "inseam", "34")).toBe(72);
    expect(measureFor("Cropped", "belt", "99")).toBeNull();
    expect(measureFor("Slim", "belt", "32")).toBeNull();
    expect(measureFor(undefined, "belt", "32")).toBeNull();
  });

  it("zapis sa zarezom", () => {
    expect(numberCm(98.5)).toBe("98,5");
    expect(numberCm(106)).toBe("106");
  });

  it("tabela Cropped: brojevi koje prodajemo, mere koje se prikazuju", () => {
    const t = chartTable("Cropped", SIZE_STEPS)!;
    expect(t.columns.map((c) => c.key)).toEqual(["belt", "hip", "thigh", "knee", "hem", "inseam"]);
    expect(t.columns.every((c) => MEASURES[c.key].show)).toBe(true);
    expect(t.rows.find((r) => r.size === "31")!.cells).toEqual([80.8, 98.5, 58.6, 37, 28.2, 70]);
    expect(t.rows.find((r) => r.size === "34")!.cells).toEqual([88.4, 106, 62.8, 40, 32.6, 72]);
    expect(t.rows.find((r) => r.size === "40")!.cells).toEqual([103.4, 121, 71.2, 44.8, 37.4, 74]);
  });

  it("tabela ima samo brojeve koje model ima: 30 sa liste se ne prodaje", () => {
    expect(chartFor("Cropped")!.sizes).toContain("30");
    expect(chartTable("Cropped", SIZE_STEPS)!.rows.map((r) => r.size)).not.toContain("30");
    expect(chartTable("Cropped", ["31", "32"])!.rows.map((r) => r.size)).toEqual(["31", "32"]);
    expect(chartTable("Cropped", ["32", "32", "50"])!.rows.map((r) => r.size)).toEqual(["32"]);
    expect(chartTable("Cropped", ["50"])).toBeNull();
  });

  it("kroj bez lista nema tabelu", () => {
    expect(chartTable("Slim", SIZE_STEPS)).toBeNull();
    expect(chartTable("Regular Slim", SIZE_STEPS)).toBeNull();
    expect(chartTable(null, SIZE_STEPS)).toBeNull();
  });

  it("red mera za savetnik ide bez dužine", () => {
    expect(measuresLine("Cropped", "34")).toBe("struk 88,4 · kukovi 106 · butina 62,8 · koleno 40 · donji obim 32,6");
    expect(measuresLine("Cropped", "99")).toBeNull();
    expect(measuresLine("Slim", "34")).toBeNull();
  });
});

describe("dužina nogavice modela", () => {
  const sizes = SIZE_STEPS;

  it("Cropped bez unosa u adminu uzima dužine sa liste", () => {
    expect(inseamsFor({ fit: "Cropped", sizes, inseam_cm: null })).toEqual({
      "31": 70,
      "32": 70,
      "33": 70,
      "34": 72,
      "36": 72,
      "38": 74,
      "40": 74,
    });
  });

  it("unos vlasnika u adminu ima prednost, ostali brojevi idu sa liste", () => {
    const own = inseamsFor({ fit: "Cropped", sizes, inseam_cm: { "32": 84 } })!;
    expect(own["32"]).toBe(84);
    expect(own["34"]).toBe(72);
  });

  it("neispravan unos se preskače", () => {
    expect(inseamsFor({ fit: "Cropped", sizes, inseam_cm: { "32": 10 } })!["32"]).toBe(70);
    expect(inseamsFor({ fit: "Slim", sizes, inseam_cm: { "32": 10 } })).toBeNull();
  });

  it("kroj bez liste: samo unos vlasnika, a bez njega ništa", () => {
    expect(inseamsFor({ fit: "Slim", sizes, inseam_cm: { "32": 86 } })).toEqual({ "32": 86 });
    expect(inseamsFor({ fit: "Slim", sizes, inseam_cm: null })).toBeNull();
    expect(inseamsFor({ fit: "Regular Slim", sizes, inseam_cm: {} })).toBeNull();
  });

  it("uzima samo brojeve koje model ima", () => {
    expect(inseamsFor({ fit: "Cropped", sizes: ["32", "34"], inseam_cm: null })).toEqual({ "32": 70, "34": 72 });
  });
});
