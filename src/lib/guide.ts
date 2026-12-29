import type { ProductWithStock } from "@/lib/products.functions";
import { NEAR, featured } from "@/lib/merchandising";

/**
 * Vođena kupovina (/izaberi; vlasnik, 29. 12. 2026): prvo kroj, pa model tog kroja, pa broj, pa
 * narudžba. Izbor je u adresi, pa „nazad“ na telefonu vraća jedan korak, a link iz oglasa može da
 * krene od bilo kog koraka (npr. /izaberi?kroj=regular).
 */
export const FIT_SLUGS: Record<string, string> = {
  "regular-slim": "Regular Slim",
  regular: "Relaxed",
  bootcut: "Bootcut",
  cropped: "Cropped",
  slim: "Slim",
};
export const fitSlug = (fit: string) =>
  Object.keys(FIT_SLUGS).find((slug) => FIT_SLUGS[slug] === fit);

export type GuideSearch = {
  kroj?: string;
  model?: string;
  broj?: number;
  /** Kupac ne zna kroj: umesto slika idu visina, težina i butine. */
  mere?: true;
  /** Drugi par: „Naruči“ ga dodaje i kad je isti model već u korpi. */
  jos?: true;
};
export type GuideStep = "kroj" | "mere" | "model" | "broj" | "narudzba";

export function readGuide(s: Record<string, unknown>): GuideSearch {
  const broj = Number(s.broj);
  const on = (v: unknown) =>
    v === true || v === 1 || v === "1" || v === "true" ? true : undefined;
  return {
    kroj: typeof s.kroj === "string" && s.kroj in FIT_SLUGS ? s.kroj : undefined,
    model: typeof s.model === "string" ? s.model : undefined,
    broj: broj >= 28 && broj <= 46 ? broj : undefined,
    mere: on(s.mere),
    jos: on(s.jos),
  };
}

const has = (p: ProductWithStock, size?: number) =>
  size ? (p.stock?.[String(size)] ?? 0) > 0 : Object.values(p.stock ?? {}).some((n) => n > 0);

/** Šta je na redu. Model ili broj kojih više nema vraćaju kupca na korak gde bira drugi. */
export function guideStep(s: GuideSearch, products: readonly ProductWithStock[]) {
  const fit = s.kroj ? FIT_SLUGS[s.kroj] : null;
  const found =
    products.find((p) => p.slug === s.model && p.category === "jeans" && has(p)) ?? null;
  const model = fit ? found : null;
  const size = s.broj && model && has(model, s.broj) ? String(s.broj) : null;
  const step: GuideStep = !fit
    ? s.mere
      ? "mere"
      : "kroj"
    : !model
      ? "model"
      : !size
        ? "broj"
        : "narudzba";
  return { step, fit, model, size };
}

/** Modeli izabranog kroja na stanju; kad ih je malo, posebno i najsličniji. */
export function guideModels(products: readonly ProductWithStock[], fit: string, size?: number) {
  const jeans = products.filter((p) => p.category === "jeans" && has(p, size));
  const own = featured(jeans.filter((p) => p.fit === fit));
  const near = NEAR[fit] ?? [];
  const similar =
    own.length > 2
      ? []
      : featured(jeans.filter((p) => near.includes(String(p.fit))))
          .sort((a, b) => near.indexOf(String(a.fit)) - near.indexOf(String(b.fit)))
          .slice(0, 4);
  return { own, similar };
}
