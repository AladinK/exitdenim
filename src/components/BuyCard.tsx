import { useState } from "react";
import { Check } from "lucide-react";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { ProductCard } from "@/components/ProductCard";
import { SizeGrid } from "@/components/SizeGrid";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/useCart";
import { ecommerce, itemFromProduct } from "@/lib/analytics";
import { cardModel, cardName } from "@/lib/card-name";
import type { ProductWithStock } from "@/lib/products.functions";
import { rememberSize } from "@/lib/shopper-context";

/**
 * Kartica sa kupovinom: kad je broj već izabran na strani, jedan dodir stavlja par u korpu; inače
 * dugme prvo pita za broj. Partnerima (veleprodajne cene) i kod rasprodatog modela dugmeta nema.
 */
export function BuyCard({
  product,
  size,
  source,
  first,
  promo,
  showB2B,
}: {
  product: ProductWithStock;
  size: string | null;
  source: string;
  first?: number;
  promo?: boolean;
  showB2B?: boolean;
}) {
  const { add, setOpen } = useCart();
  const [added, setAdded] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const stock = product.stock ?? {};
  const sizes = Object.keys(stock).sort((a, b) => Number(a) - Number(b));
  const has = (s: string) => (stock[s] ?? 0) > 0;
  const ready = size && has(size) ? size : null;

  const buy = (s: string) => {
    setAsking(false);
    add(
      {
        productId: product.id!,
        sku: product.sku!,
        slug: product.slug!,
        name: product.name!,
        size: s,
        unitPrice: Number(product.retail),
        image: product.image_url,
        bundle: product.bundle_offer !== false,
      },
      1,
    );
    rememberSize(s);
    setAdded(s);
    setOpen(true);
    ecommerce.addToCart(
      itemFromProduct(
        { ...product, name: product.name!, retail: product.retail! },
        { item_variant: s },
      ),
    );
    ecommerce.cta(source, product.fit ?? "");
  };

  const inCart = added !== null && (!ready || added === ready);
  return (
    <div className="exit-buy-card" onClickCapture={() => ready && rememberSize(ready)}>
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
        <SizeGrid sizes={sizes} value={null} available={has} onPick={buy} />
      </ChoiceSheet>
    </div>
  );
}
