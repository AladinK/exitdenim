// Šta strane prikazuju iz završene preporuke (naslovna, /moj-kroj, /izaberi): koji krojevi i koji
// modeli idu kupcu, i kojim redom. Broj i ocene računa samo server (src/lib/fit); ovde se ništa ne
// procenjuje, nego se samo razvrstava, da se može proveriti testom.
import { acceptable } from "./fit/resolve";
import type { Feel, FitAdviceResponse, ProductAdvice, SizeAdvice } from "./fit/types";
import type { ProductWithStock } from "./products.functions";

export type DoneAdvice = Extract<FitAdviceResponse, { ok: true }>;
/** Na čemu počiva i da li se podaci kupca slažu: isto za sve krojeve, pa ide uz svaki. */
type Ground = Pick<DoneAdvice, "basis" | "conflict">;
export type FitChoice = SizeAdvice & Ground & { fit: string };
export type AdviceFor = (product: ProductWithStock) => ProductAdvice | null;

const inStock = (p: { stock?: Record<string, number> | null }) =>
  Object.values(p.stock ?? {}).some((n) => n > 0);

/** Krojevi farmerki koje sada imamo na stanju. */
export function fitsInStock(
  products: readonly {
    category?: string | null;
    active?: boolean | null;
    fit?: string | null;
    stock?: Record<string, number> | null;
  }[],
): string[] {
  const jeans = products.filter((p) => p.category === "jeans" && p.active !== false && inStock(p));
  return [...new Set(jeans.map((p) => p.fit).filter((fit): fit is string => Boolean(fit)))];
}

/**
 * Krojevi koji kupcu fizički odgovaraju, redom motora, samo oni koje prodajemo. Naslovna i /moj-kroj
 * zovu istu funkciju, pa je prvi kroj (i broj) na obe strane isti.
 */
export function fitsForHim(data: DoneAdvice | null, available: readonly string[]): FitChoice[] {
  if (!data) return [];
  const { basis, conflict } = data;
  const all = data.fits.map((f) => ({ ...data.results[f.result], basis, conflict, fit: f.fit }));
  const ours = all.filter((f) => available.includes(f.fit));
  return ours.length ? ours : all;
}

/** Kad nijedan kroj ne odgovara: zapis sa pravim razlogom („nemamo mere“ je poslednji razlog). */
export function noneFits(data: DoneAdvice | null): (SizeAdvice & Ground) | null {
  if (!data || data.fits.length) return null;
  const result = data.results.find((r) => r.state === "NO_FIT") ?? data.results[0];
  return result ? { ...result, basis: data.basis, conflict: data.conflict } : null;
}

export type ModelAdvice = { product: ProductWithStock; advice: ProductAdvice };
export type ModelsForHim = {
  /** Broj odgovara i ima ga: jedini modeli koji idu kao „za tebe“. */
  ready: (ModelAdvice & { size: string })[];
  /** Broj je okvirni dok kupac ne izmeri još jednu meru; broj bira sam. */
  unsure: ModelAdvice[];
  /** Njegov broj u ovom modelu trenutno nemamo. */
  out: ModelAdvice[];
};

/** Modeli jednog kroja, svaki po SVOJOJ preporuci. Model koji ne odgovara se ne prikazuje. */
export function modelsForHim(
  products: readonly ProductWithStock[],
  fit: string,
  adviceFor: AdviceFor,
): ModelsForHim {
  const own = products
    .filter((p) => p.category === "jeans" && p.active !== false && p.fit === fit && inStock(p))
    .sort((a, b) => (a.bestseller || 99) - (b.bestseller || 99));
  const groups: ModelsForHim = { ready: [], unsure: [], out: [] };
  for (const product of own) {
    const advice = adviceFor(product);
    if (!advice) continue;
    const size = acceptable(advice);
    if (size) groups.ready.push({ product, advice, size });
    else if (advice.state === "OUT_OF_STOCK") groups.out.push({ product, advice });
    else if (advice.state === "NEEDS_MEASUREMENT") groups.unsure.push({ product, advice });
  }
  return groups;
}

/** Dodir na „Voliš uže / komotnije?“ menja samo želju; broj posle toga daje motor. */
export const otherFeel = (other: NonNullable<SizeAdvice["other"]>): Feel =>
  other.feel === "uze" ? "uze" : "komotno";
