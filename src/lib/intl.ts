import { BRAND } from "./brand";
import { RSD_PER_EUR } from "./km";

// Engleska i nemačka prodavnica (vlasnik, 24. 12. 2026: „da ima na engleski, na nemački“).
// Srpski sajt ostaje glavni i na korenu. Strane su: početna, svi modeli, model, brojevi i
// poručivanje, proizvodnja. Tekstovi su u intl-text.ts, a opisi modela u intl-products.ts.
export type Lang = "en" | "de";
export type IntlPage = "home" | "shop" | "help" | "production";

export const INTL_PATHS: Record<Lang, Record<IntlPage, string>> = {
  en: {
    home: "/en",
    shop: "/en/shop",
    help: "/en/sizes-and-ordering",
    production: "/en/manufacturing",
  },
  de: {
    home: "/de",
    shop: "/de/shop",
    help: "/de/groessen-und-bestellung",
    production: "/de/produktion",
  },
};
/** Srpska strana istog sadržaja (za jezički izbor i hreflang). */
const SR_PATHS: Record<IntlPage, string | null> = {
  home: "/",
  shop: "/katalog",
  help: null,
  production: "/proizvodnja",
};
const PRODUCT_BASE = { sr: "/proizvod/", en: "/en/product/", de: "/de/produkt/" } as const;

export const intlProductPath = (lang: Lang, slug: string) => `${PRODUCT_BASE[lang]}${slug}`;

export const langOf = (pathname: string): Lang | "sr" => {
  const m = /^\/(en|de)(?:\/|$)/.exec(pathname);
  return m ? (m[1] as Lang) : "sr";
};

export type Alternates = { sr: string | null; en: string; de: string };

/** Ista strana na sva tri jezika, ili undefined ako prevod ne postoji. */
export function alternatesFor(rawPath: string): Alternates | undefined {
  const path = rawPath.length > 1 ? rawPath.replace(/\/+$/, "") : rawPath;
  for (const base of Object.values(PRODUCT_BASE)) {
    if (path.startsWith(base) && path.length > base.length) {
      const slug = path.slice(base.length);
      return { sr: PRODUCT_BASE.sr + slug, en: PRODUCT_BASE.en + slug, de: PRODUCT_BASE.de + slug };
    }
  }
  for (const page of Object.keys(SR_PATHS) as IntlPage[]) {
    const alt = { sr: SR_PATHS[page], en: INTL_PATHS.en[page], de: INTL_PATHS.de[page] };
    if (Object.values(alt).includes(path)) return alt;
  }
  return undefined;
}

export function hreflangLinks(path: string) {
  const alt = alternatesFor(path);
  if (!alt) return [];
  const link = (hrefLang: string, p: string) => ({
    rel: "alternate",
    hrefLang,
    href: `${BRAND.url}${p === "/" ? "/" : p}`,
  });
  return [
    ...(alt.sr ? [link("sr", alt.sr)] : []),
    link("en", alt.en),
    link("de", alt.de),
    link("x-default", alt.sr ?? alt.en),
  ];
}

/** Cena u evrima je samo orijentir: preračun iz dinara, zaokružen na ceo evro. */
export const euroHint = (rsd: number) => Math.round((Number(rsd) || 0) / RSD_PER_EUR);
export const rsdLabel = (rsd: number, lang: Lang) =>
  `${Math.round(Number(rsd) || 0).toLocaleString(lang === "en" ? "en-GB" : "de-DE")} RSD`;

export const whatsappLink = (text: string) => `${BRAND.whatsapp}?text=${encodeURIComponent(text)}`;
