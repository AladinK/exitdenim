import { acceptable } from "@/lib/fit/resolve";
import type { AdviceFor } from "@/lib/kroj-finder";
import { NEAR, featured } from "@/lib/merchandising";
import type { ProductWithStock } from "@/lib/products.functions";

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
  /** Broj koji je kupac SAM izabrao; preporuka se ovde nikad ne upisuje bez njegovog dodira. */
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

/** Red modela prema preporuci: broj koji mu treba imamo ili ne znamo, nemamo ga, ne odgovara mu. */
function place(p: ProductWithStock, adviceFor?: AdviceFor): number {
  const state = adviceFor?.(p)?.state;
  return state === "OUT_OF_STOCK" ? 1 : state === "NO_FIT" ? 2 : 0;
}

/**
 * Modeli izabranog kroja na stanju; kad ih je malo, posebno i najsličniji. Sa preporukom prvo idu
 * oni koje imamo u broju koji mu treba. Ručno izabran broj (`size`) važi samo za izabrani kroj: u
 * drugom kroju isti broj ne stoji isto.
 */
export function guideModels(
  products: readonly ProductWithStock[],
  fit: string,
  size?: number,
  adviceFor?: AdviceFor,
) {
  const byAdvice = (items: ProductWithStock[]) =>
    [...items].sort((a, b) => place(a, adviceFor) - place(b, adviceFor));
  const jeans = products.filter((p) => p.category === "jeans" && has(p));
  const own = byAdvice(featured(jeans.filter((p) => p.fit === fit && has(p, size))));
  const near = NEAR[fit] ?? [];
  const similar =
    own.length > 2
      ? []
      : byAdvice(
          featured(jeans.filter((p) => near.includes(String(p.fit)))).sort(
            (a, b) => near.indexOf(String(a.fit)) - near.indexOf(String(b.fit)),
          ),
        ).slice(0, 4);
  return { own, similar };
}

/**
 * „Dodaj još jedan par“: isti kroj, novi model. Ko je uneo mere, za svaki sledeći model dobija
 * preporuku za taj model, pa se broj prvog para ne prenosi. Ko nije, zadržava broj koji je sam
 * izabrao, ali samo dok ostaje u istom kroju.
 */
export const nextPair = (s: GuideSearch, size: string, known: boolean): GuideSearch => ({
  kroj: s.kroj,
  broj: known ? undefined : Number(size),
  jos: true,
});
