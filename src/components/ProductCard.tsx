import { Link } from "@tanstack/react-router";
import { oldPrice, DISCOUNT_PCT } from "@/lib/pricing";
import { productAlt } from "@/lib/seo-labels";
import type { ProductWithStock } from "@/lib/products.functions";
import { useState } from "react";
import { euro, useWholesalePrice } from "@/hooks/useWholesale";

const din = (value: number) => `${value.toLocaleString("sr-RS")} din`;

export function ProductCard({
  product,
  showB2B,
}: {
  product: ProductWithStock;
  showB2B?: boolean;
}) {
  const stock = (product.stock || {}) as Record<string, number>;
  const sizes = Object.keys(stock).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  const soldOut = sizes.length > 0 && !sizes.some((s) => stock[s] > 0);
  const available = sizes.filter((s) => stock[s] > 0).length;
  const lowStock = !soldOut && sizes.length >= 3 && available > 0 && available <= 2;
  const [hovered, setHovered] = useState(false);
  const [alternateReady, setAlternateReady] = useState(false);
  const alternate = product.gallery?.find(
    (url) => url !== product.image_url && /^https?:\/\//.test(url),
  );
  const wholesale = useWholesalePrice(product.id, Boolean(showB2B)) ?? product.wholesale;
  const price = Number(product.retail);
  const badge = soldOut
    ? { text: "Rasprodato", tone: "dark" }
    : lowStock
      ? { text: "Poslednji komadi", tone: "light" }
      : product.on_sale
        ? { text: `−${DISCOUNT_PCT}%`, tone: "accent" }
        : null;
  const meta = [product.fit, product.color].filter(Boolean).join(" · ");

  return (
    <Link
      to="/proizvod/$slug"
      params={{ slug: product.slug }}
      className="exit-product-card group block focus-visible:outline-none"
      aria-label={`${product.name}, ${din(price)}${soldOut ? ", rasprodato" : ""}`}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      data-alternate={alternateReady}
    >
      <div className="exit-product-media">
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={productAlt(product)}
            loading="lazy"
            decoding="async"
            className={`exit-product-primary ${soldOut ? "opacity-60 grayscale" : ""}`}
          />
        ) : (
          <div className="absolute inset-0 bg-foreground/5" />
        )}
        {hovered && alternate && (
          <img
            src={alternate}
            alt=""
            aria-hidden="true"
            decoding="async"
            onLoad={() => setAlternateReady(true)}
            className="exit-product-alternate"
          />
        )}
        {badge && (
          <span className="exit-product-badge" data-tone={badge.tone}>
            {badge.text}
          </span>
        )}
        {!soldOut && sizes.length > 0 && (
          <div className="exit-product-sizes" aria-hidden="true">
            <span>Veličine</span>
            <div>
              {sizes.map((s) => (
                <span key={s} data-out={stock[s] > 0 ? undefined : ""}>
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="exit-product-info">
        <h3 className="exit-product-name">{product.name}</h3>
        {meta && <p className="exit-product-meta">{meta}</p>}
        <p className="exit-product-price">
          <strong>{din(price)}</strong>
          {product.on_sale && <s>{din(oldPrice(price))}</s>}
        </p>
        {showB2B && <p className="exit-product-b2b">B2B {euro(wholesale)}</p>}
      </div>
    </Link>
  );
}
