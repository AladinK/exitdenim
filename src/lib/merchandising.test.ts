import { describe, expect, it } from "vitest";
import { featured, fullPriceFirst, homePicks, isFullPrice, jeansFirst } from "./merchandising";

const now = new Date("2026-12-29T12:00:00Z");
const m = (id: string, retail: number, more = {}) => ({ id, retail, category: "jeans", fit: "Regular Slim", stock: { "32": 1, "34": 1 }, ...more });
const intro = { intro_regular_price: 8450, intro_until: "2027-02-12" };
const sale = { on_sale: true, sale_reference_price: 7500, sale_started_at: "2026-12-20T00:00:00Z" };

describe("redosled po punoj ceni", () => {
  it("promotivna cena i sniženje nisu puna cena", () => {
    expect(isFullPrice(m("a", 5990), now)).toBe(true);
    expect(isFullPrice(m("b", 5990, intro), now)).toBe(false);
    expect(isFullPrice(m("c", 5990, sale), now)).toBe(false);
  });

  it("puna cena ide prva, bez drugog mešanja", () => {
    const list = [m("p1", 5990, intro), m("a", 5990), m("p2", 5990, intro), m("b", 7500)];
    expect(fullPriceFirst(list, now).map((p) => p.id)).toEqual(["a", "b", "p1", "p2"]);
  });

  it("farmerke su uvek prve, bez drugog mešanja", () => {
    const list = [m("cargo", 7500, { category: "cargo" }), m("a", 5990), m("chino", 5990, { category: "chino" }), m("b", 5990)];
    expect(jeansFirst(list).map((p) => p.id)).toEqual(["a", "b", "cargo", "chino"]);
  });

  it("preporučeno: farmerke, puna cena, komotniji kroj", () => {
    const list = [m("cargo", 7500, { category: "cargo", fit: "Cargo" }), m("uski", 6990, { fit: "Slim" }), m("promo", 5990, intro), m("a", 5990)];
    expect(featured(list, now).map((p) => p.id)).toEqual(["a", "uski", "promo", "cargo"]);
  });

  it("početna: samo dostupne farmerke po punoj ceni, uski kroj na kraju", () => {
    const list = [
      m("cargo", 7500, { category: "cargo", fit: "Cargo" }),
      m("promo", 6990, intro),
      m("rasprodat", 6990, { stock: { "32": 0 } }),
      m("uski", 6990, { fit: "Slim" }),
      m("cropped", 6990, { fit: "Cropped" }),
      m("a", 5990),
      m("b", 5990, { bestseller: 1 }),
      m("c", 5990, { fit: "Slim" }),
    ];
    expect(homePicks(list, 4, now).map((p) => p.id)).toEqual(["b", "a", "cropped", "uski"]);
    expect(homePicks([], 4, now)).toEqual([]);
  });
});
