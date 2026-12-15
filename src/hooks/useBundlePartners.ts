import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCart } from "@/hooks/useCart";
import { pickUpsell, type UpsellPick } from "@/lib/cart-helpers";
import { productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";
import { inBundleOffer } from "@/lib/promotion-validator";
import { readShopperContext, type ShopperContext } from "@/lib/shopper-context";

export type BundlePartner = UpsellPick & { product: ProductWithStock };

/**
 * Predlog ostalih parova za paket EXIT DUO / EXIT TRIO na stranici modela (vlasnik,
 * 15. 12. 2026: sistem sam predlaže, kupac ne traži i ne klikće): isti kroj kao model koji
 * gleda, u broju koji je izabrao (ili birao ranije), pa modeli koje je otvarao i najprodavaniji.
 * Kupac može da zatraži drugi predlog i da promeni broj; u korpu ništa ne ide dok on ne potvrdi.
 */
export function useBundlePartners(
  product: ProductWithStock,
  pairs: 1 | 2 | 3,
  size: string | null,
) {
  const { items } = useCart();
  const { data: all } = useQuery({ ...productsQuery(), enabled: pairs > 1 });
  const [shopper, setShopper] = useState<ShopperContext>({ viewed: [], size: null });
  useEffect(() => setShopper(readShopperContext()), [product.id]);
  /** Koliko puta je kupac tražio drugi predlog, po mestu u paketu. */
  const [skips, setSkips] = useState<number[]>([0, 0]);
  /** Broj koji je kupac sam izabrao za predloženi model. */
  const [chosen, setChosen] = useState<Record<string, string>>({});

  const candidates = useMemo(() => {
    if (!all || pairs < 2) return [];
    return pickUpsell(all.filter(inBundleOffer), items, 12, {
      anchor: product,
      viewed: shopper.viewed,
      size: size ?? shopper.size,
    }) as BundlePartner[];
  }, [all, pairs, items, product, shopper, size]);

  const partners = useMemo(() => {
    const taken = new Set<string>();
    const out: BundlePartner[] = [];
    for (let slot = 0; slot < pairs - 1; slot++) {
      const free = candidates.filter((c) => !taken.has(c.product.id));
      if (!free.length) break;
      const pick = free[(skips[slot] ?? 0) % free.length];
      taken.add(pick.product.id);
      out.push({ ...pick, size: chosen[pick.product.id] ?? pick.size });
    }
    return out;
  }, [candidates, pairs, skips, chosen]);

  return {
    partners,
    /** Ima predlog za svako mesto u paketu. */
    complete: pairs > 1 && partners.length === pairs - 1,
    /** Ima još modela za zamenu. */
    canSwap: candidates.length > pairs - 1,
    swap: (slot: number) => setSkips((s) => s.map((v, i) => (i === slot ? v + 1 : v))),
    setPartnerSize: (productId: string, value: string) =>
      setChosen((c) => ({ ...c, [productId]: value })),
  };
}
