import { describe, expect, it, vi } from "vitest";
import type { CartItem } from "@/hooks/useCart";
import { addLine, moveLine, parseCart } from "@/lib/cart-lines";
import { MIN_SAMPLE, measureGaps, parseAccuracy, parseMeasureRows, share } from "./accuracy";
import { feedbackItems, impliedProblem, isOrderOwner, parseOutcomeItems } from "./outcome";
import { fitRpc, logFitOutcomes } from "./outcome.server";
import { ENGINE_VERSION } from "./engine.server";
import { cleanTrace } from "./trace";
import type { FitTrace } from "./types";

// Svi podaci su izmišljeni.
const trace: FitTrace = {
  recommended: "33",
  state: "ESTIMATE",
  basis: "visina-tezina",
  engine: "proba-1",
  measurements: 3,
};
const line = (o: Partial<CartItem> = {}): CartItem => ({
  productId: "p1",
  sku: "X-1",
  slug: "x-1",
  name: "Proba",
  size: "33",
  unitPrice: 1000,
  quantity: 1,
  fit: trace,
  ...o,
});

describe("trag preporuke", () => {
  it("prolazi samo ispravan i ograničen zapis", () => {
    expect(cleanTrace(trace)).toEqual(trace);
    expect(cleanTrace({ ...trace, visina: 180, telefon: "0" })).toEqual(trace);
    expect(cleanTrace({ ...trace, recommended: null, state: "NO_FIT" })?.recommended).toBeNull();
    for (const bad of [
      undefined,
      null,
      "33",
      {},
      { ...trace, recommended: "333" },
      { ...trace, recommended: undefined },
      { ...trace, state: "SIGURNO" },
      { ...trace, basis: "osećaj" },
      { ...trace, engine: "a".repeat(41) },
      { ...trace, engine: "" },
      { ...trace, measurements: -1 },
      { ...trace, measurements: 1.5 },
      { ...trace, measurements: "x" },
    ])
      expect(cleanTrace(bad)).toBeUndefined();
  });

  it("prihvata oznaku verzije koju motor stvarno šalje", () => {
    const engine = `${ENGINE_VERSION}/12`;
    expect(cleanTrace({ ...trace, engine })?.engine).toBe(engine);
  });

  it("preživljava čuvanje korpe i ponovno učitavanje", () => {
    expect(parseCart(JSON.stringify([line()]))).toEqual([line()]);
  });
  it("oštećen trag ne briše stavku iz korpe", () => {
    const [item] = parseCart(JSON.stringify([{ ...line(), fit: { state: "?" } }]));
    expect(item.productId).toBe("p1");
    expect("fit" in item).toBe(false);
    expect(parseCart("{nije json")).toEqual([]);
    expect(parseCart(null)).toEqual([]);
  });
  it("promena broja menja kupljen broj, a preporuku ne", () => {
    const [item] = moveLine([line()], "p1", "33", "34");
    expect(item.size).toBe("34");
    expect(item.fit).toEqual(trace);
  });
  it("spajanje dva broja istog modela sabira količine i čuva trag", () => {
    const next = moveLine(
      [line({ quantity: 2 }), line({ size: "34", fit: undefined })],
      "p1",
      "33",
      "34",
    );
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ size: "34", quantity: 3, fit: trace });
    const own = { ...trace, recommended: "34" };
    expect(moveLine([line(), line({ size: "34", fit: own })], "p1", "33", "34")[0].fit).toEqual(
      own,
    );
  });
  it("ponovno dodavanje uzima noviju preporuku, a bez nje čuva staru", () => {
    const { quantity: _q, ...item } = line();
    const newer = { ...trace, measurements: 4 };
    expect(addLine([line()], { ...item, fit: newer })[0]).toMatchObject({
      quantity: 2,
      fit: newer,
    });
    expect(addLine([line()], { ...item, fit: undefined })[0].fit).toEqual(trace);
    expect(addLine([], item, 2)).toEqual([line({ quantity: 2 })]);
  });
});

