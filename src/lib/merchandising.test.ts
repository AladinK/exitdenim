import { describe, expect, it } from "vitest";
import { fullPriceFirst, homePicks, isFullPrice } from "./merchandising";

const now = new Date("2026-12-29T12:00:00Z");
const m = (id: string, retail: number, more = {}) => ({ id, retail, stock: { "32": 1, "34": 1 }, ...more });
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

  it("početna: samo najviši cenovni rang, dostupno, od najskupljeg", () => {
    const list = [
      m("osnovni", 5990),
      m("promo", 6990, { ...intro }),
      m("rasprodat", 7500, { stock: { "32": 0 } }),
      m("a", 6990, { stock: { "32": 1 } }),
      m("b", 6990),
      m("c", 7500),
      m("d", 6990, { bestseller: 1 }),
    ];
    expect(homePicks(list, 4, now).map((p) => p.id)).toEqual(["c", "d", "b", "a"]);
  });

  it("premalo skupljih modela: svi po punoj ceni; prazan katalog ne puca", () => {
    expect(homePicks([m("a", 5990), m("b", 7500)], 4, now).map((p) => p.id)).toEqual(["b", "a"]);
    expect(homePicks([], 4, now)).toEqual([]);
  });
});
