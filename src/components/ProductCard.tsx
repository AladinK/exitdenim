import { fitName } from "@/lib/fit-names";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { productAlt } from "@/lib/seo-labels";
import { CARD_SIZES, CARD_WIDTHS } from "@/lib/image-urls";
import { SmartImg } from "@/components/SmartImg";
import { PriceTag } from "@/components/PriceTag";
import { ProductBadge } from "@/components/ProductBadge";
import { km, useShowKm } from "@/lib/km";
import { din as inDin, fewSizesLeft, productBadge, saleInfo } from "@/lib/sale";
import type { ProductWithStock } from "@/lib/products.functions";
import { rememberCard } from "@/lib/model-morph";
import { useState } from "react";
import { euro, useWholesalePrice } from "@/hooks/useWholesale";

/** `bundle`: kupac je na početnoj izabrao EXIT DUO (2) ili TRIO (3); strana modela ga otvara već izabranog. */
/** `first`: kartica u prvom redu strane; slika ne čeka skrol (0 je prva i ima prednost). */
/** `promo`: kartica u kategoriji promotivnih cena; samo tu stoji i procenat (vlasnik, 29. 12. 2026). */
export function ProductCard({ product, showB2B, bundle, promo = false, first }: { product: ProductWithStock; showB2B?: boolean; bundle?: 2 | 3; promo?: boolean; first?: number }) {
  const stock = (product.stock || {}) as Record<string, number>;
  const sizes = Object.keys(stock).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  const soldOut = sizes.length > 0 && !sizes.some((s) => stock[s] > 0);
  const fewLeft = soldOut ? null : fewSizesLeft(stock);
  // Cena paketa se kaže na strani modela i u korpi; na kartici stoji samo cena (29. 12. 2026).
  const flag = productBadge(product, soldOut, undefined, promo);
  const badge = flag?.kind === "bundle" ? null : flag;
  const sale = saleInfo(product);
  const din = useShowKm() ? km : inDin;
  const [hovered, setHovered] = useState(false);
  const [alternateReady, setAlternateReady] = useState(false);
  const alternate = product.gallery?.find((url) => url !== product.image_url && /^https?:\/\//.test(url));
  const wholesale = useWholesalePrice(product.id, Boolean(showB2B)) ?? product.wholesale;
  const label = [
    product.name,
    sale ? `${din(sale.price)}, sniženo sa ${din(sale.reference)}` : din(Number(product.retail)),
    !badge || badge.kind === "sale" ? null : badge.label,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Link
      to="/proizvod/$slug"
      params={{ slug: product.slug }}
      search={(bundle ? { paket: bundle } : undefined) as never}
      className="exit-product-card group block focus-visible:outline-none"
      aria-label={label}
      onClick={(event) => rememberCard(product.slug, event.currentTarget)}
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      data-alternate={alternateReady}
    >
      <div data-model-card={product.slug} className="relative aspect-[3/4] w-full overflow-hidden bg-secondary ring-0 ring-foreground/0 transition-[box-shadow] duration-500 group-focus-visible:ring-2 group-focus-visible:ring-foreground">
        {product.image_url ? (
          <SmartImg
            src={product.image_url}
            widths={CARD_WIDTHS}
            sizes={CARD_SIZES}
            alt={productAlt(product)}
            loading={first === undefined || first > 1 ? "lazy" : "eager"}
            fetchPriority={first === 0 ? "high" : undefined}
            className={`exit-product-primary absolute inset-0 h-full w-full object-cover ${soldOut ? "opacity-60 grayscale" : ""}`}
          />
        ) : (
          <div className="absolute inset-0 bg-foreground/5" />
        )}
        {hovered && alternate && <SmartImg src={alternate} widths={CARD_WIDTHS} sizes={CARD_SIZES} alt="" aria-hidden="true" loading="eager" onLoad={() => setAlternateReady(true)} className="exit-product-alternate absolute inset-0 h-full w-full object-cover" />}

        <span className="exit-fit-chip absolute bg-background/85 backdrop-blur-sm font-medium uppercase text-foreground">
          {fitName(product.fit)}
        </span>
        <div className="exit-card-flags absolute right-0 top-0 flex justify-end">
          {badge && <ProductBadge badge={badge} />}
        </div>

        {!soldOut && sizes.length > 0 && (
          <div className="absolute inset-x-3 bottom-3 hidden translate-y-3 opacity-0 transition-all duration-500 ease-out group-hover:translate-y-0 group-hover:opacity-100 md:block">
            <div className="bg-background/95 backdrop-blur-md px-4 py-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Dostupne veličine</span>
                <ArrowRight className="h-3.5 w-3.5 text-foreground transition-transform duration-300 group-hover:translate-x-0.5" />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] tabular-nums">
                {sizes.map((s) => (
                  <span key={s} className={stock[s] > 0 ? "text-foreground" : "text-muted-foreground/50 line-through"}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="exit-card-info">
        <h3 className="exit-card-name line-clamp-2">{product.name}</h3>
        <PriceTag product={product} size="card" />
        <div className="exit-card-meta">
          <span className="truncate">{product.color}</span>
          {showB2B && (
            <span className="shrink-0 uppercase tracking-[0.16em] text-accent tabular-nums">B2B {euro(wholesale)}</span>
          )}
        </div>
        {fewLeft && (
          <div className="exit-card-few">Još samo {fewLeft.length === 1 ? "broj" : "brojevi"} {fewLeft.join(" i ")}</div>
        )}
      </div>
    </Link>
  );
}
