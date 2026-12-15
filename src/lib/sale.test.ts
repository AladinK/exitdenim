import { describe, expect, it } from "vitest";
import {
  MIN_PRICE,
  priceFloorError,
  belgradeDate,
  bundleBadge,
  dateLabel,
  fewSizesLeft,
  introInfo,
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
    expect(productBadge({ retail: 5990, created_at: old }, true, now)?.label).toBe("Rasprodato");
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
    expect(b).toMatchObject({ kind: "sale", label: "−30%", pct: "−30%" });
    expect(b?.caption).toBeUndefined();
    expect(b?.title).toContain("5.990 din");
  });
  it("najprodavanije pre „Novo“, posle sniženja", () => {
    expect(
      productBadge({ retail: 5990, created_at: daysAgo(5), bestseller: 1 }, false, now)?.label,
    ).toBe("Najprodavanije");
    const onSale = {
      retail: 6990,
      on_sale: true,
      sale_reference_price: 7500,
      sale_started_at: daysAgo(1),
      bestseller: 1,
      created_at: old,
    };
    expect(productBadge(onSale, false, now)?.kind).toBe("sale");
  });
  it("nov model nosi „Novo“ 30 dana", () => {
    expect(productBadge({ retail: 5990, created_at: daysAgo(19) }, false, now)?.label).toBe("Novo");
    expect(isNew(daysAgo(31), now)).toBe(false);
  });
  it("ostali nose cenu paketa EXIT DUO", () => {
    expect(productBadge({ retail: 5990, created_at: old }, false, now)).toMatchObject({
      kind: "bundle",
      label: "2 za 10.990 din",
    });
    expect(bundleBadge(7500)?.label).toBe("2 za 14.010 din");
  });
  it("model isključen iz paketa nema znak paketa", () => {
    expect(
      productBadge({ retail: 5990, created_at: old, bundle_offer: false }, false, now),
    ).toBeNull();
  });
  it("uvodna cena: posle sniženja, pre „Najprodavanije“ i „Novo“", () => {
    const intro = {
      retail: 5990,
      intro_regular_price: 8450,
      intro_until: "2027-01-31",
      created_at: daysAgo(1),
      bestseller: 1,
    };
    const b = productBadge(intro, false, now);
    // Procenat uz uvodnu cenu uvek nosi natpis „uvodna cena“.
    expect(b).toMatchObject({
      kind: "intro",
      label: "Uvodna cena −29%",
      pct: "−29%",
      caption: "uvodna cena",
    });
    expect(b?.title).toContain("8.450 din");
    expect(b?.title).toContain("31. 1. 2027.");
  });
});

describe("introInfo", () => {
  const base = { retail: 5990, intro_regular_price: "8450.00", intro_until: "2026-12-20" };
  it("važi do upisanog datuma, uključujući taj dan (vreme u Beogradu)", () => {
    expect(introInfo(base, now)).toEqual({
      price: 5990,
      regular: 8450,
      saved: 2460,
      pct: 29,
      until: "2026-12-20",
      untilLabel: "20. 12. 2026.",
    });
    expect(introInfo(base, new Date("2026-12-20T22:30:00Z"))).not.toBeNull(); // 23:30 u Beogradu
    expect(introInfo(base, new Date("2026-12-20T23:30:00Z"))).toBeNull(); // 21. 12. u Beogradu
  });
  it("bez datuma, bez redovne cene ili kad redovna nije viša: ništa", () => {
    expect(introInfo({ retail: 5990, intro_regular_price: 8450 }, now)).toBeNull();
    expect(introInfo({ retail: 5990, intro_until: "2026-12-20" }, now)).toBeNull();
    expect(introInfo({ ...base, intro_regular_price: 5990 }, now)).toBeNull();
    expect(introInfo({ ...base, intro_until: "nije datum" }, now)).toBeNull();
  });
  it("stvarno sniženje ima prednost", () => {
    const sale = {
      ...base,
      on_sale: true,
      sale_reference_price: 7500,
      sale_started_at: daysAgo(1),
    };
    expect(introInfo(sale, now)).toBeNull();
  });
  it("datum u Beogradu i ispis datuma", () => {
    expect(belgradeDate(new Date("2026-12-15T23:30:00Z"))).toBe("2026-12-16");
    expect(dateLabel("2027-02-03")).toBe("3. 2. 2027.");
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
