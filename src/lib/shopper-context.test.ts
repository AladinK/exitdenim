import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { StockedProduct } from "@/lib/fit/resolve";
import type { ProductAdvice } from "@/lib/fit/types";
import {
  NO_PICK,
  firstPick,
  followAdvice,
  followAdviceFor,
  knownSize,
  modelsThatFit,
  offeredSize,
  parseSizes,
  readShopperContext,
  readSize,
  rememberSize,
  sizeAfter,
  sizeFit,
  wontFit,
  type SizePick,
} from "./shopper-context";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
});
afterEach(() => {
  delete (globalThis as { localStorage?: unknown }).localStorage;
});

const stock = (...sizes: string[]) => Object.fromEntries(sizes.map((s) => [s, 3]));
const jeans = (id: string, fit: string, ...sizes: string[]) => ({
  id,
  fit,
  category: "jeans",
  active: true,
  stock: stock(...(sizes.length ? sizes : ["32", "33", "34", "36"])),
});

/** Izmišljene preporuke po modelu (null: ne odgovara). */
const advise =
  (byId: Record<string, string | null | "nema-mera" | "?">) =>
  (p: StockedProduct): ProductAdvice | null => {
    if (!(p.id in byId)) return null;
    const said = byId[p.id];
    const size = said === "nema-mera" ? null : said === "?" ? "34" : said;
    const inStock = !!size && (p.stock?.[size] ?? 0) > 0;
    const state =
      said === "nema-mera"
        ? "ESTIMATE"
        : !size
          ? "NO_FIT"
          : !inStock
            ? "OUT_OF_STOCK"
            : said === "?"
              ? "NEEDS_MEASUREMENT"
              : "ESTIMATE";
    return {
      state,
      size,
      other: null,
      between: null,
      zones: null,
      reasons: [],
      noFit: said === "nema-mera" ? "nema-mera" : size ? null : "pojas-tesan",
      verified: false,
      basis: "visina-tezina",
      conflict: false,
      engine: "proba",
      measurements: 1,
      inStock,
    };
  };

describe("pamćenje broja", () => {
  it("broj sa krojem važi samo za taj kroj; bez kroja je samo nagoveštaj", () => {
    rememberSize("36", "Cropped");
    rememberSize("34", "Regular Slim");
    rememberSize("33");
    expect(readSize()).toBe("33");
    expect(readShopperContext().manual).toEqual({ Cropped: "36", "Regular Slim": "34" });
  });
  it("stari zapis bez kroja se čita, ali se ne bira sam", () => {
    store.set("exit_size_v1", "34");
    expect(readSize()).toBe("34");
    expect(firstPick(jeans("a", "Cropped"), readShopperContext().manual)).toBe(NO_PICK);
    expect(knownSize(jeans("a", "Cropped"), readShopperContext().manual).size).toBeNull();
  });
  it("prihvaćena preporuka poništava raniji ručni izbor samo za taj kroj", () => {
    rememberSize("36", "Cropped");
    rememberSize("34", "Slim");
    followAdviceFor("Cropped");
    expect(readShopperContext().manual).toEqual({ Slim: "34" });
  });
  it("oštećen zapis i pogrešan broj se odbacuju", () => {
    for (const raw of ["{", "[]", "null", '{"last":7,"fits":{"Slim":"x"}}', "340"])
      expect(parseSizes(raw)).toEqual({ last: null, fits: {} });
    rememberSize("340", "Slim");
    expect(readSize()).toBeNull();
  });
  it("chino Slim i farmerke Slim nisu isti kroj", () => {
    expect(sizeFit({ fit: "Slim", category: "jeans" })).toBe("Slim");
    expect(sizeFit({ fit: "Slim", category: "chino" })).toBe("chino:Slim");
    expect(sizeFit({ fit: null, category: "jeans" })).toBeNull();
  });
});

describe("knownSize", () => {
  const forProduct = advise({ c: "36", r: "34", x: null, n: "nema-mera", q: "?", o: "31" });
  it("svaki model ima svoj broj; broj sa drugog kroja se ne prenosi", () => {
    expect(knownSize(jeans("c", "Cropped"), {}, forProduct)).toMatchObject({
      size: "36",
      by: "mere",
    });
    expect(knownSize(jeans("r", "Regular Slim"), { Cropped: "36" }, forProduct).size).toBe("34");
    expect(knownSize(jeans("n", "Bootcut"), { Cropped: "36" }, forProduct).size).toBeNull();
  });
  it("ručni izbor vodi u istom kroju, a preporuka ostaje kao trag", () => {
    const k = knownSize(jeans("c", "Cropped"), { Cropped: "33" }, forProduct);
    expect(k).toMatchObject({ size: "33", by: "rucno" });
    expect(k.advice?.size).toBe("36");
  });
  it("ručno izabran broj kojeg nema: ne biramo drugi umesto kupca", () => {
    expect(knownSize(jeans("c", "Cropped", "34", "36"), { Cropped: "33" }, forProduct).size).toBe(
      null,
    );
  });
  it("bez broja: ne odgovara, između dva broja, rasprodato, bez mera, bez preporuke", () => {
    for (const id of ["x", "q", "o", "n", "nepoznat"])
      expect(knownSize(jeans(id, "Slim"), {}, forProduct).size).toBeNull();
    expect(wontFit(forProduct(jeans("x", "Slim")))).toBe(true);
    expect(wontFit(forProduct(jeans("n", "Slim")))).toBe(false);
  });
});

