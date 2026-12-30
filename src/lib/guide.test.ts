import { describe, expect, it } from "vitest";
import type { ProductAdvice } from "@/lib/fit/types";
import { FIT_SLUGS, fitSlug, guideModels, guideStep, nextPair, readGuide } from "@/lib/guide";
import { COMFORT_FIRST } from "@/lib/merchandising";
import type { ProductWithStock } from "@/lib/products.functions";

const p = (slug: string, fit: string, stock: Record<string, number>, category = "jeans") =>
  ({
    id: slug,
    slug,
    name: slug,
    fit,
    stock,
    category,
    retail: 5990,
    active: true,
  }) as unknown as ProductWithStock;
const all = [
  p("a", "Relaxed", { "32": 1, "34": 0 }),
  p("b", "Relaxed", { "34": 1 }),
  p("c", "Bootcut", { "34": 1 }),
  p("d", "Relaxed", { "34": 0 }),
  p("e", "Slim", { "34": 1 }, "chino"),
];

describe("vođena kupovina", () => {
  it("svaki kroj ima svoju reč u adresi", () => {
    for (const fit of COMFORT_FIRST) expect(FIT_SLUGS[fitSlug(fit)!]).toBe(fit);
  });
  it("kroj, pa model, pa broj, pa narudžba", () => {
    expect(guideStep({}, all).step).toBe("kroj");
    expect(guideStep({ mere: true }, all).step).toBe("mere");
    expect(guideStep({ kroj: "regular" }, all).step).toBe("model");
    expect(guideStep({ kroj: "regular", model: "a" }, all).step).toBe("broj");
    expect(guideStep({ kroj: "regular", model: "a", broj: 32 }, all)).toMatchObject({
      step: "narudzba",
      size: "32",
    });
  });
  it("rasprodat broj ili model vraća na izbor", () => {
    expect(guideStep({ kroj: "regular", model: "a", broj: 34 }, all).step).toBe("broj");
    expect(guideStep({ kroj: "regular", model: "d" }, all).step).toBe("model");
    expect(guideStep({ kroj: "regular", model: "nema" }, all).step).toBe("model");
  });
  it("samo farmerke tog kroja, na stanju; kad ih je malo, i slične", () => {
    const { own, similar } = guideModels(all, "Relaxed");
    expect(own.map((m) => m.slug).sort()).toEqual(["a", "b"]);
    expect(similar.map((m) => m.slug)).toEqual(["c"]);
    expect(guideModels(all, "Relaxed", 34).own.map((m) => m.slug)).toEqual(["b"]);
  });
  it("ručno izabran broj ne suzi modele drugog kroja", () => {
    const { similar } = guideModels([...all, p("f", "Bootcut", { "32": 1 })], "Relaxed", 34);
    expect(similar.map((m) => m.slug).sort()).toEqual(["c", "f"]);
  });
  it("sa preporukom prvo idu modeli koje ima u njegovom broju, pa ostali", () => {
    const state: Record<string, ProductAdvice["state"]> = { a: "NO_FIT", b: "OUT_OF_STOCK" };
    const models = [...all, p("g", "Relaxed", { "33": 1 })];
    const adviceFor = (m: ProductWithStock) =>
      ({ state: state[m.id] ?? "ESTIMATE" }) as ProductAdvice;
    const { own } = guideModels(models, "Relaxed", undefined, adviceFor);
    expect(own.map((m) => m.slug)).toEqual(["g", "b", "a"]);
  });
  it("drugi par: broj prvog se prenosi samo kad mere nisu poznate, i samo u istom kroju", () => {
    const first = { kroj: "regular", model: "a", broj: 32 };
    expect(nextPair(first, "32", true)).toEqual({ kroj: "regular", broj: undefined, jos: true });
    expect(nextPair(first, "32", false)).toEqual({ kroj: "regular", broj: 32, jos: true });
  });
  it("adresa iz oglasa", () => {
    expect(readGuide({ kroj: "regular", broj: 34 })).toMatchObject({ kroj: "regular", broj: 34 });
    expect(readGuide({ kroj: "xyz", broj: "abc" })).toMatchObject({
      kroj: undefined,
      broj: undefined,
    });
  });
});