describe("upis ishoda ne može da pokvari porudžbinu", () => {
  const quiet = () => vi.spyOn(console, "warn").mockImplementation(() => {});
  it("baza bez funkcije, greška i prekid veze: nema izuzetka", async () => {
    const warn = quiet();
    const answers: (() => unknown)[] = [
      () => Promise.resolve({ data: null, error: { code: "PGRST202", message: "nema funkcije" } }),
      () => Promise.resolve({ data: null, error: { code: "23514", message: "odbijeno" } }),
      () => Promise.reject(new Error("veza prekinuta")),
      () => {
        throw new Error("nema ključa");
      },
    ];
    for (const rpc of answers)
      expect(await logFitOutcomes({ rpc }, "o1", [{ productId: "p1", size: "33" }])).toBe(false);
    // Dok migracija nije primenjena, dnevnik servera se ne puni istom porukom.
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });
  it("šalje samo stavke sa tragom, bez ičega o kupcu", async () => {
    const rpc = vi.fn(async (_name: string, _args: unknown) => ({ data: 2, error: null }));
    expect(
      await logFitOutcomes({ rpc }, "o1", [
        { productId: "p1", size: "34", fit: trace },
        { productId: "p2", size: "33" },
      ]),
    ).toBe(true);
    expect(rpc).toHaveBeenCalledWith("log_fit_outcomes", {
      p_order: "o1",
      p_items: [{ product_id: "p1", size: "34", ...trace }],
    });
  });
  it("razlikuje bazu bez funkcije od baze koja ne odgovara", async () => {
    const warn = quiet();
    const rpc = async () => ({ data: null, error: { code: "PGRST202", message: "" } });
    expect(await fitRpc({ rpc }, "fit_accuracy")).toEqual({ ok: false, missing: true });
    const down = () => Promise.reject(new Error("x"));
    expect(await fitRpc({ rpc: down }, "fit_accuracy")).toEqual({ ok: false, missing: false });
    warn.mockRestore();
  });
});

describe("odgovor kupca", () => {
  const order = { customer_email: "Proba@Primer.rs ", customer_phone: "+381 60 000 0000" };
  it("porudžbinu otvara samo kontakt iz nje", () => {
    expect(isOrderOwner(order, { email: "proba@primer.rs" })).toBe(true);
    expect(isOrderOwner(order, { phone: "060 0000000" })).toBe(true);
    expect(isOrderOwner(order, { phone: "060 0000001" })).toBe(false);
    // Upisan e-mail mora da se slaže i kad je telefon tačan.
    expect(isOrderOwner(order, { email: "drugi@primer.rs", phone: "0600000000" })).toBe(false);
    expect(isOrderOwner({ customer_email: "", customer_phone: "" }, {})).toBe(false);
    expect(isOrderOwner({ customer_email: "", customer_phone: null }, { phone: "" })).toBe(false);
  });
  it("drugo pitanje se preskače samo kad odgovor već kaže da je dužina", () => {
    expect(impliedProblem("prekratke")).toBe("duzina");
    expect(impliedProblem("predugacke")).toBe("duzina");
    expect(impliedProblem("malo-uske")).toBeNull();
    expect(impliedProblem("ne-odgovara-kroj")).toBeNull();
  });
  const row = {
    item_id: "i1",
    name: "Proba",
    category: "jeans",
    sku: "X-1",
    purchased: "33",
    size: "34",
    recommended: "33",
    verdict: "savrseno",
    problem: null,
    exchange_reason: "malo-uske",
    exchange_to_size: "34",
  };
  it("strani porudžbine ne šalje preporuku ni zamenu", () => {
    expect(feedbackItems([row])).toEqual([
      { itemId: "i1", name: "Proba", jeans: true, size: "34", verdict: "savrseno", problem: null },
    ]);
  });
  it("posle zamene se za novi broj pita ponovo", () => {
    const before = { ...row, verdict: "malo-uske", problem: "butine", before_exchange: true };
    expect(feedbackItems([before])).toMatchObject([{ size: "34", verdict: null, problem: null }]);
    // Admin i dalje vidi šta je kupac rekao o prvom paru.
    expect(parseOutcomeItems([before])?.[0].verdict).toBe("malo-uske");
  });
  it("nepoznate vrednosti i nepotpuni redovi se ne prikazuju", () => {
    expect(parseOutcomeItems(null)).toBeNull();
    expect(
      parseOutcomeItems([null, {}, { ...row, verdict: "?", category: "cargo" }]),
    ).toMatchObject([{ verdict: null, jeans: false, exchangeReason: "malo-uske" }]);
  });
});

