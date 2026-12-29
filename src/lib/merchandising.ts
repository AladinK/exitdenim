// Redosled modela u prodavnici (vlasnik, 29. 12. 2026): puna cena ima prednost, početna pokazuje
// samo dostupne farmerke po punoj ceni, cargo i chino su po strani, a promotivne cene imaju svoje mesto u katalogu.
// Cene se ovde samo čitaju; menja ih isključivo vlasnik u adminu.
import { introInfo, saleInfo, type IntroFields } from "@/lib/sale";

type Item = IntroFields & {
  stock?: Record<string, number> | null;
  bestseller?: number | null;
  gallery?: unknown;
  category?: string | null;
  fit?: string | null;
};

/** Model bez sniženja i bez promotivne cene. */
export const isFullPrice = (p: IntroFields, now?: Date) => !saleInfo(p, now) && !introInfo(p, now);

const sizesLeft = (p: Item) => Object.values(p.stock ?? {}).filter((n) => n > 0).length;
const photos = (p: Item) => (Array.isArray(p.gallery) ? p.gallery.length : 0);

/** Puna cena ispred promotivne; unutar grupe ostaje zatečeni redosled. */
export const fullPriceFirst = <T extends IntroFields>(items: readonly T[], now?: Date): T[] =>
  [...items].sort((a, b) => Number(isFullPrice(b, now)) - Number(isFullPrice(a, now)));

/** Farmerke pre svega ostalog (vlasnik, 29. 12. 2026); unutar grupe ostaje zatečeni redosled. */
export const jeansFirst = <T extends { category?: string | null }>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => Number(b.category === "jeans") - Number(a.category === "jeans"));

/** Komotniji krojevi prvi; uski nikad ne vode (pravilo vlasnika). */
export const COMFORT_FIRST = ["Regular Slim", "Relaxed", "Bootcut", "Cropped", "Slim"];
const comfort = (p: Item) => {
  const n = COMFORT_FIRST.indexOf(String(p.fit));
  return n < 0 ? COMFORT_FIRST.length : n;
};

/** „Preporučeno“ u katalogu: farmerke, pa puna cena, pa komotniji krojevi; dalje zatečeni redosled. */
export const featured = <T extends Item>(items: readonly T[], now?: Date): T[] =>
  jeansFirst(fullPriceFirst([...items].sort((a, b) => comfort(a) - comfort(b)), now));

/**
 * Izbor za početnu: samo dostupne farmerke po punoj ceni. Najviše `count` modela uzima se po ceni,
 * kroju, broju dostupnih veličina, prodaji i broju fotografija, a prikazuju se komotniji krojevi prvi.
 */
export function homePicks<T extends Item>(products: readonly T[], count = 8, now?: Date): T[] {
  return products
    .filter((p) => p.category === "jeans" && isFullPrice(p, now) && sizesLeft(p) > 0)
    .sort(
      (a, b) =>
        Number(b.retail) - Number(a.retail) ||
        comfort(a) - comfort(b) ||
        sizesLeft(b) - sizesLeft(a) ||
        (a.bestseller || 99) - (b.bestseller || 99) ||
        photos(b) - photos(a),
    )
    .slice(0, count)
    .sort((a, b) => comfort(a) - comfort(b) || Number(b.retail) - Number(a.retail));
}

/** Kad kroj ima malo modela, ispod idu modeli najsličnijeg kroja. */
export const NEAR: Record<string, string[]> = {
  "Regular Slim": ["Relaxed", "Slim"],
  Relaxed: ["Bootcut", "Regular Slim"],
  Bootcut: ["Relaxed", "Regular Slim"],
  Cropped: ["Regular Slim", "Slim"],
  Slim: ["Regular Slim", "Cropped"],
};
