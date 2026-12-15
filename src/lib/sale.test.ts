import { describe, expect, it } from "vitest";
import {
  MIN_PRICE,
  priceFloorError,
  BUNDLE_BADGE,
  bundleExample,
  fewSizesLeft,
  isNew,
  productBadge,
  saleInfo,
  SALE_MAX_DAYS,
} from "./sale";

const now = new Date("2026-12-15T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

describe("saleInfo", () => {
  it("prikazuje samo stvarno sniženje sa upisanom prethodnom cenom", () => {
    const sale = saleInfo(
      { retail: 4190, on_sale: true, sale_reference_price: 5990, sale_started_at: daysAgo(3) },
      now,
    );
    expect(sale).toEqual({ price: 4190, reference: 5990, pct: 30, saved: 1800 });
  });

  it("procenat zaokružuje na niže (nikad veći od stvarnog)", () => {
    // 1 − 5490/5990 = 8,35 % → 8 %
    expect(
      saleInfo(
        { retail: 5490, on_sale: true, sale_reference_price: 5990, sale_started_at: daysAgo(1) },
        now,
      )?.pct,
    ).toBe(8);
  });

  it("bez oznake, bez prethodne cene ili bez početka nema sniženja", () => {
    expect(
      saleInfo(
        { retail: 4190, on_sale: false, sale_reference_price: 5990, sale_started_at: daysAgo(1) },
        now,
      ),
    ).toBeNull();
    expect(
      saleInfo(
        { retail: 4190, on_sale: true, sale_reference_price: null, sale_started_at: daysAgo(1) },
        now,
      ),
    ).toBeNull();
    expect(
      saleInfo(
        { retail: 4190, on_sale: true, sale_reference_price: 5990, sale_started_at: null },
        now,
      ),
    ).toBeNull();
  });

  it("stara Lovable oznaka (samo on_sale) ne pravi lažno sniženje", () => {
    expect(saleInfo({ retail: 5990, on_sale: true }, now)).toBeNull();
  });

  it("prethodna cena mora biti viša od sadašnje", () => {
    expect(
      saleInfo(
        { retail: 5990, on_sale: true, sale_reference_price: 5990, sale_started_at: daysAgo(1) },
        now,
      ),
    ).toBeNull();
    expect(
      saleInfo(
        { retail: 6990, on_sale: true, sale_reference_price: 5990, sale_started_at: daysAgo(1) },
        now,
      ),
    ).toBeNull();
  });

  it(`gasi se posle ${SALE_MAX_DAYS} dana`, () => {
    const base = { retail: 4190, on_sale: true, sale_reference_price: "5990.00" };
    expect(saleInfo({ ...base, sale_started_at: daysAgo(SALE_MAX_DAYS - 1) }, now)?.pct).toBe(30);
    expect(saleInfo({ ...base, sale_started_at: daysAgo(SALE_MAX_DAYS + 1) }, now)).toBeNull();
  });
});

describe("productBadge", () => {
  const old = daysAgo(90);
  it("rasprodat model nema ponudu", () => {
    expect(productBadge({ retail: 5990, created_at: old }, true, now).label).toBe("Rasprodato");
  });
  it("stvarno sniženje ima prednost", () => {
    const b = productBadge(
      {
        retail: 4190,
        on_sale: true,
        sale_reference_price: 5990,
        sale_started_at: daysAgo(2),
        created_at: daysAgo(5),
      },
      false,
      now,
    );
    expect(b).toMatchObject({ kind: "sale", label: "−30%" });
    expect(b.title).toContain("5.990 din");
  });
  it("najprodavanije pre „Novo“, posle sniženja", () => {
    expect(
      productBadge({ retail: 5990, created_at: daysAgo(5), bestseller: 1 }, false, now).label,
    ).toBe("Najprodavanije");
    const onSale = {
      retail: 6990,
      on_sale: true,
      sale_reference_price: 7500,
      sale_started_at: daysAgo(1),
      bestseller: 1,
      created_at: old,
    };
    expect(productBadge(onSale, false, now).kind).toBe("sale");
  });
  it("nov model nosi „Novo“ 30 dana", () => {
    expect(productBadge({ retail: 5990, created_at: daysAgo(19) }, false, now).label).toBe("Novo");
    expect(isNew(daysAgo(31), now)).toBe(false);
  });
  it("ostali nose popust za 2 komada", () => {
    expect(productBadge({ retail: 5990, created_at: old }, false, now)).toMatchObject({
      kind: "bundle",
      label: BUNDLE_BADGE,
    });
    expect(BUNDLE_BADGE).toBe("−10% za 2 kom");
  });
});

describe("bundleExample", () => {
  it("računa isto kao korpa i server", () => {
    expect(bundleExample(5990)).toEqual({
      qty: 2,
      pct: 10,
      subtotal: 11980,
      saved: 1200,
      total: 10780,
    });
    expect(bundleExample(7500)).toMatchObject({ saved: 1500, total: 13500 });
  });
});

describe("fewSizesLeft", () => {
  it("samo kad su ostale najviše dve od bar tri veličine", () => {
    expect(fewSizesLeft({ "31": 0, "32": 1, "33": 0, "34": 1 })).toEqual(["32", "34"]);
    expect(fewSizesLeft({ "31": 1, "32": 1, "33": 1 })).toBeNull();
    expect(fewSizesLeft({ "31": 0, "32": 0 })).toBeNull();
    expect(fewSizesLeft({ "31": 0, "32": 0, "33": 0 })).toBeNull();
  });
});

describe("najniža cena", () => {
  it("nijedna MPC ispod 5.990 din, ni na sniženju", () => {
    expect(MIN_PRICE).toBe(5990);
    expect(priceFloorError(5990)).toBeNull();
    expect(priceFloorError(7500)).toBeNull();
    expect(priceFloorError(5989)).toContain("5.990 din");
    expect(priceFloorError(0)).not.toBeNull();
  });
});
