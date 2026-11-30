import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { catalogQuery } from "@/lib/product-queries";
import { addOneEffect, pickUpsell, type UpsellPick } from "@/lib/cart-helpers";
import { BUNDLE, piecesToBundle } from "@/lib/discounts";
import { ecommerce, track } from "@/lib/analytics";

const din = (n: number) => `${n.toLocaleString("sr-RS")} din`;

/**
 * Preporuka u korpi: farmerke prve (najbolja marža), sa veličinom koju kupac već nosi, tako da se
 * dodaju jednim dodirom. Svi iznosi su stvarni: koliko drugi par uštedi i za koliko raste ukupno,
 * po istom pravilu popusta kao korpa i server. Koristi isti keš kataloga kao prodavnica.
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
  const wheelPct = promo?.pct ?? 0;
  const missing = piecesToBundle(count);
  const bundleAhead = missing > 0 && !(promo && promo.pct >= BUNDLE.pct);
  const bundleOn = discountSource === "bundle";

  // Kad kupac dodavanjem otključa popust, kratko potvrdimo koliko štedi.
  const [unlocked, setUnlocked] = useState(false);
  const wasOn = useRef(bundleOn);
  useEffect(() => {
    if (bundleOn && !wasOn.current) {
      setUnlocked(true);
      const t = window.setTimeout(() => setUnlocked(false), 6000);
      wasOn.current = bundleOn;
      return () => window.clearTimeout(t);
    }
    wasOn.current = bundleOn;
  }, [bundleOn]);

  if (!items.length || !picks.length) return null;

  const first = addOneEffect(subtotal, count, wheelPct, Number(picks[0].product.retail));
  const title = bundleAhead
    ? `Drugi par i ${BUNDLE.pct}% popusta na sve`
    : bundleOn
      ? `${BUNDLE.pct}% popusta važi i za sledeći par`
      : "Dodajte uz porudžbinu";
  const progress = Math.min(count, BUNDLE.minQty) / BUNDLE.minQty;

  return (
    <section aria-label={title} className={`exit-upsell exit-upsell-${variant}`}>
      <div className="exit-upsell-head">
        <h2 className="exit-upsell-title">{title}</h2>
        {bundleAhead && first.saving > 0 && (
          <p className="exit-upsell-sub">
            Uz još jedan par štedite <b>{din(first.saving)}</b> na celoj porudžbini, a ukupno vam
            raste za {din(first.totalIncrease)}.
          </p>
        )}
        {(bundleAhead || bundleOn) && (
          <div className="exit-upsell-progress" aria-hidden="true">
            <span className="exit-upsell-bar" style={{ ["--fill" as string]: progress }}>
              <i />
            </span>
            <span className="exit-upsell-step">
              {Math.min(count, BUNDLE.minQty)} od {BUNDLE.minQty}
            </span>
          </div>
        )}
        {unlocked && discount > 0 && (
          <p className="exit-upsell-unlocked" role="status">
            <Check aria-hidden="true" /> Popust od {BUNDLE.pct}% je uključen: štedite{" "}
            {din(discount)}.
          </p>
        )}
      </div>
      <ul className="exit-upsell-list">
        {picks.map((pick, i) => (
          <UpsellCard
            key={pick.product.id}
            pick={pick}
            index={i}
            variant={variant}
            onNavigate={onNavigate}
            effect={addOneEffect(subtotal, count, wheelPct, Number(pick.product.retail))}
            bundleAhead={bundleAhead}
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
  effect,
  bundleAhead,
}: {
  pick: UpsellPick;
  index: number;
  variant: "drawer" | "page";
  onNavigate?: () => void;
  effect: ReturnType<typeof addOneEffect>;
  bundleAhead: boolean;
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
      >
        {p.image_url ? (
          <img src={p.image_url} alt={p.name ?? ""} loading="lazy" decoding="async" />
        ) : null}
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
      <div className="exit-upsell-price">
        <span>{din(price)}</span>
        {effect.saving > 0 && (
          <span className="exit-upsell-effect">
            {bundleAhead
              ? `Ukupno +${din(effect.totalIncrease)}`
              : `Sa popustom ${din(effect.totalIncrease)}`}
          </span>
        )}
      </div>
      <div className="exit-upsell-actions">
        {choosing && (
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
                {s.inStock === false ? " (nema)" : ""}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          onClick={onAdd}
          disabled={!size || added}
          className={`exit-upsell-add ${added ? "exit-upsell-done" : ""}`}
        >
          {added ? (
            <>
              <Check aria-hidden="true" /> Dodato
            </>
          ) : choosing ? (
            "Dodaj"
          ) : (
            `Dodaj, vel. ${size}`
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
