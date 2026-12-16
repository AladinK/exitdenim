import { describe, expect, it } from "vitest";
import { landingByPath, landingHasModels } from "./landing-pages";

const products = [
  { fit: "Slim", category: "jeans" },
  { fit: "Relaxed", category: "jeans" },
  { fit: "Cargo", category: "jeans" },
  { fit: "Slim", category: "chino" },
];

describe("stranice kroja bez modela", () => {
  it("prepoznaje kroj koji trenutno nema nijedan model", () => {
    expect(landingHasModels(landingByPath("/flare-farmerke"), products)).toBe(false);
    expect(landingHasModels(landingByPath("/bootcut-farmerke"), products)).toBe(false);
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
  it("ne kaže da sve farmerke koštaju 5.990 din", () => {
    const answer = landingByPath("/jeans").faq.find((f) => f.q.startsWith("Koliko košta"))?.a ?? "";
    expect(answer).toContain("6.990 din");
    expect(answer).not.toContain("Farmerke i chino koštaju 5.990");
  });
});
