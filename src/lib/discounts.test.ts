import { describe, expect, it } from "vitest";
import {
  LEGACY_BUNDLE_CODE,
  bestDiscount,
  bundleCode,
  discountLabel,
  legacyBundleAmount,
  orderDiscount,
  wheelAmount,
} from "./discounts";
import { memberCode, memberStatus } from "./member";

const pairs = (n: number, price = 5990) => [{ price, quantity: n }];

describe("bestDiscount", () => {
  it("nema popusta za jedan par bez točka", () => {
    expect(bestDiscount(pairs(1), 0)).toMatchObject({ amount: 0, source: null, pct: 0 });
  });
  it("EXIT DUO i EXIT TRIO: cene koje je vlasnik zadao", () => {
    const duo = bestDiscount(pairs(2), 0);
    expect(duo).toMatchObject({ amount: 990, source: "bundle", pct: 0 });
    expect(2 * 5990 - duo.amount).toBe(10990);
    const trio = bestDiscount(pairs(3), 0);
    expect(trio.amount).toBe(2980);
    expect(3 * 5990 - trio.amount).toBe(14990);
    expect(bundleCode(duo.bundle)).toBe("EXIT DUO");
    expect(bundleCode(trio.bundle)).toBe("EXIT TRIO");
  });
  it("točak sreće za jedan par, zaokružen na 10 din", () => {
    expect(bestDiscount(pairs(1), 5)).toMatchObject({ amount: 300, source: "wheel", pct: 5 });
    expect(wheelAmount(5990, 15)).toBe(900);
  });
  it("ne sabira se: važi veći iznos, a pri jednakom paket", () => {
    // 2 para: paket 990; točak 5% = 600, 10% = 1.200, 15% = 1.800
    expect(bestDiscount(pairs(2), 5)).toMatchObject({ amount: 990, source: "bundle" });
    expect(bestDiscount(pairs(2), 10)).toMatchObject({ amount: 1200, source: "wheel", pct: 10 });
    expect(bestDiscount(pairs(2), 15)).toMatchObject({ amount: 1800, source: "wheel" });
    // 3 para: paket 2.980; točak 15% = 2.700
    expect(bestDiscount(pairs(3), 15)).toMatchObject({ amount: 2980, source: "bundle" });
    // isti iznos: 9.900 din × 10% = 990
    expect(bestDiscount([{ price: 4950, quantity: 2 }], 10).source).toBe("bundle");
  });
  it("paket se računa samo na modele koji učestvuju, točak na sve", () => {
    const lines = [
      { price: 5990, quantity: 1 },
      { price: 7500, quantity: 1, eligible: false },
    ];
    expect(bestDiscount(lines, 0)).toMatchObject({ amount: 0, source: null });
    expect(bestDiscount(lines, 10)).toMatchObject({ amount: 1350, source: "wheel" });
  });
  it("odbacuje procenat koji točak ne daje", () => {
    expect(bestDiscount(pairs(1), 50)).toMatchObject({ amount: 0, source: null });
  });
});

