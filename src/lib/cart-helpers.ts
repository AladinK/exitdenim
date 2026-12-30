import { bestDiscount } from "@/lib/discounts";
import type { BundleLine } from "@/lib/bundle-pricing";
import type { StockedProduct } from "@/lib/fit/resolve";
import type { ProductAdvice } from "@/lib/fit/types";
import { knownSize, notMeasured, sizeFit, wontFit, type ManualSizes } from "@/lib/shopper-context";

// Pomoćne funkcije korpe i kase: količine, stanje artikala prema katalogu,
// provera telefona i okvirni datum isporuke. Bez zavisnosti od Reacta, da se lako testiraju.

/** Najviše komada istog modela i veličine u jednoj stavki korpe. */
export const MAX_QTY_PER_LINE = 10;

export function clampQty(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(MAX_QTY_PER_LINE, Math.floor(n)));
}

export const lineKey = (i: { productId: string; size: string }) => `${i.productId}:${i.size}`;

/** Iznos u dinarima kako ga prikazuju korpa i kasa: "5.990 din". */
export const din = (n: number) => `${Math.round(Number(n) || 0).toLocaleString("sr-RS")} din`;

/**
 * Oblik imenice uz broj, po srpskom pravilu: 1 artikal, 2–4 artikla, 5 i više artikala;
 * 11–14 uvek kao "mnogo" (11 artikala), a 21, 31… kao jedan (21 artikal).
 */
export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = Math.abs(n) % 10;
  const m100 = Math.abs(n) % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/** "1 artikal", "3 artikla", "5 artikala". */
export const itemsLabel = (n: number) => `${n} ${plural(n, "artikal", "artikla", "artikala")}`;

/** Deo proizvoda iz kataloga koji korpi treba. */
export type CatalogProduct = {
  id: string | null;
  sku?: string | null;
  slug?: string | null;
  name?: string | null;
  category?: string | null;
  fit?: string | null;
  retail?: number | string | null;
  sizes?: string[] | null;
  active?: boolean | null;
  image_url?: string | null;
  stock?: Record<string, number> | null;
  /** false kad model ne učestvuje u paketima EXIT DUO / EXIT TRIO. */
  bundle_offer?: boolean | null;
  color?: string | null;
  /** Mesto među najprodavanijim modelima (iz stvarnih porudžbina), inače null. */
  bestseller?: number | null;
};

export type LineStatus = "ok" | "soldOut" | "unavailable";
export type LineInfo = {
  status: LineStatus;
  /** Veličine modela; inStock je null kada stanje nije poznato. */
  sizes: { size: string; inStock: boolean | null }[];
  /** Kroj, za pamćenje broja koji kupac promeni u korpi (`sizeFit`). */
  fit?: string | null;
};

/**
 * Stanje jedne stavke prema katalogu. null znači da katalog još nije stigao.
 * Ako provera stanja nije uspela (prazna mapa stanja), veličina se ne proglašava rasprodatom:
 * server ionako proverava stanje pri upisu porudžbine.
 */
export function lineInfo(
  item: { productId: string; size: string },
  products: CatalogProduct[] | undefined | null,
): LineInfo | null {
  if (!products) return null;
  const p = products.find((x) => x.id === item.productId);
  if (!p || p.active === false) return { status: "unavailable", sizes: [] };
  const stockKnown = !!p.stock && Object.keys(p.stock).length > 0;
  const sizes = (p.sizes ?? []).map((size) => ({
    size,
    inStock: stockKnown ? (p.stock?.[size] ?? 0) > 0 : null,
  }));
  const own = sizes.find((s) => s.size === item.size);
  const fit = sizeFit(p);
  if (!own) return { status: "soldOut", sizes, fit };
  return { status: own.inStock === false ? "soldOut" : "ok", sizes, fit };
}

/** Telefon: samo cifre (i + na početku). Dozvoljeno 8 do 15 cifara. */
export function isValidPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  // Domaći mobilni: 06x i 6–7 cifara.
  const local = nationalPhone(value);
  if (/^06/.test(local) && (local.length < 9 || local.length > 10)) return false;
  return digits.length >= 8 && digits.length <= 15 && !/[^\d\s+()./-]/.test(value.trim());
}

const COUNTRY_CODES = ["381", "387", "382", "383", "385", "386", "389"];

/** Isti broj napisan na različite načine (+381 64…, 0038164…, 064/…) svodi se na 064…. */
export function nationalPhone(value: string): string {
  let d = value.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  const cc = COUNTRY_CODES.find((c) => d.startsWith(c) && d.length > c.length + 6);
  if (cc) d = "0" + d.slice(cc.length);
  return d;
}

