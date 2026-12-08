import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { catalogQuery } from "@/lib/product-queries";
import { addOneEffect, din, pickUpsell, type UpsellPick } from "@/lib/cart-helpers";
import { BUNDLE, piecesToBundle } from "@/lib/discounts";
import { ecommerce, track } from "@/lib/analytics";
import { CartThumb } from "@/components/CartLine";

/**
 * Preporuka u korpi: farmerke prve (najbolja marža), sa veličinom koju kupac već nosi, tako da se
 * dodaju jednim dodirom. Ponuda za drugi par stoji jednom, na vrhu, sa stvarnim iznosom koji drugi
 * par štedi (isto pravilo popusta kao korpa i server). Dugmad su tiha: glavna radnja korpe je
 * „Završi kupovinu“, a ne preporuka. Koristi isti keš kataloga kao prodavnica.
 */
export function CartUpsell({
  variant,
  enabled = true,
  onNavigate,
}: {
  variant: "drawer" | "page";
  enabled?: boolean;
  onNavigate?: () => void;
}) {
  const { items, count, subtotal, promo, discount, discountSource } = useCart();
  const { data } = useQuery({ ...catalogQuery(), enabled: enabled && items.length > 0 });
  const products = data?.products;
  const picks = useMemo(
    () => (products ? pickUpsell(products, items, variant === "drawer" ? 6 : 4) : []),
    [products, items, variant],
  );
  const titleId = useId();
  const wheelPct = promo?.pct ?? 0;
  const missing = piecesToBundle(count);
  const bundleAhead = missing > 0 && !(promo && promo.pct >= BUNDLE.pct);
  const bundleOn = discountSource === "bundle";

  // Kad kupac dodavanjem otključa popust, kartica ponude to kratko potvrdi.
  const [unlocked, setUnlocked] = useState(false);
  const wasOn = useRef(bundleOn);
  useEffect(() => {
    if (bundleOn && !wasOn.current) {
      setUnlocked(true);
      const t = window.setTimeout(() => setUnlocked(false), 2400);
      wasOn.current = bundleOn;
      return () => window.clearTimeout(t);
    }
    wasOn.current = bundleOn;
  }, [bundleOn]);

  if (!items.length || !picks.length) return null;

  const first = addOneEffect(subtotal, count, wheelPct, Number(picks[0].product.retail));
  const progress = Math.min(count, BUNDLE.minQty) / BUNDLE.minQty;
  const offer = bundleAhead || bundleOn;

  return (
    <section aria-labelledby={titleId} className={`exit-upsell exit-upsell-${variant}`}>
      {offer ? (
        <div className="exit-upsell-offer" data-unlocked={unlocked || undefined}>
          <h2 id={titleId} className="exit-upsell-title">
            {bundleOn ? (
              <>
                <Check aria-hidden="true" /> Popust {BUNDLE.pct}% je uključen
              </>
            ) : (
              `Drugi par: ${BUNDLE.pct}% popusta na sve`
            )}
          </h2>
          <p className="exit-upsell-sub">
            {bundleOn ? (
              <>
                Štedite <b>{din(discount)}</b>. Važi i za svaki sledeći par.
              </>
            ) : first.saving > 0 ? (
              <>
                Uz još jedan par štedite <b>{din(first.saving)}</b> na celoj porudžbini.
              </>
            ) : (
              `Od ${BUNDLE.minQty} komada popust važi za celu porudžbinu.`
            )}
          </p>
          <div className="exit-upsell-progress" aria-hidden="true">
            <span className="exit-upsell-bar" style={{ ["--fill" as string]: progress }}>
              <i />
            </span>
            <span className="exit-upsell-step">
              {Math.min(count, BUNDLE.minQty)} od {BUNDLE.minQty}
            </span>
          </div>
        </div>
      ) : (
        <h2 id={titleId} className="exit-upsell-heading">
          Možda vam se dopada
        </h2>
      )}
      <ul className="exit-upsell-list">
        {picks.map((pick, i) => (
          <UpsellCard
            key={pick.product.id}
            pick={pick}
            index={i}
            variant={variant}
            onNavigate={onNavigate}
          />
        ))}
      </ul>
    </section>
  );
}

function UpsellCard({
  pick,
  index,
  variant,
  onNavigate,
}: {
  pick: UpsellPick;
  index: number;
  variant: "drawer" | "page";
  onNavigate?: () => void;
}) {
  const { add } = useCart();
  const p = pick.product;
  const available = pick.sizes.filter((s) => s.inStock !== false);
  const [size, setSize] = useState<string>(
    pick.size ?? (available.length === 1 ? available[0].size : ""),
  );
  const [choosing, setChoosing] = useState(!pick.size);
  const [added, setAdded] = useState(false);
  const price = Number(p.retail);

  const onAdd = () => {
    if (!size || !p.id || !p.slug) return;
    add({
      productId: p.id,
      sku: p.sku ?? "",
      slug: p.slug,
      name: p.name ?? "",
      size,
      unitPrice: price,
      image: p.image_url ?? null,
    });
    ecommerce.addToCart({
      item_id: p.sku || p.id,
      item_name: p.name ?? "",
      item_category: p.category ?? null,
      item_variant: size,
      price,
      quantity: 1,
    });
    track("upsell_add", {
      item_id: p.sku || p.id,
      size,
      location: variant === "drawer" ? "fioka" : "korpa",
    });
    setAdded(true);
  };

  return (
    <li className="exit-upsell-card" style={{ ["--i" as string]: index }}>
      <Link
        to="/proizvod/$slug"
        params={{ slug: p.slug! }}
        onClick={onNavigate}
        className="exit-upsell-photo"
        tabIndex={-1}
        aria-hidden="true"
      >
        <CartThumb src={p.image_url} sizes="(min-width: 1024px) 200px, 150px" />
        {p.fit && p.fit !== "Cargo" && <span className="exit-upsell-fit">{p.fit}</span>}
      </Link>
      <Link
        to="/proizvod/$slug"
        params={{ slug: p.slug! }}
        onClick={onNavigate}
        className="exit-upsell-name"
      >
        {p.name}
      </Link>
      <div className="exit-upsell-price">{din(price)}</div>
      <div className="exit-upsell-actions">
        {choosing && !added && (
          <select
            value={size}
            onChange={(e) => setSize(e.target.value)}
            aria-label={`Veličina za ${p.name}`}
            className="exit-upsell-size"
          >
            {!size && <option value="">Veličina</option>}
            {pick.sizes.map((s) => (
              <option key={s.size} value={s.size} disabled={s.inStock === false}>
                {s.size}
                {s.inStock === false ? " – nema" : ""}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={onAdd}
          disabled={!size || added}
          className="exit-upsell-add"
          data-done={added || undefined}
          aria-label={
            added
              ? `${p.name} je dodat u korpu`
              : `Dodaj ${p.name}${size ? `, veličina ${size}` : ""}`
          }
        >
          {added ? (
            <>
              <Check aria-hidden="true" /> Dodato
            </>
          ) : (
            <>
              <Plus aria-hidden="true" /> {choosing || !size ? "Dodaj" : `Dodaj · vel. ${size}`}
            </>
          )}
        </button>
        {!choosing && !added && (
          <button type="button" onClick={() => setChoosing(true)} className="exit-upsell-other">
            Druga veličina
          </button>
        )}
      </div>
    </li>
  );
}