describe("20% uz nalog", () => {
  it("na celu korpu, kad je povoljnije od paketa i točka", () => {
    expect(bestDiscount(pairs(1, 6950), 0, 20)).toMatchObject({
      amount: 1390,
      source: "member",
      pct: 20,
    });
    // TRIO 17.870 din prema 16.680 din uz nalog.
    const trio = bestDiscount(pairs(3, 6950), 0);
    expect(3 * 6950 - trio.amount).toBe(17870);
    const member = bestDiscount(pairs(3, 6950), 15, 20);
    expect(member.source).toBe("member");
    expect(3 * 6950 - member.amount).toBe(16680);
    expect(member.bundle.label).toBe("EXIT TRIO");
  });
  it("pri jednakom iznosu važi paket, a nalog ima prednost nad točkom", () => {
    // 2 x 2.475 = 4.950 din, 20% = 990 din, koliko štedi i EXIT DUO.
    expect(bestDiscount(pairs(2, 2475), 0, 20)).toMatchObject({ amount: 990, source: "bundle" });
    // Na 40 din i 15% i 20% se zaokruže na 10 din.
    expect(bestDiscount(pairs(1, 40), 15, 20)).toMatchObject({ amount: 10, source: "member" });
  });
  it("gost plaća isto kao ranije, a drugi procenti se odbacuju", () => {
    for (const n of [1, 2, 3, 4])
      for (const wheel of [0, 5, 10, 15])
        expect(bestDiscount(pairs(n), wheel, 0)).toEqual(bestDiscount(pairs(n), wheel));
    expect(bestDiscount(pairs(1), 20)).toMatchObject({ amount: 0, source: null });
    expect(bestDiscount(pairs(1), 0, 50)).toMatchObject({ amount: 0, source: null });
  });
});

describe("orderDiscount: odluka servera", () => {
  const createdAt = "2027-01-02T10:00:00Z";
  const now = Date.parse(createdAt) + 31 * 86_400_000;
  const account = { createdAt, now, confirmed: true, profile: null, orders: [] };
  const lines = pairs(1, 6950);

  it("gost nikad ne dobija popust uz nalog, ni kad ga pošalje iz pregledača", () => {
    const none = { amount: 0, pct: 0, code: null };
    expect(orderDiscount(lines, null, null)).toEqual(none);
    expect(orderDiscount(lines, { code: memberCode(1), pct: 20 }, null)).toEqual(none);
    expect(orderDiscount(lines, { code: memberCode(1), pct: 10 }, null)).toEqual(none);
    expect(orderDiscount(lines, { code: "POPUST-20-AB12", pct: 20 }, null)).toEqual(none);
    expect(orderDiscount(lines, { code: "POPUST-10-AB12", pct: 10 }, null)).toEqual({
      amount: 700,
      pct: 10,
      code: "POPUST-10-AB12",
    });
  });
  it("prijavljen kupac: 20% i kod ciklusa", () => {
    expect(orderDiscount(lines, null, memberStatus(account))).toEqual({
      amount: 1390,
      pct: 20,
      code: memberCode(1),
    });
  });
  it("iskorišćen u ovom ciklusu i nalog butika: bez 20%", () => {
    const used = memberStatus({
      ...account,
      orders: [{ promo_code: memberCode(1), status: "pending" }],
    });
    const shop = memberStatus({ ...account, profile: { boutique_name: "Butik" } });
    for (const member of [used, shop]) {
      expect(orderDiscount(lines, null, member).code).toBeNull();
      expect(orderDiscount(pairs(2, 6950), null, member).code).toBe("EXIT DUO");
    }
  });
});

it("naziv popusta po kodu, i za stare porudžbine", () => {
  expect(discountLabel("EXIT DUO")).toBe("Paket EXIT DUO");
  expect(discountLabel("EXIT TRIO + EXIT DUO")).toBe("Paket EXIT TRIO + EXIT DUO");
  expect(discountLabel(LEGACY_BUNDLE_CODE)).toBe("Popust za 2+ komada");
  expect(discountLabel("TOCAK-10-AB12")).toBe("Točak sreće (TOCAK-10-AB12)");
  expect(discountLabel(memberCode(3))).toBe("20% uz nalog");
  expect(discountLabel(null)).toBe("Popust");
});

it("staro pravilo za prelazni period: 10% od 2 komada", () => {
  expect(legacyBundleAmount(11980, 2)).toBe(1200);
  expect(legacyBundleAmount(5990, 1)).toBe(0);
  // Za 3 para paket je povoljniji od starog pravila, pa prelaz nikad ne povećava cenu.
  expect(bestDiscount([{ price: 5990, quantity: 3 }], 0).amount).toBeGreaterThan(
    legacyBundleAmount(17970, 3),
  );
});
