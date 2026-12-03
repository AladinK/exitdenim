import { describe, expect, it } from "vitest";
import { LANDING_PAGES } from "@/lib/landing-pages";
import {
  BETWEEN_SIZES,
  EXIT_SIZES,
  FIT_MAP,
  LEVIS_CHECKED,
  LEVIS_CHECKED_LABEL,
  LEVIS_LOWEST_SALE,
  LEVIS_PRICES,
  LEVIS_SEEN_RANGE,
  availableFitMap,
  comparisonQuestions,
  comparisonRows,
  exitFits,
  exitJeansRange,
} from "./levis-comparison";

const products: { category: string; fit: string; retail: string; stock: Record<string, number> }[] = [
  { category: "jeans", fit: "Slim", retail: "5990.00", stock: { "32": 3 } },
  { category: "jeans", fit: "Slim", retail: "6990.00", stock: { "32": 1 } },
  { category: "jeans", fit: "Regular Slim", retail: "5990.00", stock: { "33": 2 } },
  { category: "jeans", fit: "Bootcut", retail: "5990.00", stock: { "34": 0 } }, // rasprodato
  { category: "chino", fit: "Slim", retail: "4990.00", stock: { "32": 5 } }, // nije farmerka
  { category: "cargo", fit: "Cargo", retail: "7500.00", stock: { "32": 5 } },
];

describe("Levi's podaci", () => {
  it("datum provere je isti u oba oblika", () => {
    const [y, m, d] = LEVIS_CHECKED.split("-").map(Number);
    expect(LEVIS_CHECKED_LABEL).toBe(`${d}.\u00a0${m}.\u00a0${y}.`);
  });

  it("cene su opsezi unutar ukupnog opsega koji smo videli", () => {
    for (const p of LEVIS_PRICES) {
      expect(p.min).toBeLessThanOrEqual(p.max);
      expect(p.min).toBeGreaterThanOrEqual(LEVIS_SEEN_RANGE.min);
      expect(p.max).toBeLessThanOrEqual(LEVIS_SEEN_RANGE.max);
    }
    expect(LEVIS_LOWEST_SALE.price).toBeLessThan(LEVIS_SEEN_RANGE.min);
  });

  it("brojevi između EXIT brojeva vode samo na brojeve koje šijemo", () => {
    const sizes = new Set<string>(EXIT_SIZES);
    for (const row of BETWEEN_SIZES) {
      expect(sizes.has(row.levis.replace("W", ""))).toBe(false);
      expect(sizes.has(row.narrow)).toBe(true);
      for (const n of row.wide.split(" ili ")) expect(sizes.has(n)).toBe(true);
      // Uži kroj: prvi veći broj od Levi's broja.
      expect(Number(row.narrow)).toBe(Number(row.levis.slice(1)) + 1);
    }
  });

  it("svaki EXIT kroj iz mape vodi na postojeću stranicu kroja", () => {
    const paths = new Set(LANDING_PAGES.map((p) => p.path));
    for (const row of FIT_MAP) expect(paths.has(row.to)).toBe(true);
  });
});

describe("EXIT strana poređenja iz kataloga", () => {
  it("cene i krojevi dolaze samo od farmerki u prodaji", () => {
    expect(exitJeansRange(products)).toEqual({ min: 5990, max: 6990 });
    expect(exitFits(products)).toEqual(["Slim", "Regular Slim"]);
    expect(availableFitMap(products).map((r) => r.exit)).toEqual(["Slim", "Regular Slim"]);
  });

  it("tabela koristi katalog, a bez kataloga ne izmišlja cenu", () => {
    const rows = comparisonRows(products);
    expect(rows[0]).toMatchObject({ label: "Redovna cena", exit: "5.990–6.990 din" });
    expect(rows[0].levis).toContain("9.690–18.990 din");
    expect(rows[0].levis).toContain(LEVIS_CHECKED_LABEL);
    expect(rows.find((r) => r.label === "Izbor krojeva")?.exit).toBe("Slim, Regular Slim");

    const empty = comparisonRows([]);
    expect(empty[0].exit).toBe("Pogledajte u katalogu");
    expect(comparisonQuestions([]).find((q) => q.q.startsWith("Koliko koštaju EXIT"))?.a).not.toMatch(/\d\.\d{3} din/);
  });

  it("ne predstavlja EXIT kao kopiju ili repliku Levi's farmerki", () => {
    const text = [
      ...comparisonRows(products).flatMap((r) => [r.exit, r.levis]),
      ...comparisonQuestions(products).flatMap((q) => [q.q, q.a]),
      ...FIT_MAP.map((r) => r.why),
    ].join(" ");
    expect(text).not.toMatch(/replik|imitacij|isti kvalitet|isto kao levi/i);
    // „Kopija“ se pominje samo u pitanju koje to izričito poriče.
    const copy = comparisonQuestions(products).filter((q) => /kopij/i.test(q.q + q.a));
    expect(copy).toHaveLength(1);
    expect(copy[0].a.startsWith("Nije.")).toBe(true);
  });
});
