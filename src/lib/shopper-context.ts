// Šta kupac radi na sajtu, zapamćeno samo na njegovom uređaju: koje je modele otvarao
// (recent.ts) i koji broj je sam izabrao, po kroju. Ništa se ne šalje serveru.
//
// Broj koji je kupac izabrao rukom i broj po njegovim merama su dve odvojene stvari (vlasnik,
// 29. 12. 2026). Ručni izbor važi samo za modele istog kroja i preporuka ga nikad ne menja; za
// ostale krojeve važi preporuka za taj model, a bez nje kupac sam bira. Isto pravilo koriste strana
// modela, katalog, korpa, EXIT DUO i EXIT TRIO (`knownSize`), pa jedan model svuda ima isti broj.
import { acceptable, type StockedProduct } from "@/lib/fit/resolve";
import type { ProductAdvice } from "@/lib/fit/types";
import { readViewed } from "@/lib/recent";

const SIZE_KEY = "exit_size_v1";
const isSize = (v: unknown): v is string => typeof v === "string" && /^\d{2}$/.test(v);

/** Kroj → broj koji je kupac u njemu sam izabrao. */
export type ManualSizes = Record<string, string>;
type Saved = { last: string | null; fits: ManualSizes };

/** Kroj za pamćenje broja. Chino „Slim“ i farmerke „Slim“ nisu isti kroj. */
export const sizeFit = (p: { fit?: string | null; category?: string | null }): string | null =>
  !p.fit
    ? null
    : !p.category || /^(jeans|farmerke)$/i.test(p.category)
      ? p.fit
      : `${p.category.toLowerCase()}:${p.fit}`;

/** Do 30. 12. 2026. pisao se samo broj, bez kroja: takav zapis je nagoveštaj, ne izbor. */
export function parseSizes(raw: string | null): Saved {
  const none: Saved = { last: null, fits: {} };
  if (!raw) return none;
  if (isSize(raw)) return { last: raw, fits: {} };
  try {
    const v = JSON.parse(raw) as { last?: unknown; fits?: unknown } | null;
    if (!v || typeof v !== "object") return none;
    const fits = v.fits && typeof v.fits === "object" ? Object.entries(v.fits) : [];
    return {
      last: isSize(v.last) ? v.last : null,
      fits: Object.fromEntries(fits.filter((f): f is [string, string] => isSize(f[1]))),
    };
  } catch {
    return none;
  }
}

function read(): Saved {
  try {
    return parseSizes(localStorage.getItem(SIZE_KEY));
  } catch {
    return { last: null, fits: {} };
  }
}

function write(saved: Saved): void {
  try {
    localStorage.setItem(SIZE_KEY, JSON.stringify(saved));
  } catch {
    /* privatni režim ili pun prostor: bez pamćenja */
  }
}

/** Broj koji je kupac poslednji uzeo, bez obzira na kroj. Samo nagoveštaj: ne bira se sam. */
export const readSize = (): string | null => read().last;

/**
 * Pamti broj. Sa krojem (`sizeFit`) je to ručni izbor, koji važi za sve modele tog kroja; bez kroja
 * ostaje samo nagoveštaj i ne dira ono što je kupac birao po krojevima.
 */
export function rememberSize(size: string, fit?: string | null): void {
  if (!isSize(size)) return;
  const saved = read();
  write({ last: size, fits: fit ? { ...saved.fits, [fit]: size } : saved.fits });
}

/** Kupac je prihvatio preporuku: za taj kroj opet važi broj po merama, ne raniji ručni izbor. */
export function followAdviceFor(fit: string | null): void {
  const saved = read();
  if (!fit || !(fit in saved.fits)) return;
  const fits = { ...saved.fits };
  delete fits[fit];
  write({ ...saved, fits });
}

export type ShopperContext = { viewed: string[]; size: string | null; manual: ManualSizes };
export const NO_CONTEXT: ShopperContext = { viewed: [], size: null, manual: {} };

export function readShopperContext(): ShopperContext {
  const { last, fits } = read();
  return { viewed: readViewed(), size: last, manual: fits };
}

// --- Koji broj ide uz koji model --------------------------------------------

type Sized = {
  id: string | null;
  fit?: string | null;
  category?: string | null;
  stock?: Record<string, number> | null;
};
type ForProduct = (p: StockedProduct) => ProductAdvice | null;

export type KnownSize = {
  /** Broj koji sme odmah da stoji uz model, ili null: kupac ga bira sam. */
  size: string | null;
  by: "rucno" | "mere" | null;
  /** Završena preporuka za ovaj model (za trag uz korpu i za poruku), ako je ima. */
  advice: ProductAdvice | null;
};

const has = (p: Sized, size: string) => (p.stock?.[size] ?? 0) > 0;

