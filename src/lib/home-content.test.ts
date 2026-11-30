import { describe, expect, it } from "vitest";
import {
  categorySummary,
  fitSummary,
  homeFaqSchema,
  homeQuestions,
  minPrice,
  models,
  soldOut,
} from "./home-content";
import { PLACE_COUNT } from "./prodajna-mesta";

type Item = {
  category: string;
  fit: string;
  retail: number | string;
  stock: Record<string, number>;
};

const catalog: Item[] = [
  { category: "jeans", fit: "Slim", retail: 5990, stock: { "32": 2 } },
  { category: "jeans", fit: "Slim", retail: 6990, stock: { "32": 0, "34": 0 } },
  { category: "jeans", fit: "Relaxed", retail: "5990.00", stock: {} },
  { category: "chino", fit: "Slim", retail: 5990, stock: { "33": 1 } },
  { category: "cargo", fit: "Cargo", retail: 7500, stock: { "34": 3 } },
];

describe("home content", () => {
  it("counts models in Serbian", () => {
    expect(models(1)).toBe("1 model");
    expect(models(3)).toBe("3 modela");
    expect(models(11)).toBe("11 modela");
    expect(models(16)).toBe("16 modela");
    expect(models(21)).toBe("21 model");
  });

  it("reads prices per kind from the catalog", () => {
    expect(minPrice(catalog)).toBe(5990);
    expect(minPrice(catalog, "cargo")).toBe(7500);
    expect(minPrice([])).toBeNull();
  });

  it("treats a model as sold out only when its listed sizes are all empty", () => {
    expect(soldOut(catalog[1])).toBe(true);
    expect(soldOut(catalog[0])).toBe(false);
    expect(soldOut(catalog[2])).toBe(false);
  });

  it("summarises categories and only the fits on sale", () => {
    expect(categorySummary(catalog).map((c) => [c.name, c.count, c.from])).toEqual([
      ["Farmerke", 3, 5990],
      ["Chino", 1, 5990],
      ["Džeparke", 1, 7500],
    ]);
    const fits = fitSummary(catalog);
    expect(fits.map((f) => [f.fit, f.to, f.count])).toEqual([
      ["Slim", "/slim-farmerke", 2],
      ["Relaxed", "/relaxed-farmerke", 1],
    ]);
    expect(fits[0].text.endsWith(".")).toBe(true);
  });

  it("answers with live prices and the confirmed facts, and marks the same questions up", () => {
    const questions = homeQuestions(catalog);
    const price = questions.find((q) => q.q.startsWith("Koliko"));
    expect(price?.a).toContain("farmerke od 5.990 din");
    expect(price?.a).toContain("džeparke (cargo) od 7.500 din");
    expect(questions.find((q) => q.q.includes("u radnji"))?.a).toContain(`${PLACE_COUNT} gradova`);
    expect(homeQuestions([]).some((q) => q.q.startsWith("Koliko"))).toBe(false);

    const schema = homeFaqSchema(questions);
    expect(schema["@type"]).toBe("FAQPage");
    expect(schema.mainEntity).toHaveLength(questions.length);
    expect(schema.mainEntity[0].acceptedAnswer.text).toBe(questions[0].a);
  });
});
