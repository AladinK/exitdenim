import type { ProductAdvice } from "@/lib/fit/types";
import { describe, expect, it } from "vitest";
import {
  type CatalogProduct,
  MAX_QTY_PER_LINE,
  addBusinessDays,
  clampQty,
  deliveryWindow,
  isValidPhone,
  lineInfo,
  nationalPhone,
  pickUpsell,
  addOneEffect,
  bundleLines,
  din,
  itemsLabel,
  plural,
  prettyPhone,
  samePhone,
} from "./cart-helpers";

describe("clampQty", () => {
  it("drži količinu između 0 i najviše dozvoljene", () => {
    expect(clampQty(3)).toBe(3);
    expect(clampQty(-2)).toBe(0);
    expect(clampQty(99)).toBe(MAX_QTY_PER_LINE);
    expect(clampQty(2.7)).toBe(2);
    expect(clampQty(Number.NaN)).toBe(0);
  });
});

describe("lineInfo", () => {
  const products: CatalogProduct[] = [
    { id: "a", sizes: ["30", "32", "34"], stock: { "30": 1, "32": 0, "34": 1 }, retail: 5990 },
    { id: "b", sizes: ["31", "33"], stock: {}, retail: 6990 },
    { id: "c", sizes: ["32"], stock: { "32": 1 }, active: false },
  ];
  it("vraća null dok katalog nije stigao", () => {
    expect(lineInfo({ productId: "a", size: "30" }, undefined)).toBeNull();
  });
  it("prepoznaje rasprodatu veličinu i nudi ostale", () => {
    const i = lineInfo({ productId: "a", size: "32" }, products);
    expect(i?.status).toBe("soldOut");
    expect(i?.sizes.filter((s) => s.inStock).map((s) => s.size)).toEqual(["30", "34"]);
  });
  it("ne proglašava rasprodatim kad stanje nije poznato", () => {
    expect(lineInfo({ productId: "b", size: "31" }, products)?.status).toBe("ok");
  });
  it("model koji nije u ponudi", () => {
    expect(lineInfo({ productId: "x", size: "32" }, products)?.status).toBe("unavailable");
    expect(lineInfo({ productId: "c", size: "32" }, products)?.status).toBe("unavailable");
  });
  it("veličina koje više nema u modelu", () => {
    expect(lineInfo({ productId: "a", size: "36" }, products)?.status).toBe("soldOut");
  });
});

describe("telefon", () => {
  it("prihvata uobičajene zapise", () => {
    for (const v of [
      "064 123 4567",
      "+381 64 1234567",
      "064/123-45-67",
      "00387 61 234 567",
      "020 314 434",
    ]) {
      expect(isValidPhone(v)).toBe(true);
    }
  });
  it("odbija prekratke i brojeve sa slovima", () => {
    for (const v of ["123", "064 12", "pozovi me", "064abc4567"])
      expect(isValidPhone(v)).toBe(false);
  });
  it("isti broj u različitim zapisima je isti", () => {
    expect(nationalPhone("+381 64 123 4567")).toBe("0641234567");
    expect(samePhone("+381641234567", "064/123-4567")).toBe(true);
    expect(samePhone("00381 64 1234567", "0641234567")).toBe(true);
    expect(samePhone("0641234567", "0641234568")).toBe(false);
  });
});

describe("rok isporuke", () => {
  it("preskače vikend", () => {
    // Petak 27.11.2026: dva radna dana su utorak 1.12.
    const fri = new Date(2026, 10, 27, 12);
    expect(addBusinessDays(fri, 2).getDate()).toBe(1);
    expect(deliveryWindow(fri)).toBe("uto 1.12. – pet 4.12.");
  });
  it("od ponedeljka do sledećeg ponedeljka", () => {
    const mon = new Date(2026, 10, 30, 9);
    expect(deliveryWindow(mon)).toBe("sre 2.12. – pon 7.12.");
  });
});

