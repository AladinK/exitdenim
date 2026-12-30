// Pozivi baze za ishod preporuke. SAMO ZA SERVER. Dok migracija 20261230100000_ishod_broja.sql nije
// primenjena, funkcije u bazi ne postoje; tada svaki poziv vraća `null`, a sajt radi kao i pre.
import type { FitTrace } from "./types";

type Rpc = (
  name: string,
  args?: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;
/** Funkcije još nisu u generisanim tipovima baze, pa se poziv opisuje ovde. */
export type RpcClient = { rpc: unknown };

export type RpcResult = { ok: true; data: unknown } | { ok: false; missing: boolean };

/** Poziv koji nikad ne baca grešku. `missing`: funkcija ne postoji (migracija nije primenjena). */
export async function fitRpc(
  client: RpcClient,
  name: string,
  args?: Record<string, unknown>,
): Promise<RpcResult> {
  try {
    const { data, error } = await (client.rpc as Rpc).call(client, name, args);
    if (!error) return { ok: true, data };
    const missing = error.code === "PGRST202" || error.code === "42883";
    if (!missing) console.warn(`[ishod broja] ${name}:`, error.message.slice(0, 160));
    return { ok: false, missing };
  } catch (e) {
    console.warn(`[ishod broja] ${name}:`, e instanceof Error ? e.message.slice(0, 160) : "greška");
    return { ok: false, missing: false };
  }
}

export type OrderedLine = { productId: string; size: string; fit?: FitTrace };

/**
 * Preporučen i kupljen broj posle uspešne porudžbine. Porudžbina je tada već upisana i ovo je ne
 * dira: nema greške koju poziv baca, a pozivalac ne čeka na njega (vidi placeOrder).
 */
export async function logFitOutcomes(
  client: RpcClient,
  orderId: string,
  lines: OrderedLine[],
): Promise<boolean> {
  const { ok } = await fitRpc(client, "log_fit_outcomes", {
    p_order: orderId,
    p_items: lines.flatMap((l) =>
      l.fit ? { product_id: l.productId, size: l.size, ...l.fit } : [],
    ),
  });
  return ok;
}