/**
 * Srpski mobilni broj zapisan u čitljivom obliku, "064 123 4567", kad kupac napusti polje.
 * Menja samo brojeve koji su sigurno srpski mobilni (06…, +3816…, 003816…); sve ostalo
 * (fiksni, strani) ostaje kako je upisano, da se pozivni broj druge zemlje ne izgubi.
 */
export function prettyPhone(value: string): string {
  const compact = value.trim().replace(/[\s()./-]/g, "");
  let national: string | null = null;
  if (/^06\d{7,8}$/.test(compact)) national = compact;
  else if (/^\+3816\d{7,8}$/.test(compact)) national = "0" + compact.slice(4);
  else if (/^003816\d{7,8}$/.test(compact)) national = "0" + compact.slice(5);
  if (!national) return value;
  return `${national.slice(0, 3)} ${national.slice(3, 6)} ${national.slice(6)}`;
}

export function samePhone(a: string, b: string): boolean {
  const x = nationalPhone(a);
  const y = nationalPhone(b);
  return x.length >= 8 && x === y;
}

const DAY = ["ned", "pon", "uto", "sre", "čet", "pet", "sub"];

export function addBusinessDays(from: Date, n: number): Date {
  const d = new Date(from.getTime());
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    const wd = d.getDay();
    if (wd !== 0 && wd !== 6) added++;
  }
  return d;
}

/**
 * Okvirni rok isporuke, podrazumevano 2 do 5 radnih dana od danas (slanje 1–2 + kurir
 * 1–3), npr. "pon 1.12. – čet 4.12.". Paket koji je već kod kurira: 1 do 3 radna dana.
 */
export function deliveryWindow(now: Date = new Date(), fromDays = 2, toDays = 5): string {
  const fmt = (d: Date) => `${DAY[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`;
  return `${fmt(addBusinessDays(now, fromDays))} – ${fmt(addBusinessDays(now, toDays))}`;
}

export type UpsellPick = {
  product: CatalogProduct;
  /** Broj baš za ovaj model, ako ga znamo i ima ga na stanju (jedan dodir za dodavanje). */
  size: string | null;
  sizes: { size: string; inStock: boolean | null }[];
  /** Preporuka za ovaj model, kao trag uz stavku u korpi. */
  advice: ProductAdvice | null;
};

const isJeans = (p: CatalogProduct) =>
  ["jeans", "farmerke"].includes(String(p.category ?? "").toLowerCase()) && p.fit !== "Cargo";

/**
 * Šta znamo o kupcu sa ovog uređaja (vlasnik, 15. 12. 2026: „sve da bude automatski“, da
 * kupac ne mora da razmišlja i klikće). Ništa od ovoga se ne šalje serveru.
 */
export type UpsellContext = {
  /** Model koji kupac upravo gleda (stranica proizvoda): predlog prati njegov kroj. */
  anchor?: CatalogProduct | null;
  /** Slugovi modela koje je kupac otvarao, najskoriji prvi. */
  viewed?: string[];
  /** Broj koji je poslednji uzeo, bilo gde: utiče samo na redosled, nikad se ne bira sam. */
  size?: string | null;
  /** Brojevi koje je sam izabrao, po kroju. */
  manual?: ManualSizes;
  /** Preporuka za svaki model, iz istog završenog računanja kao na ostalim stranama. */
  forProduct?: ((p: StockedProduct) => ProductAdvice | null) | null;
};

/**
 * Preporuke za korpu, e-mailove i pakete DUO / TRIO: modeli koji nisu u korpi i imaju bar jednu
 * veličinu na stanju. Redosled, od najjačeg:
 * 1. farmerke (najbolja marža, vlasnik 30. 11. 2026); na stranici proizvoda umesto toga ista
 *    kategorija kao model koji kupac gleda (uz cargo ide cargo);
 * 2. za model znamo kupčev broj i ima ga (dodaje se jednim dodirom);
 * 3. isti kroj kao model koji gleda, odnosno kao u korpi (gleda Regular Slim: još jedan
 *    Regular Slim; gleda Cropped: Cropped);
 * 4. model koji je kupac već otvarao;
 * 5. najprodavaniji modeli (iz stvarnih porudžbina);
 * 6. druga boja od one koju već uzima (drugi par u drugoj boji);
 * inače redosled iz kataloga. Model koji mu po merama ne odgovara ide na kraj.
 *
 * Svaki model dobija SVOJ broj (`knownSize`); broj iz korpe se prenosi samo na isti kroj. Kad broj
 * ne znamo, kupac ga bira.
 */