describe("pickUpsell", () => {
  const products: CatalogProduct[] = [
    {
      id: "j1",
      slug: "j1",
      category: "farmerke",
      retail: 5990,
      sizes: ["32", "34"],
      stock: { "32": 1, "34": 1 },
    },
    {
      id: "j2",
      slug: "j2",
      category: "farmerke",
      retail: 5990,
      sizes: ["32", "34"],
      stock: { "32": 0, "34": 1 },
    },
    { id: "c1", slug: "c1", category: "chino", retail: 5990, sizes: ["32"], stock: { "32": 1 } },
    { id: "k1", slug: "k1", category: "cargo", retail: 7500, sizes: ["34"], stock: { "34": 1 } },
    { id: "x1", slug: "x1", category: "chino", retail: 5990, sizes: ["32"], stock: { "32": 0 } },
  ];
  it("bez onoga što je već u korpi i bez rasprodatih modela", () => {
    const picks = pickUpsell(products, [{ productId: "j1", size: "32", quantity: 1 }], 10);
    const ids = picks.map((p) => p.product.id);
    expect(ids).not.toContain("j1");
    expect(ids).not.toContain("x1");
  });
  it("farmerke uvek prve, pa ista veličina; chino i džeparke posle njih", () => {
    const picks = pickUpsell(products, [{ productId: "j1", size: "32", quantity: 1 }], 10);
    expect(picks.map((p) => p.product.id)).toEqual(["j2", "c1", "k1"]);
    // Broj iz korpe je sa drugog modela: utiče na redosled, ali se ne bira sam.
    expect(picks.map((p) => p.size)).toEqual([null, null, null]);
  });
  it("među farmerkama prednost ima ista veličina, pa isti kroj", () => {
    const jeans: CatalogProduct[] = [
      {
        id: "a",
        slug: "a",
        category: "jeans",
        fit: "Slim",
        retail: 5990,
        sizes: ["32"],
        stock: { "32": 1 },
      },
      {
        id: "b",
        slug: "b",
        category: "jeans",
        fit: "Relaxed",
        retail: 5990,
        sizes: ["34"],
        stock: { "34": 1 },
      },
      {
        id: "c",
        slug: "c",
        category: "jeans",
        fit: "Relaxed",
        retail: 5990,
        sizes: ["32"],
        stock: { "32": 1 },
      },
      {
        id: "d",
        slug: "d",
        category: "jeans",
        fit: "Slim",
        retail: 5990,
        sizes: ["32"],
        stock: { "32": 1 },
      },
      {
        id: "e",
        slug: "e",
        category: "cargo",
        fit: "Cargo",
        retail: 7500,
        sizes: ["32"],
        stock: { "32": 1 },
      },
    ];
    const picks = pickUpsell(jeans, [{ productId: "a", size: "32", quantity: 1 }], 10);
    expect(picks.map((p) => p.product.id)).toEqual(["d", "c", "b", "e"]);
  });
  it("vraća najviše n preporuka", () => {
    expect(pickUpsell(products, [{ productId: "j1", size: "32" }], 2)).toHaveLength(2);
  });
});

/** Izmišljena preporuka: broj po kroju; null znači da kroj ne odgovara. */
const adviser =
  (byFit: Record<string, string | null>) =>
  (p: { id: string; stock?: Record<string, number> | null }): ProductAdvice | null => {
    const fit = FIT_OF[p.id] ?? "Slim";
    if (!(fit in byFit)) return null;
    const size = byFit[fit];
    const inStock = !!size && (p.stock?.[size] ?? 0) > 0;
    return {
      state: !size ? "NO_FIT" : inStock ? "ESTIMATE" : "OUT_OF_STOCK",
      size,
      other: null,
      between: null,
      zones: null,
      reasons: [],
      noFit: size ? null : "butina-tesna",
      verified: false,
      basis: "visina-tezina",
      conflict: false,
      engine: "proba",
      measurements: 1,
      inStock,
    };
  };
const FIT_OF: Record<string, string> = {
  cropped: "Cropped",
  "rs-crna": "Regular Slim",
  "rs-ista-boja": "Regular Slim",
  "rs-bez-33": "Regular Slim",
  gleda: "Regular Slim",
  cargo: "Cargo",
  boot: "Bootcut",
};

