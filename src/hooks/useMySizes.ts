import { useEffect, useMemo, useState } from "react";
import { useFitAdvice } from "@/hooks/useFit";
import { knownSize, readShopperContext, type ManualSizes } from "@/lib/shopper-context";

type Model = Parameters<typeof knownSize>[0] & { id: string };

/**
 * „Moj broj“ u listama modela: svaki model u svom broju, po istom pravilu kao strana modela. Nudi se
 * samo kupcu čije mere znamo, tek kad je računanje gotovo i kad bar jedan model ima njegov broj.
 */
export function useMySizes(models: Model[]) {
  const { forProduct, data } = useFitAdvice();
  const [manual, setManual] = useState<ManualSizes>({});
  useEffect(() => setManual(readShopperContext().manual), []);
  const sizes = useMemo(
    () => new Map(data ? models.map((p) => [p.id, knownSize(p, manual, forProduct)] as const) : []),
    [models, manual, data, forProduct],
  );
  return {
    available: [...sizes.values()].some((k) => k.by === "mere"),
    of: (p: Model) => sizes.get(p.id)?.size ?? null,
    forProduct,
  };
}