export function pickUpsell(
  products: CatalogProduct[],
  items: { productId: string; size: string; quantity?: number }[],
  n: number,
  context: UpsellContext = {},
): UpsellPick[] {
  const anchor = context.anchor ?? null;
  const inCart = new Set(items.map((i) => i.productId));
  const sizeWeight = new Map<string, number>();
  for (const i of items) sizeWeight.set(i.size, (sizeWeight.get(i.size) ?? 0) + (i.quantity ?? 1));
  const cartSize = [...sizeWeight.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  // Nagoveštaj za redosled: na strani modela broj sa te strane, u korpi broj koji je već u njoj.
  const hint = (anchor ? context.size || cartSize : cartSize || context.size) ?? null;
  // Broj iz korpe važi za isti kroj samo kad ne znamo ništa bolje.
  const cartByFit = new Map<string, string>();
  for (const i of items) {
    const fit = sizeFit(products.find((p) => p.id === i.productId) ?? {});
    if (fit && !cartByFit.has(fit)) cartByFit.set(fit, i.size);
  }
  const mine = products.filter((p) => p.id && (inCart.has(p.id) || p.id === anchor?.id));
  const fits = new Set(
    (anchor?.fit ? [anchor] : mine).filter((p) => p.fit).map((p) => p.fit as string),
  );
  const colors = new Set(mine.filter((p) => p.color).map((p) => String(p.color).toLowerCase()));
  const viewed = new Set(context.viewed ?? []);
  const scored: (UpsellPick & { score: number; order: number })[] = [];
  products.forEach((p, order) => {
    if (!p.id || inCart.has(p.id) || p.id === anchor?.id) return;
    if (p.active === false || !(Number(p.retail) > 0) || !p.slug) return;
    const stockKnown = !!p.stock && Object.keys(p.stock).length > 0;
    const sizes = (p.sizes ?? []).map((size) => ({
      size,
      inStock: stockKnown ? (p.stock?.[size] ?? 0) > 0 : null,
    }));
    if (!sizes.some((s) => s.inStock !== false)) return;
    const inStock = (size: string | null | undefined) =>
      !!size && sizes.some((s) => s.size === size && s.inStock !== false);
    const known = knownSize(p, context.manual ?? {}, context.forProduct);
    const fit = sizeFit(p) ?? "";
    // Bez ručnog izbora i bez preporuke za ovaj model: broj iz korpe za isti kroj, a redosled
    // prati broj koji inače uzima.
    const unknown = !context.manual?.[fit] && (!known.advice || notMeasured(known.advice));
    const fromCart = unknown && inStock(cartByFit.get(fit)) ? cartByFit.get(fit)! : null;
    const own = known.size ?? fromCart;
    const sameSize = !!own || (unknown && inStock(hint));
    const sameFit = !!p.fit && fits.has(p.fit);
    const first = anchor ? p.category === anchor.category : isJeans(p);
    const otherColor = colors.size > 0 && !!p.color && !colors.has(String(p.color).toLowerCase());
    scored.push({
      product: p,
      size: own,
      sizes,
      advice: known.advice,
      score:
        (!own && wontFit(known.advice) ? -64 : 0) +
        (first ? 32 : 0) +
        (sameSize ? 16 : 0) +
        (sameFit ? 8 : 0) +
        (viewed.has(p.slug) ? 4 : 0) +
        (p.bestseller ? 2 : 0) +
        (otherColor ? 1 : 0),
      order,
    });
  });
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored
    .slice(0, n)
    .map(({ product, size, sizes, advice }) => ({ product, size, sizes, advice }));
}

/** Stavke korpe u obliku koji traži obračun paketa. */
export function bundleLines(
  items: { unitPrice: number; quantity: number; bundle?: boolean | null }[],
): BundleLine[] {
  return items.map((i) => ({
    price: i.unitPrice,
    quantity: i.quantity,
    eligible: i.bundle !== false,
  }));
}

/**
 * Šta još jedan par po ceni `price` radi porudžbini, po istom pravilu kao korpa i server:
 * koliko se zaista doplaćuje za njega i koliko paket tada štedi.
 * Primer: 1 par od 5.990 din u korpi, dodaje se drugi od 5.990 → EXIT DUO, doplata 5.000 din;
 * treći par → EXIT TRIO, doplata 4.000 din.
 */
export function addOneEffect(
  lines: BundleLine[],
  wheelPct: number,
  price: number,
  eligible: boolean = true,
) {
  const before = bestDiscount(lines, wheelPct);
  const after = bestDiscount([...lines, { price, quantity: 1, eligible }], wheelPct);
  const saving = Math.max(0, after.amount - before.amount);
  return {
    /** Koliko dodatni par štedi u odnosu na njegovu pojedinačnu cenu. */
    saving,
    /** Koliko se za dodatni par zaista doplaćuje. */
    totalIncrease: price - saving,
    /** Popust na celu porudžbinu posle dodavanja. */
    discountAfter: after.amount,
    /** Paket koji tada važi („EXIT DUO“…), kad je paket povoljniji od točka. */
    bundleAfter: after.source === "bundle" ? after.bundle.label : null,
  };
}
