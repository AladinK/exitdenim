import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCart } from "@/hooks/useCart";
import type { useFitAdvice } from "@/hooks/useFit";
import { pickUpsell, type UpsellPick } from "@/lib/cart-helpers";
import { productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";
import { inBundleOffer } from "@/lib/promotion-validator";
import {
  NO_CONTEXT,
  readShopperContext,
  rememberSize,
  sizeFit,
  type ManualSizes,
  type ShopperContext,
  type SizePick,
} from "@/lib/shopper-context";

export type BundlePartner = UpsellPick & { product: ProductWithStock };

/**
 * Predlog ostalih parova za paket EXIT DUO / EXIT TRIO na stranici modela (vlasnik,
 * 15. 12. 2026: sistem sam predlaže, kupac ne traži i ne klikće): isti kroj kao model koji
 * gleda, pa modeli koje je otvarao i najprodavaniji. Svaki predlog ima SVOJ broj: po merama kupca
 * baš za taj model, ili onaj koji je u istom kroju sam izabrao; inače ga kupac bira. Broj sa modela
 * koji gleda se ne prepisuje na drugi kroj. U korpu ništa ne ide dok kupac ne potvrdi.
 */
export function useBundlePartners(
  product: ProductWithStock,
  pairs: 1 | 2 | 3,
  pick: SizePick,
  { forProduct, pending }: Pick<ReturnType<typeof useFitAdvice>, "forProduct" | "pending">,
) {
  const { items } = useCart();
  const { data: all } = useQuery({ ...productsQuery(), enabled: pairs > 1 });
  const [shopper, setShopper] = useState<ShopperContext>(NO_CONTEXT);
  useEffect(() => setShopper(readShopperContext()), [product.id]);
  /** Koliko puta je kupac tražio drugi predlog, po mestu u paketu. */
  const [skips, setSkips] = useState<number[]>([0, 0]);
  /** Broj koji je kupac sam izabrao za predloženi model. */
  const [chosen, setChosen] = useState<Record<string, string>>({});

  // Ručni izbor na ovoj strani važi i za ostale modele istog kroja; prihvaćena preporuka ga poništava.
  const manual = useMemo<ManualSizes>(() => {
    const fit = sizeFit(product);
    if (!fit) return shopper.manual;
    const rest = { ...shopper.manual };
    if (pick.by === "rucno" && pick.size) rest[fit] = pick.size;
    if (pick.by === "mere") delete rest[fit];
    return rest;
  }, [product, pick, shopper]);

  // Dok se broj računa, ostaje prethodni predlog: modeli i brojevi se ne smenjuju pred kupcem.
  const last = useRef<BundlePartner[]>([]);
  const candidates = useMemo(() => {
    if (!all || pairs < 2) return [];
    if (pending) return last.current;
    return (last.current = pickUpsell(all.filter(inBundleOffer), items, 12, {
      anchor: product,
      viewed: shopper.viewed,
      size: pick.size ?? shopper.size,
      manual,
      forProduct,
    }) as BundlePartner[]);
  }, [all, pairs, items, product, shopper, pick.size, manual, forProduct, pending]);

  const partners = useMemo(() => {
    const taken = new Set<string>();
    const out: BundlePartner[] = [];
    for (let slot = 0; slot < pairs - 1; slot++) {
      const free = candidates.filter((c) => !taken.has(c.product.id));
      if (!free.length) break;
      const next = free[(skips[slot] ?? 0) % free.length];
      taken.add(next.product.id);
      out.push({ ...next, size: chosen[next.product.id] ?? next.size });
    }
    return out;
  }, [candidates, pairs, skips, chosen]);

  return {
    partners,
    /** Ima predlog za svako mesto u paketu, sa brojevima iz završenog računanja. */
    complete: pairs > 1 && !pending && partners.length === pairs - 1,
    /** Ima još modela za zamenu. */
    canSwap: candidates.length > pairs - 1,
    swap: (slot: number) => setSkips((s) => s.map((v, i) => (i === slot ? v + 1 : v))),
    setPartnerSize: (partner: ProductWithStock, value: string) => {
      setChosen((c) => ({ ...c, [partner.id]: value }));
      rememberSize(value, sizeFit(partner));
    },
  };
}
