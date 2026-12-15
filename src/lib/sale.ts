// Sniženje, znak u uglu fotografije i ponuda za 2 komada, sa istinitim brojevima.
//
// Zakon o trgovini (izmene, „Sl. glasnik RS“ 35/2026, čl. 37 st. 3–5): uz sniženu cenu ističe se
// prethodna cena, a to je najniža cena po kojoj je model nuđen u 30 dana pre početka sniženja.
// Prethodnu cenu i početak sniženja upisuje baza (supabase/migrations/20261215090000_snizenje_po_zakonu.sql)
// kad vlasnik u adminu uključi „Na sniženju“ i spusti cenu; ovde se samo prikazuju. Prethodna
// cena se nikad ne računa iz sadašnje: to je bilo lažno sniženje („−40%“ iz Lovable-a).

import { BUNDLE, bestDiscount } from "@/lib/discounts";

/**
 * Vlasnik, 15. 12. 2026: „ni jedna cena ne sme da bude niža od 5.990 din“ — maloprodajna cena
 * svakog modela, i na sniženju. Isto čuva baza (products_retail_najmanje_5990).
 */
export const MIN_PRICE = 5990;

/** Poruka za admin kad je MPC ispod najniže dozvoljene, inače null. */
export function priceFloorError(retail: number): string | null {
  return Number(retail) >= MIN_PRICE
    ? null
    : `MPC ne sme biti niža od ${din(MIN_PRICE)}, ni na sniženju (odluka vlasnika 15. 12. 2026).`;
}

/** Znak sniženja se gasi sam posle 60 dana od početka. */
export const SALE_MAX_DAYS = 60;
/** Koliko dana od dodavanja u katalog model nosi znak „Novo“. */
export const NEW_DAYS = 30;
const DAY = 86_400_000;

type Money = number | string | null | undefined;

export type SaleFields = {
  retail: Money;
  on_sale?: boolean | null;
  sale_reference_price?: Money;
  sale_started_at?: string | null;
};

export type Sale = {
  /** Sadašnja (snižena) cena. */
  price: number;
  /** Prethodna cena: najniža u 30 dana pre početka sniženja. */
  reference: number;
  /** Procenat sniženja, zaokružen na niže da nikad ne bude veći od stvarnog. */
  pct: number;
  /** Ušteda u dinarima. */
  saved: number;
};

/** Sniženje koje se sme prikazati, ili null. */
export function saleInfo(p: SaleFields, now: Date = new Date()): Sale | null {
  if (!p.on_sale) return null;
  const price = Number(p.retail);
  const reference = Number(p.sale_reference_price);
  if (!(price > 0) || !(reference > price)) return null;
  const since = p.sale_started_at ? Date.parse(p.sale_started_at) : NaN;
  if (!Number.isFinite(since)) return null;
  const age = now.getTime() - since;
  if (age < -DAY || age > SALE_MAX_DAYS * DAY) return null;
  const pct = Math.floor(((reference - price) / reference) * 100);
  if (pct < 1) return null;
  return { price, reference, pct, saved: reference - price };
}

/** Model je u katalogu kraće od NEW_DAYS dana. */
export function isNew(createdAt: string | null | undefined, now: Date = new Date()): boolean {
  const t = createdAt ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(t)) return false;
  const age = now.getTime() - t;
  return age >= 0 && age <= NEW_DAYS * DAY;
}

export type BadgeKind = "soldout" | "sale" | "bestseller" | "new" | "bundle";
export type Badge = { kind: BadgeKind; label: string; title: string };

export const BUNDLE_BADGE = `−${BUNDLE.pct}% za ${BUNDLE.minQty} kom`;

/**
 * Jedan znak u gornjem desnom uglu fotografije, uvek sa istinitim sadržajem:
 * rasprodato → stvarno sniženje → najprodavanije (iz porudžbina) → novo u katalogu →
 * popust na 2 komada (važi za svaki model).
 */
export function productBadge(
  p: SaleFields & { created_at?: string | null; bestseller?: number | null },
  soldOut: boolean,
  now: Date = new Date(),
): Badge {
  if (soldOut)
    return {
      kind: "soldout",
      label: "Rasprodato",
      title: "Nijedna veličina trenutno nije dostupna",
    };
  const sale = saleInfo(p, now);
  if (sale) {
    return {
      kind: "sale",
      label: `−${sale.pct}%`,
      title: `Sniženo sa ${din(sale.reference)} (najniža cena u 30 dana pre sniženja) na ${din(sale.price)}`,
    };
  }
  if (p.bestseller) {
    return {
      kind: "bestseller",
      label: "Najprodavanije",
      title: "Među najprodavanijim modelima u poslednjih 60 dana (iz stvarnih porudžbina)",
    };
  }
  if (isNew(p.created_at, now))
    return { kind: "new", label: "Novo", title: "Novi model u katalogu" };
  return {
    kind: "bundle",
    label: BUNDLE_BADGE,
    title: `${BUNDLE.pct}% popusta na celu porudžbinu od ${BUNDLE.minQty} komada`,
  };
}

/** Koliko se plaća za 2 komada ovog modela, po istom pravilu kao korpa i server. */
export function bundleExample(price: number) {
  const qty = BUNDLE.minQty;
  const subtotal = Math.round(price) * qty;
  const discount = bestDiscount(subtotal, qty, 0);
  return {
    qty,
    pct: discount.pct,
    subtotal,
    saved: discount.amount,
    total: subtotal - discount.amount,
  };
}

/** Kad su dostupne još najviše dve veličine od bar tri: koje (iz stvarnog stanja). */
export function fewSizesLeft(stock: Record<string, number> | null | undefined): string[] | null {
  const sizes = Object.keys(stock ?? {});
  const left = sizes
    .filter((s) => (stock?.[s] ?? 0) > 0)
    .sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  return sizes.length >= 3 && left.length > 0 && left.length <= 2 ? left : null;
}

/** "5.990 din" */
export const din = (n: number) => `${Math.round(Number(n) || 0).toLocaleString("sr-RS")} din`;
