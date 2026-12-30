import { useState } from "react";
import { Check } from "lucide-react";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { ProductCard } from "@/components/ProductCard";
import { SizeGrid } from "@/components/SizeGrid";
import { Button } from "@/components/ui/button";
import { useBuy } from "@/hooks/useBuy";
import { useCart } from "@/hooks/useCart";
import { cardModel, cardName } from "@/lib/card-name";
import { acceptable } from "@/lib/fit/resolve";
import { NO_FIT_ALONE, needsText, outOfStockText } from "@/lib/fit/text";
import type { ProductAdvice } from "@/lib/fit/types";
import type { ProductWithStock } from "@/lib/products.functions";
import {
  byMeasuresText,
  followAdviceFor,
  notMeasured,
  readShopperContext,
  rememberSize,
  sizeFit,
  wontFit,
} from "@/lib/shopper-context";

/** Šta preporuka kaže o ovom modelu, u prozoru za izbor broja. */
function adviceLine(a: ProductAdvice | null | undefined): string | null {
  if (!a || notMeasured(a)) return null;
  if (wontFit(a)) return NO_FIT_ALONE;
  if (a.state === "OUT_OF_STOCK" && a.size) return outOfStockText(a.size);
  if (a.state === "NEEDS_MEASUREMENT") return needsText(a);
  return a.size ? `${byMeasuresText(a.size)}.` : null;
}

/**
 * Kartica sa kupovinom: kad je broj za ovaj model poznat (izabran na strani, ili po merama kupca),
 * jedan dodir stavlja par u korpu; inače dugme prvo pita za broj. Partnerima (veleprodajne cene) i kod rasprodatog modela dugmeta nema.
 */
export function BuyCard({
  product,
  size,
  source,
  first,
  promo,
  showB2B,
  advice,
}: {
  product: ProductWithStock;
  size: string | null;
  source: string;
  first?: number;
  promo?: boolean;
  showB2B?: boolean;
  /** Završena preporuka baš za ovaj model; ide uz par u korpu kao trag. */
  advice?: ProductAdvice | null;
}) {
  const { setOpen } = useCart();
  const put = useBuy();
  const [added, setAdded] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const stock = product.stock ?? {};
  const sizes = Object.keys(stock).sort((a, b) => Number(a) - Number(b));
  const has = (s: string) => (stock[s] ?? 0) > 0;
  const ready = size && has(size) ? size : null;

  // Strana modela treba da otvori isti broj koji piše na kartici: broj po merama prati preporuku,
  // a broj koji je kupac sam izabrao pamti se za taj kroj.
  const keepSize = (s: string) => {
    const fit = sizeFit(product);
    // Broj koji je već sam izabrao za ovaj kroj ostaje njegov i kad je isti kao preporuka.
    const own = fit ? readShopperContext().manual[fit] : null;
    if (acceptable(advice ?? null) === s && own !== s) {
      followAdviceFor(fit);
      rememberSize(s);
    } else rememberSize(s, fit);
  };
  const buy = (s: string) => {
    setAsking(false);
    put(product, s, source, advice);
    keepSize(s);
    setAdded(s);
    setOpen(true);
  };

  const line = adviceLine(advice);
  const inCart = added !== null && (!ready || added === ready);
  return (
    <div className="exit-buy-card" onClickCapture={() => ready && keepSize(ready)}>
      <ProductCard product={product} first={first} promo={promo} showB2B={showB2B} />
      {!showB2B && sizes.some(has) && (
        <Button
          type="button"
          variant={ready && !inCart ? "default" : "outline"}
          className="exit-buy-card-action"
          aria-label={
            ready
              ? `Dodaj u korpu: ${product.name}, broj ${ready}`
              : `Izaberi broj i dodaj u korpu: ${product.name}`
          }
          onClick={() => (ready ? buy(ready) : setAsking(true))}
        >
          {inCart ? (
            <>
              <Check aria-hidden="true" /> U korpi · {added}
            </>
          ) : ready ? (
            `Dodaj · broj ${ready}`
          ) : (
            "Izaberi broj"
          )}
        </Button>
      )}
      <ChoiceSheet open={asking} title="Koji broj nosiš?" onClose={() => setAsking(false)}>
        <p className="exit-choice-lead">
          {[cardName(product), cardModel(product)].filter(Boolean).join(", ")}. Broj koji dodirneš
          ide pravo u korpu.
        </p>
        {line && <p className="exit-choice-advice">{line}</p>}
        <SizeGrid sizes={sizes} value={null} available={has} onPick={buy} />
      </ChoiceSheet>
    </div>
  );
}
