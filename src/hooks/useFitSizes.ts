import { useQueries } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { adviseSize, type Body } from "@/lib/fit-advisor";
import { adviseFit } from "@/lib/fit.functions";
import { SIZE_STEPS } from "@/lib/size-calc";

function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

/**
 * Broj po kroju za date mere. Računa ga server po našim šablonima (mere krojeva se nikad ne šalju
 * kupcu); dok odgovor ne stigne, ili kad kroj nema šablon, važi javno pravilo. Jedan zahtev po
 * kroju, tek kad kupac stane.
 */
export function useFitSizes(body: Body, fits: readonly string[], known: boolean) {
  const publicSize = adviseSize({ ...body, waistCm: null }).ideal;
  const settledBody = useSettled(JSON.stringify(body), 600);
  const exact = useQueries({
    queries: (known ? fits : []).map((fit) => ({
      queryKey: ["moj-kroj", fit, settledBody],
      queryFn: () => {
        const b = JSON.parse(settledBody) as Body;
        return adviseFit({
          data: {
            height: b.height,
            weight: b.weight,
            waistCm: null,
            tummy: b.tummy,
            thighs: b.thighs,
            pref: b.pref,
            fit,
            sizes: [...SIZE_STEPS],
            fits: [],
          },
        });
      },
      staleTime: Infinity,
      gcTime: 10 * 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    })),
  });
  const sizeByFit: Record<string, string> = {};
  fits.forEach((fit, i) => {
    const data = exact[i]?.data;
    sizeByFit[fit] =
      data && data.ok
        ? data.size.ideal
        : adviseSize({ ...body, waistCm: null }, SIZE_STEPS, fit).ideal;
  });
  return { sizeByFit, publicSize };
}
