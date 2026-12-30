import type { FitAdviceResponse, ProductAdvice } from "./types";

export type StockedProduct = {
  id: string;
  stock?: Record<string, number> | null;
};

/** Odgovor motora za jedan model, uz zalihe. Zalihe menjaju samo stanje, nikad broj po meri. */
export function resolveProduct(
  data: Extract<FitAdviceResponse, { ok: true }>,
  product: StockedProduct,
): ProductAdvice | null {
  const at = data.byProduct[product.id];
  const result = at === undefined ? undefined : data.results[at];
  if (!result) return null;
  const has = (size: string | null) => Boolean(size && (product.stock?.[size] ?? 0) > 0);
  const inStock = has(result.size);
  return {
    ...result,
    state: result.size && !inStock ? "OUT_OF_STOCK" : result.state,
    // Drugi broj nudimo samo kad ga ima.
    other: has(result.other?.size ?? null) ? result.other : null,
    basis: data.basis,
    conflict: data.conflict,
    engine: data.engine,
    measurements: data.measurements,
    inStock,
  };
}

/** Broj koji strana sme sama da izabere: samo kad je računanje završeno, odgovara i ima ga. */
export const acceptable = (a: ProductAdvice | null): string | null =>
  a && a.inStock && a.size && (a.state === "MATCH" || a.state === "ESTIMATE") ? a.size : null;
