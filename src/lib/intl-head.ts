import { BRAND, organizationSchema } from "./brand";
import { absoluteUrl } from "./image-urls";
import { INTL_PATHS, intlProductPath, type IntlPage, type Lang } from "./intl";
import { availableSizes, intlColor, intlDescription, intlFabric, intlName } from "./intl-products";
import { INTL_TEXT } from "./intl-text";
import type { ProductWithStock } from "./products.functions";

// hreflang za sve jezike dodaje koren sajta (__root.tsx, hreflangLinks).
function head(lang: Lang, path: string, title: string, description: string, schema: object, image?: string | null) {
  const url = `${BRAND.url}${path}`;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:locale", content: INTL_TEXT[lang].locale },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      ...(image
        ? [
            { property: "og:image", content: image },
            { name: "twitter:image", content: image },
          ]
        : []),
    ],
    links: [{ rel: "canonical", href: url }],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(schema) }],
  };
}

export function intlHead(lang: Lang, page: IntlPage) {
  const t = INTL_TEXT[lang];
  const { title, description } = t.meta[page];
  const path = INTL_PATHS[lang][page];
  const base = {
    "@context": "https://schema.org",
    name: title,
    description,
    url: `${BRAND.url}${path}`,
    inLanguage: lang,
    publisher: { "@id": organizationSchema["@id"], "@type": "Organization", name: BRAND.name },
  };
  const schema =
    page === "help"
      ? {
          ...base,
          "@type": "FAQPage",
          mainEntity: t.faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }
      : { ...base, "@type": page === "shop" ? "CollectionPage" : "WebPage" };
  return head(lang, path, title, description, schema);
}

export function intlProductHead(lang: Lang, p: ProductWithStock) {
  const name = intlName(p, lang);
  const text = intlDescription(p, lang).join(" ");
  const path = intlProductPath(lang, p.slug);
  const image = absoluteUrl(p.image_url, BRAND.url);
  const inStock = availableSizes(p.stock as Record<string, number>).some((s) => s.available);
  const title = lang === "en" ? `${name} for men | EXIT Denim` : `${name}, Herren | EXIT Denim`;
  const description = text.length > 158 ? `${text.slice(0, 155).replace(/\s+\S*$/, "")}...` : text;
  return head(lang, path, title, description, {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description: text,
    sku: p.sku,
    inLanguage: lang,
    color: intlColor(p, lang) || undefined,
    material: intlFabric(p, lang) || undefined,
    brand: { "@type": "Brand", name: BRAND.name },
    ...(image ? { image } : {}),
    offers: {
      "@type": "Offer",
      url: `${BRAND.url}${path}`,
      price: Number(p.retail).toFixed(2),
      priceCurrency: "RSD",
      availability: `https://schema.org/${inStock ? "InStock" : "OutOfStock"}`,
      areaServed: { "@type": "Country", name: "RS" },
      seller: { "@id": organizationSchema["@id"], "@type": "Organization", name: BRAND.name },
    },
  }, image);
}
