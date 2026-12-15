import { describe, expect, it } from "vitest";
import { fold, matchesQuery } from "./search";

const relaxed = {
  name: "Regular ravna nogavica EXIT E-4005",
  sku: "E-4005",
  fabric: "98% pamuk, 2% elastin",
  color: "Plava",
  fit: "Relaxed",
  category: "jeans",
  stock: { "32": 1, "34": 0 },
};
const black = {
  name: "Crne Slim farmerke EXIT E-2027",
  sku: "E-2027",
  fabric: "98% pamuk, 2% elastin",
  color: "Crna",
  fit: "Slim",
  category: "jeans",
  stock: { "34": 1 },
};
const cargo = {
  name: "EX-301 Cargo Black",
  sku: "EX-301",
  fabric: "100% Cotton Twill",
  color: "Crna",
  fit: "Cargo",
  category: "cargo",
  stock: { "32": 1 },
};

describe("pretraga kataloga", () => {
  it("skida kvačice", () => {
    expect(fold("Džeparke Čvrste Ćošak Šav Đon")).toBe("dzeparke cvrste cosak sav djon");
  });

  it("nalazi kroj, i kad ga nema u nazivu", () => {
    expect(matchesQuery(relaxed, "relaxed")).toBe(true);
    expect(matchesQuery(relaxed, "Relaxed")).toBe(true);
    expect(matchesQuery(black, "relaxed")).toBe(false);
  });

  it("nalazi boju u raznim oblicima", () => {
    expect(matchesQuery(black, "crne")).toBe(true);
    expect(matchesQuery(black, "crna")).toBe(true);
    expect(matchesQuery(relaxed, "plave farmerke")).toBe(true);
    expect(matchesQuery(relaxed, "crne")).toBe(false);
  });

  it("srpske reči za kategorije, sa kvačicama i bez", () => {
    expect(matchesQuery(cargo, "džeparke")).toBe(true);
    expect(matchesQuery(cargo, "dzeparke")).toBe(true);
    expect(matchesQuery(relaxed, "farmerice")).toBe(true);
    expect(matchesQuery(cargo, "farmerke")).toBe(false);
  });

  it("broj znači veličinu na stanju, šifra se nalazi", () => {
    expect(matchesQuery(relaxed, "32")).toBe(true);
    expect(matchesQuery(relaxed, "34")).toBe(false);
    expect(matchesQuery(black, "crne slim 34")).toBe(true);
    expect(matchesQuery(relaxed, "4005")).toBe(true);
    expect(matchesQuery(relaxed, "e-4005")).toBe(true);
  });

  it("nepoznata reč ne nalazi ništa", () => {
    expect(matchesQuery(relaxed, "košulja")).toBe(false);
    expect(matchesQuery(relaxed, "   ")).toBe(true);
  });
});