describe("izabran broj na strani modela", () => {
  const byHand: SizePick = { size: "36", by: "rucno" };
  const before: SizePick = { size: "36", by: "proslo" };
  it("ručni izbor se ne menja, ma šta preporuka rekla", () => {
    for (const advised of [undefined, null, "31", "34", "36"])
      for (const asked of [true, false]) {
        expect(followAdvice(byHand, advised, asked)).toBe(byHand);
        expect(followAdvice(before, advised, asked)).toBe(before);
      }
    expect(offeredSize(byHand, "34")).toBe("34");
    expect(offeredSize(byHand, "36")).toBeNull();
    expect(offeredSize(byHand, undefined)).toBeNull();
  });
  it("dok se računa, ništa se ne bira i ništa se ne menja", () => {
    expect(followAdvice(NO_PICK, undefined, false)).toBe(NO_PICK);
    const auto: SizePick = { size: "34", by: "mere" };
    expect(followAdvice(auto, undefined, false)).toBe(auto);
  });
  it("broj po merama prati novu preporuku, a bez nje se skida", () => {
    const auto = followAdvice(NO_PICK, "34", false);
    expect(auto).toEqual({ size: "34", by: "mere" });
    expect(followAdvice(auto, "34", true)).toBe(auto);
    expect(followAdvice(auto, "36", true)).toEqual({ size: "36", by: "mere" });
    expect(followAdvice(auto, null, false)).toBe(NO_PICK);
  });
  it("u otvorenom savetniku broj uzima kupac", () => {
    expect(followAdvice(NO_PICK, "34", true)).toBe(NO_PICK);
    expect(offeredSize(NO_PICK, "34")).toBe("34");
  });
  it("pri otvaranju: samo isti kroj; rasprodat ručni broj ne menja preporuka", () => {
    expect(firstPick(jeans("a", "Cropped"), { Cropped: "36" })).toEqual({
      size: "36",
      by: "proslo",
    });
    expect(firstPick(jeans("a", "Slim"), { Cropped: "36" })).toBe(NO_PICK);
    const gone = firstPick(jeans("a", "Cropped", "34"), { Cropped: "36" });
    expect(gone).toEqual({ size: null, by: "proslo" });
    expect(followAdvice(gone, "34", false)).toBe(gone);
    expect(offeredSize(gone, "34")).toBe("34");
  });
});

describe("zamena za model koji ne odgovara", () => {
  const list = [
    jeans("ovaj", "Cropped"),
    jeans("tesan", "Regular Slim"),
    jeans("rasprodat", "Relaxed", "31"),
    jeans("izmedju", "Relaxed"),
    jeans("slim", "Slim"),
    jeans("rel", "Relaxed"),
    { ...jeans("skinut", "Relaxed"), active: false },
  ];
  const forProduct = advise({
    ovaj: null,
    tesan: null,
    rasprodat: "36",
    izmedju: "?",
    slim: "33",
    rel: "36",
    skinut: "36",
  });
  it("samo modeli koji su sami prošli proveru, redom po krojevima", () => {
    const fits = [{ fit: "Relaxed" }, { fit: "Slim" }];
    const out = modelsThatFit(list, list[0], fits, forProduct);
    expect(out.map((m) => [m.product.id, m.size])).toEqual([
      ["rel", "36"],
      ["slim", "33"],
    ]);
  });
  it("kad ne odgovara nijedan, nema predloga", () => {
    expect(modelsThatFit(list, list[0], [], advise({ slim: null, rel: null }))).toEqual([]);
  });
});

describe("sizeAfter: drugi par posle porudžbine", () => {
  const bought = { fit: "Cropped", size: "36" };
  const forProduct = advise({ c: "34", r: "33", m: "?", b: "nema-mera" });

  it("broj iz porudžbine ne prelazi na drugi kroj ni preko preporuke za ovaj model", () => {
    expect(sizeAfter(bought, jeans("r", "Regular Slim"), {}, forProduct).size).toBe("33");
    expect(sizeAfter(bought, jeans("x", "Regular Slim"), {}).size).toBeNull();
    expect(sizeAfter(bought, jeans("c", "Cropped"), {}, forProduct).size).toBe("34");
    expect(sizeAfter(bought, jeans("m", "Cropped"), {}, forProduct).size).toBeNull();
  });

  it("bez preporuke važi kupljen broj, samo u istom kroju i kad ga ima", () => {
    expect(sizeAfter(bought, jeans("x", "Cropped"), {}).size).toBe("36");
    expect(sizeAfter(bought, jeans("x", "Cropped", "34"), {}).size).toBeNull();
    const boot = { fit: "Bootcut", size: "36" };
    expect(sizeAfter(boot, jeans("b", "Bootcut"), {}, forProduct).size).toBe("36");
  });

  it("ručni izbor je prvi", () => {
    expect(sizeAfter(bought, jeans("c", "Cropped"), { Cropped: "33" }, forProduct).size).toBe("33");
  });
});