describe("pickUpsell sa onim što znamo o kupcu", () => {
  const stock = (...sizes: string[]) => Object.fromEntries(sizes.map((s) => [s, 5]));
  const model = (id: string, extra: Partial<CatalogProduct> = {}): CatalogProduct => ({
    id,
    slug: id,
    name: id,
    category: "jeans",
    fit: "Slim",
    retail: 5990,
    sizes: ["32", "33", "34"],
    stock: stock("32", "33", "34"),
    color: "Plava",
    ...extra,
  });
  const anchor = model("gleda", { fit: "Regular Slim", color: "Tamno plava" });
  const catalog = [
    anchor,
    model("slim"),
    model("rs-ista-boja", { fit: "Regular Slim", color: "Tamno plava" }),
    model("rs-crna", { fit: "Regular Slim", color: "Crna" }),
    model("rs-bez-33", { fit: "Regular Slim", color: "Crna", stock: stock("32", "34") }),
    model("cropped", { fit: "Cropped" }),
    model("cargo", { category: "cargo", fit: "Cargo" }),
  ];
  const ids = (picks: ReturnType<typeof pickUpsell>) => picks.map((p) => p.product.id);

  it("gleda Regular Slim: prvo drugi Regular Slim, u drugoj boji, bez modela koji gleda", () => {
    const picks = pickUpsell(catalog, [], 10, { anchor });
    expect(ids(picks).slice(0, 3)).toEqual(["rs-crna", "rs-bez-33", "rs-ista-boja"]);
    expect(ids(picks)).not.toContain("gleda");
  });
  it("njegov broj: prvo modeli koji taj broj imaju; izabran je samo u istom kroju", () => {
    const picks = pickUpsell(catalog, [], 10, {
      anchor,
      size: "33",
      manual: { "Regular Slim": "33" },
    });
    expect(ids(picks).slice(0, 2)).toEqual(["rs-crna", "rs-ista-boja"]);
    expect(picks[0].size).toBe("33");
    expect(picks.find((p) => p.product.id === "slim")?.size).toBeNull();
    expect(picks.find((p) => p.product.id === "cropped")?.size).toBeNull();
    // Isti kroj bez njegovog broja ide iza drugih krojeva koji broj imaju.
    expect(ids(picks).indexOf("rs-bez-33")).toBeGreaterThan(ids(picks).indexOf("slim"));
    expect(picks.find((p) => p.product.id === "rs-bez-33")?.size).toBeNull();
  });
  it("gleda Cropped: Cropped; gleda cargo: cargo pre farmerki", () => {
    const cropped2 = [...catalog, model("cropped-2", { fit: "Cropped", color: "Crna" })];
    expect(ids(pickUpsell(cropped2, [], 1, { anchor: catalog[5] }))).toEqual(["cropped-2"]);
    const cargo2 = [...catalog, model("cargo-2", { category: "cargo", fit: "Cargo" })];
    expect(ids(pickUpsell(cargo2, [], 1, { anchor: catalog[6] }))).toEqual(["cargo-2"]);
  });
  it("pri istom kroju i broju: prvo model koji je otvarao, pa najprodavaniji", () => {
    const same = [
      anchor,
      model("a", { fit: "Regular Slim", color: "Crna" }),
      model("b", { fit: "Regular Slim", color: "Crna", bestseller: 1 }),
      model("c", { fit: "Regular Slim", color: "Crna" }),
    ];
    expect(ids(pickUpsell(same, [], 3, { anchor, viewed: ["c"] }))).toEqual(["c", "b", "a"]);
  });
  it("broj iz korpe važi za isti kroj, a poslednji broj bez kroja ne važi ni za jedan", () => {
    const inCart = [{ productId: "slim", size: "34", quantity: 1 }];
    const more = [...catalog, model("slim-2")];
    const picks = pickUpsell(more, inCart, 10, { size: "32" });
    const size = (id: string) => picks.find((p) => p.product.id === id)?.size;
    expect(size("slim-2")).toBe("34");
    expect(size("cropped")).toBeNull();
    expect(size("rs-crna")).toBeNull();
    expect(pickUpsell(catalog, [], 10, { size: "32" }).every((p) => p.size === null)).toBe(true);
  });
  it("svaki model dobija svoj broj po merama, uz trag; ručni izbor vodi samo u svom kroju", () => {
    const forProduct = adviser({ Cropped: "33", Slim: "32", "Regular Slim": "34" });
    const picks = pickUpsell(catalog, [], 10, {
      anchor,
      forProduct,
      manual: { Slim: "34" },
    });
    const pick = (id: string) => picks.find((p) => p.product.id === id)!;
    expect(pick("cropped").size).toBe("33");
    expect(pick("rs-crna").size).toBe("34");
    expect(pick("slim").size).toBe("34");
    expect(pick("slim").advice?.size).toBe("32");
  });
  it("broj iz korpe ne potiskuje preporuku, a model koji ne odgovara ide na kraj i bez broja", () => {
    const forProduct = adviser({ Slim: "33", Cropped: null, "Regular Slim": "34" });
    const inCart = [{ productId: "slim", size: "32", quantity: 1 }];
    const more = [
      ...catalog.filter((p) => p.category === "jeans"),
      model("slim-2"),
      model("boot", { fit: "Bootcut", stock: stock("34") }),
    ];
    const picks = pickUpsell(more, inCart, 10, { forProduct });
    expect(picks.find((p) => p.product.id === "slim-2")?.size).toBe("33");
    expect(picks[picks.length - 1]).toMatchObject({ product: { id: "cropped" }, size: null });
    // Kupac je u tom kroju ipak sam uzeo broj: poštujemo ga.
    const his = pickUpsell(more, inCart, 10, { forProduct, manual: { Cropped: "33" } });
    expect(his.find((p) => p.product.id === "cropped")?.size).toBe("33");
    expect(his[his.length - 1].product.id).toBe("boot");
  });
});

