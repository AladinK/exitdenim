import { BUNDLE_OFFERS } from "@/lib/bundle-pricing";

/**
 * Drugi par uz tek poslatu porudžbinu (vlasnik, 29. 12. 2026): ko je poručio jedan par, ima 4:59
 * da doda još jedan po ceni iz paketa EXIT DUO. Rok je stvaran: server posle njega ne priznaje
 * popust, a nova porudžbina od jednog para ide po punoj ceni.
 */
export const SECOND_PAIR_SECONDS = 4 * 60 + 59;
/** Dodir u poslednjoj sekundi putuje do servera; kupac zbog mreže ne sme da izgubi ponudu. */
const GRACE = 20;

const PREFIX = "DRUGI PAR ";
export const secondPairCode = (orderNumber: string) => `${PREFIX}${orderNumber}`;
export const isSecondPair = (code: string | null | undefined) => Boolean(code?.startsWith(PREFIX));

type Order = {
  created_at: string;
  status: string;
  promo_code: string | null;
  customer_order_items: { quantity: number }[] | null;
};

/** Koliko sekundi ponuda još važi; 0 kad je nema (više parova, otkazano, istek, već drugi par). */
export function secondPairLeft(order: Order, now = Date.now()): number {
  const pairs = (order.customer_order_items ?? []).reduce((n, i) => n + i.quantity, 0);
  if (pairs !== 1 || order.status !== "pending" || isSecondPair(order.promo_code)) return 0;
  const passed = (now - Date.parse(order.created_at)) / 1000;
  if (!Number.isFinite(passed)) return 0;
  return Math.max(0, Math.min(SECOND_PAIR_SECONDS, Math.ceil(SECOND_PAIR_SECONDS - passed)));
}
export const secondPairOpen = (order: Order, now = Date.now()) =>
  secondPairLeft(order, now - GRACE * 1000) > 0;

export const secondPairPrice = (retail: number) => retail - BUNDLE_OFFERS.duo.saving;
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
