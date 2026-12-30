// Radnje nad stavkama korpe koje čuvaju trag preporuke (FitTrace). Trag pamti šta je savetnik
// preporučio; menja se samo kad stigne nova preporuka, nikad kad kupac promeni broj.
import type { CartItem } from "@/hooks/useCart";
import { clampQty } from "@/lib/cart-helpers";
import { cleanTrace } from "@/lib/fit/trace";

const same = (x: CartItem, productId: string, size: string) =>
  x.productId === productId && x.size === size;

/** Korpa iz pregledača; oštećene stavke se izostavljaju, a oštećen trag samo gubi. */
export function parseCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x.productId === "string" && typeof x.size === "string")
      .map(({ fit, ...x }) => {
        const trace = cleanTrace(fit);
        return {
          ...x,
          quantity: clampQty(Number(x.quantity) || 0),
          unitPrice: Number(x.unitPrice) || 0,
          ...(trace && { fit: trace }),
        };
      })
      .filter((x) => x.quantity > 0);
  } catch {
    return [];
  }
}

export function addLine(items: CartItem[], item: Omit<CartItem, "quantity">, qty = 1): CartItem[] {
  const at = items.findIndex((x) => same(x, item.productId, item.size));
  if (at < 0) return [...items, { ...item, quantity: Math.max(1, clampQty(qty)) }];
  const next = [...items];
  const fit = item.fit ?? next[at].fit;
  next[at] = { ...next[at], quantity: clampQty(next[at].quantity + qty), ...(fit && { fit }) };
  return next;
}

/** Drugi broj istog modela; ako ga već ima u korpi, količine se sabiraju. */
export function moveLine(
  items: CartItem[],
  productId: string,
  size: string,
  newSize: string,
): CartItem[] {
  const from = items.findIndex((x) => same(x, productId, size));
  if (from < 0 || size === newSize) return items;
  const moving = items[from];
  if (!items.some((x) => same(x, productId, newSize)))
    return items.map((x, i) => (i === from ? { ...x, size: newSize } : x));
  return items
    .filter((_, i) => i !== from)
    .map((x) => {
      if (!same(x, productId, newSize)) return x;
      const fit = x.fit ?? moving.fit;
      return { ...x, quantity: clampQty(x.quantity + moving.quantity), ...(fit && { fit }) };
    });
}