/**
 * Broj za jedan model: ručni izbor za isti kroj, inače preporuka baš za taj model, inače ništa.
 * Broj sa drugog kroja se nikad ne prenosi. Kad ručno izabranog broja nema na stanju, ne biramo
 * drugi umesto njega.
 */
export function knownSize(
  product: Sized,
  manual: ManualSizes,
  forProduct?: ForProduct | null,
): KnownSize {
  const advice = (product.id && forProduct?.({ id: product.id, stock: product.stock })) || null;
  const own = manual[sizeFit(product) ?? ""];
  if (own) {
    const size = has(product, own) ? own : null;
    return { size, by: size ? "rucno" : null, advice };
  }
  const size = acceptable(advice);
  return { size, by: size ? "mere" : null, advice };
}

/** Za ovaj model još nemamo izmerene brojeve (chino, cargo, bootcut dok se ne unesu). */
export const notMeasured = (a: ProductAdvice | null): boolean => a?.noFit === "nema-mera";

/** Motor kaže da nijedan broj ovog modela ne odgovara; model bez mera ne spada ovde. */
export const wontFit = (a: ProductAdvice | null): boolean =>
  a?.state === "NO_FIT" && !notMeasured(a);

/**
 * Broj za sledeći par uz već kupljen (isto pravilo kao predlozi u korpi): ručni izbor, pa preporuka
 * za ovaj model, a bez nje kupljen broj, samo u istom kroju. Inače `null`: kupac bira sam.
 */
export function sizeAfter(
  bought: { fit: string | null; size: string },
  product: Sized,
  manual: ManualSizes,
  forProduct?: ForProduct | null,
): KnownSize {
  const known = knownSize(product, manual, forProduct);
  const fit = sizeFit(product);
  const unknown = !manual[fit ?? ""] && (!known.advice || notMeasured(known.advice));
  return unknown && fit && fit === bought.fit && has(product, bought.size)
    ? { ...known, size: bought.size, by: null }
    : known;
}

/**
 * Najviše `n` drugih modela koji su i sami prošli proveru i imaju kupčev broj na stanju: prvo isti
 * kroj, pa krojevi redom kojim mu odgovaraju.
 */
export function modelsThatFit<T extends Sized & { active?: boolean | null }>(
  products: T[],
  current: Sized,
  fits: { fit: string }[],
  forProduct: ForProduct,
  n = 2,
): { product: T; size: string }[] {
  const rank = (p: T) => {
    if (p.fit && p.fit === current.fit) return -1;
    const at = fits.findIndex((f) => f.fit === p.fit);
    return at < 0 ? fits.length : at;
  };
  return products
    .filter((p) => p.id && p.id !== current.id && p.active !== false)
    .flatMap((product) => {
      const size = acceptable(forProduct({ id: product.id!, stock: product.stock }));
      return size ? [{ product, size }] : [];
    })
    .sort((a, b) => rank(a.product) - rank(b.product))
    .slice(0, n);
}

// --- Izabran broj na strani modela -------------------------------------------

export type SizePick = {
  size: string | null;
  /**
   * „rucno“: kupac je dodirnuo broj; „proslo“: u istom kroju ga je ranije sam birao; „mere“: stoji
   * preporučen broj i prati preporuku. „proslo“ bez broja: njegovog broja u ovom modelu nema.
   */
  by: "rucno" | "proslo" | "mere" | null;
};
export const NO_PICK: SizePick = { size: null, by: null };

/** Pri otvaranju modela: samo ručni izbor za isti kroj. */
export function firstPick(product: Sized, manual: ManualSizes): SizePick {
  const own = manual[sizeFit(product) ?? ""];
  return own ? { size: has(product, own) ? own : null, by: "proslo" } : NO_PICK;
}

/**
 * Izabran broj posle preporuke. `advised`: undefined dok se računa, null kad je gotovo a nijedan
 * broj ne može sam da se izabere. Ručni izbor se vraća netaknut; broj po merama prati svaku novu
 * preporuku, a bez nje se skida (ne sme da piše „po tvojim merama“). `asked`: kupac je otvorio
 * savetnik, pa broj uzima dugmetom i ne biramo ga umesto njega.
 */
export function followAdvice(
  pick: SizePick,
  advised: string | null | undefined,
  asked: boolean,
): SizePick {
  if (advised === undefined || pick.by === "rucno" || pick.by === "proslo") return pick;
  if (pick.by === null) return advised && !asked ? { size: advised, by: "mere" } : pick;
  if (!advised) return NO_PICK;
  return advised === pick.size ? pick : { size: advised, by: "mere" };
}

/** Preporučen broj koji se kupcu samo nudi, jer je izabrao drugi ili nijedan. */
export const offeredSize = (pick: SizePick, advised: string | null | undefined): string | null =>
  advised && pick.by !== "mere" && advised !== pick.size ? advised : null;

export const byMeasuresText = (size: string) => `Po tvojim merama je ${size}`;
