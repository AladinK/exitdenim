// Redosled modela u prodavnici (vlasnik, 29. 12. 2026): puna cena ima prednost, početna pokazuje
// samo najskuplje dostupne modele po punoj ceni, a promotivne cene imaju svoje mesto u katalogu.
// Cene se ovde samo čitaju; menja ih isključivo vlasnik u adminu.
import { introInfo, saleInfo, type IntroFields } from "@/lib/sale";

type Item = IntroFields & {
  stock?: Record<string, number> | null;
  bestseller?: number | null;
  gallery?: unknown;
};

/** Model bez sniženja i bez promotivne cene. */
export const isFullPrice = (p: IntroFields, now?: Date) => !saleInfo(p, now) && !introInfo(p, now);

const sizesLeft = (p: Item) => Object.values(p.stock ?? {}).filter((n) => n > 0).length;
const photos = (p: Item) => (Array.isArray(p.gallery) ? p.gallery.length : 0);

/** Puna cena ispred promotivne; unutar grupe ostaje zatečeni redosled. */
export const fullPriceFirst = <T extends IntroFields>(items: readonly T[], now?: Date): T[] =>
  [...items].sort((a, b) => Number(isFullPrice(b, now)) - Number(isFullPrice(a, now)));

/**
 * Izbor za početnu: dostupni modeli po punoj ceni iznad najniže pune cene u ponudi, redom po
 * ceni, broju dostupnih veličina, prodaji i broju fotografija. Ako ih je manje od `least`,
 * uzimaju se svi dostupni po punoj ceni, da početna nikad ne ostane prazna.
 */
export function homePicks<T extends Item>(products: readonly T[], least = 4, now?: Date): T[] {
  const full = products.filter((p) => isFullPrice(p, now) && sizesLeft(p) > 0);
  const lowest = Math.min(...full.map((p) => Number(p.retail)));
  const top = full.filter((p) => Number(p.retail) > lowest);
  return [...(top.length >= least ? top : full)].sort(
    (a, b) =>
      Number(b.retail) - Number(a.retail) ||
      sizesLeft(b) - sizesLeft(a) ||
      (a.bestseller || 99) - (b.bestseller || 99) ||
      photos(b) - photos(a),
  );
}
