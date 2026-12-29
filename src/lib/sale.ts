// Sniženje, uvodna cena, znak u uglu fotografije i paketi, sa istinitim brojevima.
//
// Zakon o trgovini (izmene, „Sl. glasnik RS“ 35/2026, čl. 37 st. 3–5): uz sniženu cenu ističe se
// prethodna cena, a to je najniža cena po kojoj je model nuđen u 30 dana pre početka sniženja.
// Prethodnu cenu i početak sniženja upisuje baza (supabase/migrations/20261215090000_snizenje_po_zakonu.sql)
// kad vlasnik u adminu uključi „Na sniženju“ i spusti cenu; ovde se samo prikazuju. Prethodna
// cena se nikad ne računa iz sadašnje: to je bilo lažno sniženje („−40%“ iz Lovable-a).
//
// Uvodna cena (promotivna prodaja, čl. 36 istog zakona): roba koja se prvi put uvodi u ponudu
// sme da se nudi po nižoj ceni od redovne koja sledi, najduže 60 dana. Vlasnik u adminu upisuje
// redovnu cenu i datum do kog uvodna važi; posle tog datuma baza sama podiže cenu na redovnu
// (supabase/migrations/20261215130000_paketi_i_uvodna_cena.sql). Redovna cena se nikad ne
// precrtava: to nije prethodna cena.

import { bundleOptions } from "@/lib/bundle-pricing";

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

/** Promotivna prodaja novog modela traje najduže 60 dana od uvođenja u ponudu. */
export const INTRO_MAX_DAYS = 60;

/** Današnji datum u Beogradu, „2026-12-15“. */
export function belgradeDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Belgrade",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** „12. 2. 2027.“ iz „2027-02-12“. */
export function dateLabel(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return `${d}. ${m}. ${y}.`;
}

export type IntroFields = SaleFields & {
  intro_regular_price?: Money;
  intro_until?: string | null;
};

export type Intro = {
  /** Sadašnja, uvodna cena. */
  price: number;
  /** Redovna cena koja važi posle uvodnog perioda. */
  regular: number;
  /** Koliko je uvodna cena niža od redovne. */
  saved: number;
  /** Koliko je procenata uvodna cena niža od redovne, zaokruženo na niže. */
  pct: number;
  /** Poslednji dan uvodne cene, „2027-02-12“. */
  until: string;
  untilLabel: string;
};

/** Uvodna cena koja se sme prikazati, ili null (i kad je model na stvarnom sniženju). */
export function introInfo(p: IntroFields, now: Date = new Date()): Intro | null {
  const until = typeof p.intro_until === "string" ? p.intro_until.slice(0, 10) : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return null;
  const price = Number(p.retail);
  const regular = Number(p.intro_regular_price);
  if (!(price > 0) || !(regular > price)) return null;
  if (until < belgradeDate(now)) return null;
  if (saleInfo(p, now)) return null;
  return {
    price,
    regular,
    saved: regular - price,
    pct: Math.floor(((regular - price) / regular) * 100),
    until,
    untilLabel: dateLabel(until),
  };
}

/** Model je u katalogu kraće od NEW_DAYS dana. */
export function isNew(createdAt: string | null | undefined, now: Date = new Date()): boolean {
  const t = createdAt ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(t)) return false;
  const age = now.getTime() - t;
  return age >= 0 && age <= NEW_DAYS * DAY;
}

export type BadgeKind = "soldout" | "sale" | "intro" | "bestseller" | "new" | "bundle";
export type Badge = {
  kind: BadgeKind;
  label: string;
  title: string;
  /**
   * Procenat za okrugli znak („−29%“): stvarno sniženje (prema prethodnoj ceni iz baze) ili
   * promotivna cena novog modela (prema redovnoj ceni koja sledi). U krugu je samo procenat
   * (direktor, 15. 12. 2026); na šta se odnosi piše uz cenu.
   */
  pct?: string;
};

/** Znak paketa za model po ceni `price`: „2 za 10.990 din“ (EXIT DUO). */
export function bundleBadge(price: number): Badge | null {
  const duo = bundleOptions(price).find((o) => o.key === "duo");
  if (!duo || duo.saving <= 0) return null;
  return {
    kind: "bundle",
    label: `2 za ${din(duo.total)}`,
    title: `${duo.name}: 2 para po izboru za ${din(duo.total)}, ${din(duo.saving)} manje nego zasebno`,
  };
}

/**
 * Jedan znak u gornjem desnom uglu fotografije, uvek sa istinitim sadržajem:
 * rasprodato → stvarno sniženje → uvodna cena (do datuma) → najprodavanije (iz porudžbina) →
 * novo u katalogu → cena paketa EXIT DUO (za modele koji učestvuju u ponudi).
 */
export function productBadge(
  p: IntroFields & {
    created_at?: string | null;
    bestseller?: number | null;
    bundle_offer?: boolean | null;
  },
  soldOut: boolean,
  now: Date = new Date(),
  /** Procenat promotivne cene u uglu fotografije; van promotivne kategorije se izostavlja. */
  showIntro = true,
): Badge | null {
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
      pct: `−${sale.pct}%`,
      title: `Sniženo sa ${din(sale.reference)} (najniža cena u 30 dana pre sniženja) na ${din(sale.price)}`,
    };
  }
  const intro = introInfo(p, now);
  if (showIntro && intro && intro.pct >= 1) {
    return {
      kind: "intro",
      // Samo procenat, bez natpisa (direktor, 15. 12. 2026). Procenat je razlika prema redovnoj
      // ceni koja sledi; uz cenu zato uvek stoji „redovna 8.450 din“, neprecrtano.
      label: `−${intro.pct}%`,
      pct: `−${intro.pct}%`,
      title: `${intro.pct}% niže od redovne cene ${din(intro.regular)}, do ${intro.untilLabel}`,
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
  return p.bundle_offer === false ? null : bundleBadge(Number(p.retail));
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