describe("addOneEffect", () => {
  const pair = { price: 5990, quantity: 1 };
  it("drugi par: EXIT DUO, doplata 5.000 din", () => {
    expect(addOneEffect([pair], 0, 5990)).toEqual({
      saving: 990,
      totalIncrease: 5000,
      discountAfter: 990,
      bundleAfter: "EXIT DUO",
    });
  });
  it("treći par: EXIT TRIO, doplata 4.000 din", () => {
    expect(addOneEffect([{ price: 5990, quantity: 2 }], 0, 5990)).toEqual({
      saving: 1990,
      totalIncrease: 4000,
      discountAfter: 2980,
      bundleAfter: "EXIT TRIO",
    });
  });
  it("četvrti par ne donosi novu uštedu, peti opet da", () => {
    expect(addOneEffect([{ price: 5990, quantity: 3 }], 0, 5990).saving).toBe(0);
    expect(addOneEffect([{ price: 5990, quantity: 4 }], 0, 5990)).toMatchObject({
      saving: 990,
      bundleAfter: "EXIT TRIO + EXIT DUO",
    });
  });
  it("skuplji model u paketu: ista ušteda, veća doplata", () => {
    expect(addOneEffect([pair], 0, 7500)).toMatchObject({ saving: 990, totalIncrease: 6510 });
  });
  it("model koji ne učestvuje u ponudi ne otvara paket", () => {
    expect(addOneEffect([pair], 0, 5990, false)).toMatchObject({ saving: 0, bundleAfter: null });
  });
  it("točak od 15% je povoljniji od DUO: važi točak, paket se ne nudi", () => {
    const r = addOneEffect([pair], 15, 5990);
    expect(r.bundleAfter).toBeNull();
    expect(r.saving).toBe(900);
  });
  it("stavke korpe: model isključen iz ponude se ne broji", () => {
    expect(
      bundleLines([
        { unitPrice: 5990, quantity: 1 },
        { unitPrice: 7500, quantity: 2, bundle: false },
      ]),
    ).toEqual([
      { price: 5990, quantity: 1, eligible: true },
      { price: 7500, quantity: 2, eligible: false },
    ]);
  });
});

describe("prikaz u korpi", () => {
  it("piše iznos sa tačkom za hiljade i oznakom dinara", () => {
    expect(din(5990)).toBe("5.990 din");
    expect(din(11980.4)).toBe("11.980 din");
    expect(din(0)).toBe("0 din");
  });
  it("bira srpski oblik imenice uz broj", () => {
    expect(itemsLabel(1)).toBe("1 artikal");
    expect(itemsLabel(2)).toBe("2 artikla");
    expect(itemsLabel(4)).toBe("4 artikla");
    expect(itemsLabel(5)).toBe("5 artikala");
    expect(itemsLabel(11)).toBe("11 artikala");
    expect(itemsLabel(12)).toBe("12 artikala");
    expect(itemsLabel(21)).toBe("21 artikal");
    expect(itemsLabel(22)).toBe("22 artikla");
    expect(plural(1, "komad", "komada", "komada")).toBe("komad");
    expect(plural(3, "komad", "komada", "komada")).toBe("komada");
  });
});

describe("prettyPhone", () => {
  it("srpski mobilni piše u čitljivom obliku", () => {
    expect(prettyPhone("0641234567")).toBe("064 123 4567");
    expect(prettyPhone("064/123-45-67")).toBe("064 123 4567");
    expect(prettyPhone("065371671")).toBe("065 371 671");
    expect(prettyPhone("+381 64 1234567")).toBe("064 123 4567");
    expect(prettyPhone("00381641234567")).toBe("064 123 4567");
  });
  it("ostavlja strane, fiksne i nepotpune brojeve kako su upisani", () => {
    expect(prettyPhone("+387 61 123 456")).toBe("+387 61 123 456");
    expect(prettyPhone("011 123 4567")).toBe("011 123 4567");
    expect(prettyPhone("064 12")).toBe("064 12");
    expect(prettyPhone("")).toBe("");
  });
});
