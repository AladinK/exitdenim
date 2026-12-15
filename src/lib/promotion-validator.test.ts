import { describe, expect, it } from "vitest";
import {
  inBundleOffer,
  introInputError,
  introLastDay,
  pricePromotion,
  wheelPct,
} from "./promotion-validator";

const now = new Date("2026-12-15T12:00:00Z");
const created = "2026-12-14T10:00:00Z";

describe("PromotionValidator", () => {
  it("učešće u paketima", () => {
    expect(inBundleOffer({ retail: 5990 })).toBe(true);
    expect(inBundleOffer({ retail: 5990, bundle_offer: null })).toBe(true);
    expect(inBundleOffer({ retail: 5990, bundle_offer: false })).toBe(false);
    expect(inBundleOffer({ retail: 5990, active: false })).toBe(false);
    expect(inBundleOffer({ retail: 0 })).toBe(false);
  });
  it("točak: samo 5, 10 ili 15%", () => {
    expect([5, 10, 15].map(wheelPct)).toEqual([5, 10, 15]);
    expect(wheelPct(50)).toBe(0);
    expect(wheelPct(undefined)).toBe(0);
    expect(wheelPct("10")).toBe(10);
  });
  it("uvodna cena: oba polja ili nijedno", () => {
    expect(introInputError({ retail: 5990 }, now)).toBeNull();
    expect(introInputError({ retail: 5990, intro_regular_price: 8450 }, now)).toContain("i datum");
    expect(introInputError({ retail: 5990, intro_until: "2027-01-10" }, now)).toContain(
      "redovnu cenu",
    );
  });
  it("uvodna cena: redovna viša od sadašnje, datum u budućnosti, najduže 60 dana", () => {
    const ok = {
      retail: 5990,
      intro_regular_price: 8450,
      intro_until: "2027-01-31",
      created_at: created,
    };
    expect(introInputError(ok, now)).toBeNull();
    expect(introInputError({ ...ok, intro_regular_price: 5990 }, now)).toContain("viša");
    expect(introInputError({ ...ok, intro_until: "2026-12-14" }, now)).toContain("prošao");
    expect(introLastDay(created, now)).toBe("2027-02-12");
    expect(introInputError({ ...ok, intro_until: "2027-02-12" }, now)).toBeNull();
    expect(introInputError({ ...ok, intro_until: "2027-02-13" }, now)).toContain("12. 2. 2027.");
    expect(introInputError({ ...ok, on_sale: true }, now)).toContain("sniženju");
  });
  it("star model ne može dobiti uvodnu cenu", () => {
    expect(
      introInputError(
        {
          retail: 5990,
          intro_regular_price: 8450,
          intro_until: "2026-12-20",
          created_at: "2026-06-23T00:00:00Z",
        },
        now,
      ),
    ).toContain("najduže 60 dana");
  });
  it("šta se prikazuje uz cenu: sniženje, uvodna cena ili ništa", () => {
    expect(pricePromotion({ retail: 5990 }, now).kind).toBe("none");
    expect(
      pricePromotion({ retail: 5990, intro_regular_price: 8450, intro_until: "2027-01-31" }, now),
    ).toMatchObject({ kind: "intro", intro: { saved: 2460 } });
    expect(
      pricePromotion(
        {
          retail: 5990,
          on_sale: true,
          sale_reference_price: 8450,
          sale_started_at: "2026-12-14T00:00:00Z",
          intro_regular_price: 8450,
          intro_until: "2027-01-31",
        },
        now,
      ),
    ).toMatchObject({ kind: "sale", sale: { saved: 2460, pct: 29 } });
  });
});
