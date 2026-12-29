// Mere kroja iz baze (vlasnikova poslovna tajna). SAMO ZA SERVER.
// Čita ih jedino service role preko get_fit_model (private.fit_model). Zapis se ne loguje,
// ne šalje kupcu i ne čuva nigde osim u memoriji servera (10 minuta). Uz njih i dužine
// nogavica koje je vlasnik upisao po modelima (javni podaci), da savetnik o dužini govori
// isto što i strane modela.
import { z } from "zod";
import type { FitModel, InseamsByFit } from "./fit-engine.server";
import { inseamFor } from "./inseam";
import { SIZE_STEPS } from "./size-calc";

const n = z.number().finite();
const measure = z.object({ w: n, h: n, t: n, k: n, hem: n, fr: n, br: n, in: n });
const band = z.object({ tight: n, snug: n, comfy: n });
const byTummy = z.object({ ravan: n, prosecan: n, izrazen: n });
const byThighs = z.object({ uze: n, prosecne: n, jace: n });
const schema = z.object({
  version: n,
  patterns: z.record(
    z.string(),
    z.object({
      sizes: z.record(z.string().regex(/^\d{2}$/), measure),
      easeOffset: n,
      length: z.enum(["full", "cropped"]),
    }),
  ),
  params: z.object({
    reference: z.string(),
    stretch: n,
    ease: z.object({ usko: n, komotno: n }),
    thighEase: z.object({ usko: n, komotno: n }).optional(),
    hipRatio: byTummy,
    hipThighs: byThighs,
    thighRatio: byThighs,
    kneeRatio: byThighs,
    legRatio: n,
    waistZone: z.object({ snug: n, loose: n }),
    seatZone: band,
    thighZone: band,
    kneeZone: band,
    lengthZone: z.object({ short: n, ok: n, long: n }),
    croppedZone: z.object({ min: n, max: n }),
    riseWeight: n,
    slimPenalty: n,
  }),
});

/** Proverava zapis: referentni kroj mora da ima sve brojeve vlasnikovog pravila. */
export function parseFitModel(value: unknown): FitModel | null {
  const parsed = schema.safeParse(value);
  if (!parsed.success) return null;
  const model: FitModel = parsed.data;
  const ref = model.patterns[model.params.reference];
  if (!ref || !SIZE_STEPS.every((s) => ref.sizes[s])) return null;
  return model;
}

/** Najduža upisana dužina po kroju i broju (oprezno: savetnik pre kaže „duža“ nego „taman“). */
export function inseamsByFit(rows: { fit: string | null; inseam_cm: unknown }[]): InseamsByFit {
  const out: InseamsByFit = {};
  for (const row of rows) {
    if (!row.fit || !row.inseam_cm || typeof row.inseam_cm !== "object") continue;
    for (const size of Object.keys(row.inseam_cm)) {
      const cm = inseamFor(row.inseam_cm, size);
      if (cm == null || !/^\d{2}$/.test(size)) continue;
      const bySize = (out[row.fit] ??= {});
      bySize[size] = Math.max(bySize[size] ?? 0, cm);
    }
  }
  return out;
}

export type FitData = { model: FitModel; inseams: InseamsByFit };

let cache: { data: FitData | null; at: number } | null = null;
const KEEP_MS = 10 * 60_000;
const RETRY_MS = 60_000;

export async function loadFitModel(): Promise<FitData | null> {
  const now = Date.now();
  if (cache && now - cache.at < (cache.data ? KEEP_MS : RETRY_MS)) return cache.data;
  let data: FitData | null = null;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [fitModel, products] = await Promise.all([
      supabaseAdmin.rpc("get_fit_model"),
      supabaseAdmin
        .from("products")
        .select("fit, inseam_cm")
        .eq("category", "jeans")
        .eq("active", true),
    ]);
    if (fitModel.error) throw new Error(fitModel.error.message);
    const model = fitModel.data == null ? null : parseFitModel(fitModel.data);
    if (fitModel.data != null && !model) console.warn("[savetnik] zapis mera kroja nije potpun");
    if (model) data = { model, inseams: products.error ? {} : inseamsByFit(products.data ?? []) };
  } catch (e) {
    console.warn(
      "[savetnik] mere kroja nisu učitane:",
      e instanceof Error ? e.message.slice(0, 120) : "greška",
    );
  }
  cache = { data, at: now };
  return data;
}
