// Jedini ulaz u preporuku broja. Kupac šalje samo ono što je sam rekao, a dobija broj i opisne
// ocene za sve modele odjednom. Unos se ne loguje i ne čuva.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cleanProfile } from "./profile";
import type { FitAdviceResponse } from "./types";

/** Najviše 150 promena mera u 10 minuta po adresi (mobilne mreže dele adresu). */
const LIMIT = 150;
const WINDOW_MS = 10 * 60_000;
/**
 * Izmerene farmerke najtačnije otkrivaju mere krojeva kad se unos pomera po pola centimetra, a kupac
 * ih izmeri jednom ili dvaput. Zato najviše 30 RAZLIČITIH farmerki dnevno po adresi.
 */
const JEANS_LIMIT = 30;
const DAY_MS = 24 * 60 * 60_000;

export const adviseProfile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => cleanProfile(z.record(z.string(), z.unknown()).parse(d)))
  .handler(async ({ data }): Promise<FitAdviceResponse> => {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    const ip =
      (getRequestHeader("x-real-ip") ?? getRequestHeader("x-forwarded-for") ?? "")
        .split(",")[0]
        .trim() || "nepoznato";
    const { allow, allowDistinct } = await import("@/lib/rate-limit.server");
    if (!allow(`preporuka:${ip}`, LIMIT, WINDOW_MS)) return { ok: false };
    const { ref } = data;
    if (
      ref &&
      !allowDistinct(
        `farmerke:${ip}`,
        [ref.waist, ref.thigh, ref.hip].join("/"),
        JEANS_LIMIT,
        DAY_MS,
      )
    )
      return { ok: false };
    const { loadFitData } = await import("./data.server");
    const fitData = await loadFitData();
    if (!fitData) return { ok: false };
    const { adviseAll } = await import("./engine.server");
    return adviseAll(fitData, data);
  });