describe("tačnost za admin", () => {
  it("uz svaki procenat stoji uzorak, a mali uzorak nema procenat", () => {
    expect(share(18, 25).text).toBe("72% (18 od 25)");
    expect(share(MIN_SAMPLE - 1, MIN_SAMPLE - 1)).toEqual({
      enough: false,
      pct: null,
      text: "premalo podataka (19 od 19)",
    });
    expect(share(MIN_SAMPLE, MIN_SAMPLE).pct).toBe(100);
    expect(share(0, 0).text).toBe("nema podataka (n = 0)");
  });
  it("čita zbirove i ne ruši se na nepotpunom odgovoru", () => {
    expect(parseAccuracy(null)).toBeNull();
    expect(parseAccuracy({})).toBeNull();
    const a = parseAccuracy({
      logged: 9,
      answers: "4",
      groups: [
        { dim: "all", key: "all", label: "Ukupno", n: 3, hit: 2, small: 1, large: 0, other: 0 },
        { dim: "nepoznato", key: "x", n: 1 },
      ],
      orders: { n: 5, not_asked: 2, no_size: 1 },
      problems: [
        { key: "struk", n: 1 },
        { key: "butine", n: 2 },
      ],
    });
    expect(a?.groups).toHaveLength(1);
    expect(a?.answers).toBe(4);
    expect(a?.orders).toEqual({ n: 5, notAsked: 2, noSize: 1 });
    expect(a?.exchanges).toEqual({ delivered: 0, n: 0, size: 0 });
    expect(a?.problems[0].key).toBe("butine");
  });

  const p = {
    id: "p1",
    sku: "X-1",
    name: "Proba",
    category: "jeans",
    fit: "Relaxed",
    sizes: ["31", "32", "33", "34"],
  };
  const m = (o: object) => ({
    product_id: null,
    pattern_id: "Relaxed",
    fit: null,
    size: "31",
    waist_flat: 1,
    thigh: 1,
    inseam: 1,
    status: "provereno" as const,
    ...o,
  });
  it("nalazi brojeve bez mera, sa nepotpunim i sa neproverenim merama", () => {
    const [gap] = measureGaps(
      [p],
      [
        m({}),
        m({ size: "32", thigh: null }),
        m({ size: "33", status: "tehnicki-list" }),
        m({ size: "34", pattern_id: "Drugi", fit: "Cropped" }),
      ],
    );
    expect(gap).toMatchObject({ missing: ["34"], incomplete: ["32"], unverified: ["33"] });
    // Ni same mere ni druga polja reda ne idu dalje.
    expect(Object.keys(gap).sort()).toEqual(
      ["fit", "id", "incomplete", "missing", "name", "sizes", "sku", "unverified"].sort(),
    );
  });
  it("red samog modela je jači od reda kroja; potpuno proveren model se ne navodi", () => {
    const one = { ...p, sizes: ["31"] };
    expect(measureGaps([one], [m({})])).toEqual([]);
    const own = m({ product_id: "p1", status: "procena" });
    expect(measureGaps([one], [m({}), own])[0].unverified).toEqual(["31"]);
    expect(measureGaps([{ ...one, fit: null }], [m({ fit: null })])[0].missing).toEqual(["31"]);
  });
  it("prihvata oba oblika odgovora baze sa merama", () => {
    expect(parseMeasureRows({ version: 1, rows: [m({})] })).toHaveLength(1);
    expect(parseMeasureRows([m({})])).toHaveLength(1);
    expect(parseMeasureRows(null)).toBeNull();
  });
});
