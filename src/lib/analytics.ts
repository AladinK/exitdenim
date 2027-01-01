/**
 * GA4 / GTM-compatible ecommerce event layer.
 * Pushes to window.dataLayer (and gtag when present). No-ops on the server.
 */

type Params = Record<string, unknown>;

declare global {
  interface Window {
    dataLayer?: Params[];
    gtag?: (...args: unknown[]) => void;
  }
}

export function track(event: string, params: Params = {}) {
  if (typeof window === "undefined") return;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...params });
  // gtag (GA4, Google Ads) čita iznos i stavke na prvom nivou, GTM pod „ecommerce“.
  const { ecommerce: shop, ...rest } = params as Params & { ecommerce?: Params };
  if (typeof window.gtag === "function") window.gtag("event", event, { ...rest, ...shop });
}

function sessionId() {
  try {
    let s = sessionStorage.getItem("exit_sid");
    if (!s) { s = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("exit_sid", s); }
    return s;
  } catch { return null; }
}

/**
 * Koraci kase i prozori u bazi (checkout_form, checkout_error, order_sent, prompt_*) čekaju pravilo iz
 * supabase/na-cekanju/20261229150000_levak_kase.sql; bez njega baza odbija te redove.
 */
const FUNNEL_LOG = false;

/** Prozor koji se sam otvorio: prikazan, prihvaćen ili zatvoren. Bez ičega o kupcu. */
export function promptEvent(kind: string, step: "shown" | "yes" | "no") {
  track("popap", { popap: kind, korak: step });
  logEvent(`prompt_${step}`, [], 0, kind);
}

/** Persist key funnel events so the admin can see them. */
type LoggedEvent = "add_to_cart" | "begin_checkout" | "checkout_form" | "checkout_error" | "order_sent"
  | "prompt_shown" | "prompt_yes" | "prompt_no";
function logEvent(event: LoggedEvent, items: TrackedItem[], value: number, reason?: string) {
  if (typeof window === "undefined") return;
  if (!FUNNEL_LOG && event !== "add_to_cart" && event !== "begin_checkout") return;
  if (event === "begin_checkout" && !window.location.pathname.startsWith("/kasa")) return;
  const device = window.matchMedia("(max-width: 767px)").matches ? "telefon" : "računar";
  const sid = sessionId();
  import("@/integrations/supabase/client").then(({ supabase }) => {
    const rows = (items.length ? items : [null]).map((it) => ({
      event,
      product_name: reason ?? it?.item_name ?? null,
      size: event === "add_to_cart" ? (it?.item_variant ?? null) : null,
      price: it?.price ?? null,
      value,
      device,
      session_id: sid,
    }));
    supabase.from("cart_events").insert(rows).then(() => {});
  }).catch(() => {});
}

export type TrackedItem = {
  item_id: string;
  item_name: string;
  item_category?: string | null;
  item_variant?: string | null;
  price: number;
  quantity?: number;
};

export const CURRENCY = "RSD";

export function itemFromProduct(p: {
  sku?: string | null;
  id?: string;
  name: string;
  category?: string | null;
  fit?: string | null;
  retail: number | string;
}, extra: Partial<TrackedItem> = {}): TrackedItem {
  return {
    item_id: p.sku || p.id || p.name,
    item_name: p.name,
    item_category: p.category ?? null,
    item_variant: p.fit ?? null,
    price: Number(p.retail),
    quantity: 1,
    ...extra,
  };
}

/** Isti korak sa istim sadržajem korpe broji se jednom u poseti. */
function firstTime(event: string, items: TrackedItem[]): boolean {
  const key = `exit_once_${event}`;
  const cart = items.map((i) => `${i.item_id}:${i.item_variant}:${i.quantity ?? 1}`).join("|");
  try {
    if (sessionStorage.getItem(key) === cart) return false;
    sessionStorage.setItem(key, cart);
  } catch {
    /* pregledač bez skladišta: događaj se šalje */
  }
  return true;
}

export const ecommerce = {
  viewItemList: (listName: string, items: TrackedItem[]) =>
    track("view_item_list", { item_list_name: listName, ecommerce: { items } }),
  selectItem: (listName: string, item: TrackedItem) =>
    track("select_item", { item_list_name: listName, ecommerce: { items: [item] } }),
  viewItem: (item: TrackedItem) =>
    track("view_item", { ecommerce: { currency: CURRENCY, value: item.price, items: [item] } }),
  selectSize: (item: TrackedItem, size: string) =>
    track("select_size", { size, ecommerce: { items: [{ ...item, item_variant: size }] } }),
  addToCart: (item: TrackedItem) => {
    logEvent("add_to_cart", [item], item.price * (item.quantity ?? 1));
    track("add_to_cart", {
      ecommerce: { currency: CURRENCY, value: item.price * (item.quantity ?? 1), items: [item] },
    });
  },
  viewCart: (items: TrackedItem[], value: number) => {
    if (!firstTime("view_cart", items)) return;
    track("view_cart", { ecommerce: { currency: CURRENCY, value, items } });
  },
  /** Jednom po poseti za istu korpu: povratak i osvežavanje kase nisu novi početak. */
  beginCheckout: (items: TrackedItem[], value: number) => {
    if (!firstTime("begin_checkout", items)) return;
    logEvent("begin_checkout", items.slice(0, 1), value);
    track("begin_checkout", { ecommerce: { currency: CURRENCY, value, items } });
  },
  /** Kupac je počeo da popunjava kasu (jednom po ulasku). */
  checkoutForm: (value: number) => logEvent("checkout_form", [], value),
  /** Slanje nije uspelo: samo vrsta greške ili nazivi polja, nikad ono što je kupac upisao. */
  checkoutError: (reason: string, value: number) => {
    logEvent("checkout_error", [], value, reason);
    track("checkout_error", { reason });
  },
  addShippingInfo: (items: TrackedItem[], value: number) =>
    track("add_shipping_info", { ecommerce: { currency: CURRENCY, value, items } }),
  addPaymentInfo: (items: TrackedItem[], value: number) =>
    track("add_payment_info", {
      ecommerce: { currency: CURRENCY, value, payment_type: "COD", items },
    }),
  purchase: (transactionId: string, items: TrackedItem[], value: number, shipping: number) => {
    logEvent("order_sent", [], value);
    track("purchase", {
      ecommerce: { transaction_id: transactionId, currency: CURRENCY, value, shipping, items },
    });
  },
  search: (term: string) => track("search", { search_term: term }),
  filterUse: (filter: string, value: string) => track("filter_use", { filter_name: filter, filter_value: value }),
  cta: (label: string, location: string) => track("cta_click", { cta_label: label, cta_location: location }),
};
