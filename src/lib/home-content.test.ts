import { describe, expect, it } from "vitest";
import { fitSummary, homeFaqSchema, homeQuestions, minPrice, soldOut } from "./home-content";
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

  it("links only the jeans fits on sale, with the landing page labels", () => {
    expect(fitSummary(catalog).map((f) => [f.label, f.to, f.count])).toEqual([
      ["Slim farmerke", "/slim-farmerke", 2],
      ["Relaxed farmerke", "/relaxed-farmerke", 1],
    ]);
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
