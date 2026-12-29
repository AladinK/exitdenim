// Savetnik za broj i kroj po merama kroja (vlasnik, 15. 12. 2026). Mere su poslovna tajna:
// računa ih server (fit-engine.server.ts), a kupac dobija samo broj i opisne ocene. Kad mere
// nisu dostupne, kroj nema šablon ili je previše zahteva, odgovor je { ok: false } i savetnik
// koristi javno pravilo vlasnika (fit-advisor.ts). Unos kupca se ne loguje i ne čuva.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const size = z.string().regex(/^\d{2}$/);
const fit = z.string().min(1).max(40);

const build = {
  height: z.number().int().min(140).max(215),
  weight: z.number().int().min(40).max(170),
  tummy: z.enum(["ravan", "prosecan", "izrazen"]),
  thighs: z.enum(["uze", "prosecne", "jace"]),
};

const inputSchema = z.object({
  ...build,
  waistCm: z.number().int().min(55).max(160).nullable(),
  pref: z.enum(["usko", "komotno"]),
  fit,
  sizes: z.array(size).max(12),
  fits: z.array(fit).max(12),
  inseam: z.record(size, z.number().min(50).max(120)).optional(),
});

export type AdviseFitInput = z.infer<typeof inputSchema>;

/** Najviše 60 zahteva u 10 minuta po adresi (savetnik šalje jedan zahtev kad kupac stane). */
const LIMIT = 60;
const WINDOW_MS = 10 * 60_000;

async function clientIp() {
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  return (
    (getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for") ?? "")
      .split(",")[0]
      .trim() || "nepoznato"
  );
}

/**
 * Brojevi za više krojeva odjednom (naslovna, „Pronađite svoj broj“, vođena kupovina): za svaki
 * kroj komotniji i uži broj i po čemu je određen. Jedan zahtev po promeni mera; krojeva bez šablona
 * nema u odgovoru, pa za njih važi javno pravilo. Mobilne mreže dele adresu, zato je granica viša.
 */
export const adviseSizes = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ ...build, fits: z.array(fit).min(1).max(6) }).parse(d))
  .handler(async ({ data }) => {
    const { allow } = await import("./rate-limit.server");
    if (!allow(`brojevi:${await clientIp()}`, 2 * LIMIT, WINDOW_MS)) return { ok: false as const };
    const { loadFitModel } = await import("./fit-model.server");
    const fitData = await loadFitModel();
    if (!fitData) return { ok: false as const };
    const { sizePair } = await import("./fit-engine.server");
    const { fits, ...body } = data;
    const sizes: Record<string, { komotno: string; usko: string; by: "struk" | "butina" }> = {};
    for (const name of new Set(fits)) {
      const pair = sizePair(fitData.model, { ...body, pref: "komotno" }, name);
      if (pair) sizes[name] = pair;
    }
    return { ok: true as const, sizes };
  });

export const adviseFit = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data }) => {
    const { allow } = await import("./rate-limit.server");
    if (!allow(`savetnik:${await clientIp()}`, LIMIT, WINDOW_MS)) return { ok: false as const };
    const { loadFitModel } = await import("./fit-model.server");
    const fitData = await loadFitModel();
    if (!fitData) return { ok: false as const };
    const { advise } = await import("./fit-engine.server");
    return advise(fitData.model, data, fitData.inseams);
  });
