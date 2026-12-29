import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { adviseSize, type Body } from "@/lib/fit-advisor";
import { adviseSizes } from "@/lib/fit.functions";
import { SIZE_STEPS } from "@/lib/size-calc";

export function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

export type FitSize = {
  /** Broj po želji kupca („komotnije“ je polazna). */
  size: string;
  komotno: string;
  usko: string;
  /** „butina“: broj po struku bi stezao u nozi. */
  by: "struk" | "butina";
};

const estimate = (body: Body, fit: string, pref: Body["pref"]) =>
  adviseSize({ ...body, pref, waistCm: null }, SIZE_STEPS, fit).ideal;

/**
 * Broj po kroju za date mere, komotniji i uži. Dok kupac pomera metar, broj ide uživo po javnom
 * pravilu (`pending`); čim stane, server ga izračuna po našim šablonima (mere krojeva se nikad ne
 * šalju kupcu). Jedan zahtev za sve krojeve; promena „uže/komotnije“ ne traži novi.
 */
export function useFitSizes(body: Body, fits: readonly string[], known: boolean) {
  const { height, weight, tummy, thighs } = body;
  const key = JSON.stringify({ height, weight, tummy, thighs, fits: [...fits].sort() });
  const settledKey = useSettled(key, 220);
  const settled = settledKey === key;
  const { data, fetchStatus } = useQuery({
    queryKey: ["brojevi", settledKey],
    queryFn: ({ signal }) =>
      adviseSizes({
        data: JSON.parse(settledKey),
        signal: AbortSignal.any?.([signal, AbortSignal.timeout(4000)]) ?? signal,
      }),
    enabled: known && settled && fits.length > 0,
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const exact = settled && data?.ok ? data.sizes : null;
  const byFit: Record<string, FitSize> = {};
  for (const fit of fits) {
    const pair = exact?.[fit] ?? {
      komotno: estimate(body, fit, "komotno"),
      usko: estimate(body, fit, "usko"),
      by: "struk" as const,
    };
    byFit[fit] = { ...pair, size: pair[body.pref] };
  }
  return { byFit, pending: known && (!settled || fetchStatus === "fetching") };
}
