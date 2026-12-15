// Savetnik za broj i kroj po merama kroja (vlasnik, 15. 12. 2026). Mere su poslovna tajna:
// računa ih server (fit-engine.server.ts), a kupac dobija samo broj i opisne ocene. Kad mere
// nisu dostupne, kroj nema šablon ili je previše zahteva, odgovor je { ok: false } i savetnik
// koristi javno pravilo vlasnika (fit-advisor.ts). Unos kupca se ne loguje i ne čuva.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const size = z.string().regex(/^\d{2}$/);
const fit = z.string().min(1).max(40);

const inputSchema = z.object({
  height: z.number().int().min(140).max(215),
  weight: z.number().int().min(40).max(170),
  waistCm: z.number().int().min(55).max(160).nullable(),
  tummy: z.enum(["ravan", "prosecan", "izrazen"]),
  thighs: z.enum(["uze", "prosecne", "jace"]),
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

export const adviseFit = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => inputSchema.parse(d))
  .handler(async ({ data }) => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const ip =
      (getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for") ?? "")
        .split(",")[0]
        .trim() || "nepoznato";
    const { allow } = await import("./rate-limit.server");
    if (!allow(`savetnik:${ip}`, LIMIT, WINDOW_MS)) return { ok: false as const };
    const { loadFitModel } = await import("./fit-model.server");
    const fitData = await loadFitModel();
    if (!fitData) return { ok: false as const };
    const { advise } = await import("./fit-engine.server");
    return advise(fitData.model, data, fitData.inseams);
  });
