// PromotionValidator: jedno mesto koje kaže šta sme da se prikaže i obračuna kao pogodnost.
// Pravilo za sve: prikazuje se samo ono što je stvarno i što će kupac zaista dobiti na kasi.
//
// - Sniženje: samo sa prethodnom cenom koju je upisala baza (saleInfo, Zakon o trgovini čl. 37).
// - Uvodna cena: samo za nov model, do upisanog datuma, najduže 60 dana od uvođenja u ponudu
//   (promotivna prodaja, čl. 36); posle datuma baza sama podiže cenu na redovnu.
// - Paketi EXIT DUO / EXIT TRIO: samo za modele koji učestvuju u ponudi (products.bundle_offer).
// - Točak sreće: samo 5, 10 ili 15%; ne sabira se sa paketom.
import { ALLOWED_PCT } from "@/lib/promo";
import {
  INTRO_MAX_DAYS,
  MIN_PRICE,
  belgradeDate,
  dateLabel,
  introInfo,
  saleInfo,
  type IntroFields,
} from "@/lib/sale";

const DAY = 86_400_000;

/** Model učestvuje u paketima: aktivan je, ima cenu i vlasnik ga nije isključio iz ponude. */
export function inBundleOffer(p: {
  active?: boolean | null;
  retail?: number | string | null;
  bundle_offer?: boolean | null;
}): boolean {
  return p.active !== false && Number(p.retail) > 0 && p.bundle_offer !== false;
}

/** Procenat sa točka sreće koji server priznaje, inače 0. */
export function wheelPct(pct: unknown): number {
  const n = Number(pct);
  return (ALLOWED_PCT as readonly number[]).includes(n) ? n : 0;
}

/** Poslednji dan do kog uvodna cena sme da važi za model dodat `createdAt` („2027-02-13“). */
export function introLastDay(createdAt: string | null | undefined, now: Date = new Date()): string {
  const t = createdAt ? Date.parse(createdAt) : NaN;
  const start = Number.isFinite(t) ? new Date(t) : now;
  return belgradeDate(new Date(start.getTime() + INTRO_MAX_DAYS * DAY));
}

/**
 * Greška u unosu uvodne cene (admin i server), ili null kad je unos ispravan.
 * Oba polja prazna znače da uvodne cene nema.
 */
export function introInputError(
  input: {
    retail: number;
    intro_regular_price?: number | null;
    intro_until?: string | null;
    created_at?: string | null;
    on_sale?: boolean | null;
  },
  now: Date = new Date(),
): string | null {
  const regular = input.intro_regular_price ?? null;
  const until = input.intro_until || null;
  if (regular == null && !until) return null;
  if (regular == null || !until) {
    return "Za uvodnu cenu upišite i redovnu cenu i datum do kog uvodna važi (ili oba polja ostavite prazna).";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return "Datum uvodne cene nije ispravan.";
  if (!(regular > input.retail)) {
    return "Redovna cena posle uvodnog perioda mora biti viša od sadašnje cene.";
  }
  if (input.retail < MIN_PRICE) return null; // najnižu cenu prijavljuje priceFloorError
  if (input.on_sale) return "Model ne može u isto vreme biti na sniženju i imati uvodnu cenu.";
  if (until < belgradeDate(now)) return "Datum do kog važi uvodna cena je prošao.";
  const last = introLastDay(input.created_at, now);
  if (until > last) {
    return `Uvodna cena novog modela sme da traje najduže ${INTRO_MAX_DAYS} dana od dodavanja u katalog: za ovaj model do ${dateLabel(last)}`;
  }
  return null;
}

/** Šta sajt sme da prikaže uz cenu modela: stvarno sniženje, uvodnu cenu ili ništa. */
export function pricePromotion(p: IntroFields, now: Date = new Date()) {
  const sale = saleInfo(p, now);
  if (sale) return { kind: "sale" as const, sale };
  const intro = introInfo(p, now);
  if (intro) return { kind: "intro" as const, intro };
  return { kind: "none" as const };
}
