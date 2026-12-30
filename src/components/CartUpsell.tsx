import { cardModel, cardName } from "@/lib/card-name";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, Plus } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { useFitAdvice } from "@/hooks/useFit";
import { catalogQuery } from "@/lib/product-queries";
import { addOneEffect, bundleLines, din, pickUpsell, type UpsellPick } from "@/lib/cart-helpers";
import { BUNDLE_OFFERS } from "@/lib/bundle-pricing";
import { ecommerce, track } from "@/lib/analytics";
import { traceOf } from "@/lib/fit/types";
import {
  NO_CONTEXT,
  readShopperContext,
  rememberSize,
  sizeFit,
  type ShopperContext,
} from "@/lib/shopper-context";
import { CartThumb } from "@/components/CartLine";

const PAIRS_WORD = ["", "jedan par", "2 para", "3 para"];

/**
 * CartUpsell: preporuka u korpi. Farmerke prve (najbolja marža). Svaki model ima svoj broj: po
 * merama kupca baš za taj model, ili onaj koji je u istom kroju već uzeo; tada se dodaje jednim
 * dodirom, inače kupac bira broj. Iznad preporuka stoji sledeći korak paketa sa stvarnim
 * iznosom doplate, po istom obračunu kao korpa i server: uz jedan par „Dodajte još jedan par za
 * samo 5.000 din“ (EXIT DUO), uz dva „Dodajte treći par za samo 4.000 din“ (EXIT TRIO). Kad je
 * točak sreće povoljniji od paketa, ponuda paketa se ne prikazuje. Dugmad su tiha: glavna radnja
 * korpe je „Završi kupovinu“. Koristi isti keš kataloga kao prodavnica.
 */
export function CartUpsell({
  enabled = true,
  ...props
}: {
  variant: "drawer" | "page";
  enabled?: boolean;
  onNavigate?: () => void;
}) {
  // Fioka postoji na svakoj strani: katalog i preporuku tražimo tek kad se prvi put otvori.
  const [seen, setSeen] = useState(enabled);
  useEffect(() => {
    if (enabled) setSeen(true);
  }, [enabled]);
  return seen ? <Upsell enabled={enabled} {...props} /> : null;
}

function Upsell({
  variant,
  enabled,
  onNavigate,
}: {
  variant: "drawer" | "page";
  enabled: boolean;
  onNavigate?: () => void;
}) {
  const { items, promo, discount, discountSource, bundle } = useCart();
  const { forProduct, pending, ready } = useFitAdvice();
  const { data } = useQuery({ ...catalogQuery(), enabled: enabled && items.length > 0 });
  const products = data?.products;
  // Šta je kupac gledao i koji broj nosi (samo sa ovog uređaja): preporuke prate to.
  const [shopper, setShopper] = useState<ShopperContext>(NO_CONTEXT);
  useEffect(() => {
    if (enabled) setShopper(readShopperContext());
  }, [enabled, items.length]);
  // Dok se broj računa, ostaje prethodni predlog: kartice i brojevi se ne smenjuju pred kupcem.
  const last = useRef<UpsellPick[]>([]);
  const picks = useMemo(() => {
    if (!products || !ready) return [];
    if (pending) return last.current;
    return (last.current = pickUpsell(products, items, variant === "drawer" ? 6 : 4, {
      ...shopper,
      forProduct,
    }));
  }, [products, items, variant, shopper, forProduct, pending, ready]);
  const titleId = useId();
  const wheelPct = promo?.pct ?? 0;
  const lines = useMemo(() => bundleLines(items), [items]);
  // Šta bi svaki preporučeni model uradio porudžbini da se doda.
  const effects = useMemo(
    () =>
      picks.map((pick) =>
        addOneEffect(
          lines,
          wheelPct,
          Number(pick.product.retail),
          pick.product.bundle_offer !== false,
        ),
      ),
    [picks, lines, wheelPct],
  );
  const bundleOn = discountSource === "bundle" && discount > 0;

  // Kad kupac dodavanjem otključa paket (ili veći paket), kartica ponude to kratko potvrdi.
  const [unlocked, setUnlocked] = useState(false);
  const lastLabel = useRef(bundleOn ? bundle.label : null);
  const currentLabel = bundleOn ? bundle.label : null;
  useEffect(() => {
    if (currentLabel && currentLabel !== lastLabel.current) {
      lastLabel.current = currentLabel;
      setUnlocked(true);
      const t = window.setTimeout(() => setUnlocked(false), 2400);
      return () => window.clearTimeout(t);
    }
    lastLabel.current = currentLabel;
  }, [currentLabel]);

  if (!items.length || !picks.length) return null;

  // Sledeći korak: modeli čijim dodavanjem paket donosi novu uštedu. U naslovu je najniža
  // doplata među preporukama; svaka kartica nosi svoju („u paketu 5.000 din“).
  const steps = effects.filter((e) => e.bundleAfter && e.saving > 0);
  const next = steps.length
    ? steps.reduce((best, e) => (e.totalIncrease < best.totalIncrease ? e : best))
    : null;
  const pairs = bundle.pairs;
  const target = next ? pairs + 1 : null;
  const offer = Boolean(next) || bundleOn;

  return (
    <section aria-labelledby={titleId} className={`exit-upsell exit-upsell-${variant}`}>
      {offer ? (
        <div className="exit-upsell-offer" data-unlocked={unlocked || undefined}>
          {bundleOn && (
            <p className="exit-upsell-on">
              <Check aria-hidden="true" /> {bundle.label} je uključen: štedite{" "}
              <b>{din(discount)}</b>
            </p>
          )}
          {next ? (
            <>
              <h2 id={titleId} className="exit-upsell-title">
                Dodajte {pairs === 2 ? "treći par" : "još jedan par"} za samo{" "}
                {din(next.totalIncrease)}
              </h2>
              <p className="exit-upsell-sub">
                {next.bundleAfter}: {PAIRS_WORD[target ?? 0] ?? `${target} para`} po izboru,{" "}
                <b>{din(next.discountAfter)}</b> manje nego zasebno.
                {target === BUNDLE_OFFERS.trio.pairs ? " Najbolja vrednost po komadu." : ""}
              </p>
              {target && target <= BUNDLE_OFFERS.trio.pairs && (
                <div className="exit-upsell-progress" aria-hidden="true">
                  <span
                    className="exit-upsell-bar"
                    style={{ ["--fill" as string]: pairs / target }}
                  >
                    <i />
                  </span>
                  <span className="exit-upsell-step">
                    {pairs} od {target}
                  </span>
                </div>
              )}
            </>
          ) : (
            <h2 id={titleId} className="exit-upsell-sub">
              {bundle.trios > 0 && bundle.singles === 0
                ? "Imate najbolju vrednost po komadu. Ako želite, dodajte još nešto:"
                : "Ako želite, dodajte još nešto:"}
            </h2>
          )}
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
            pending={pending}
            inBundle={
              effects[i]?.bundleAfter && effects[i].saving > 0 ? effects[i].totalIncrease : null
            }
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
  pending,
  inBundle,
  onNavigate,
}: {
  pick: UpsellPick;
  index: number;
  variant: "drawer" | "page";
  /** Broj po merama se upravo računa: tada se može dodati samo broj koji je kupac izabrao. */
  pending: boolean;
  /** Stvarna doplata za ovaj model kad se doda u paket, ili null kad paket ne donosi uštedu. */
  inBundle: number | null;
  onNavigate?: () => void;
}) {
  const { add } = useCart();
  const p = pick.product;
  const [chosen, setChosen] = useState<string | null>(null);
  const [other, setOther] = useState(false);
  const size = chosen ?? pick.size ?? "";
  const choosing = other || chosen !== null || !pick.size;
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
      bundle: p.bundle_offer !== false,
      fit: pick.advice ? traceOf(pick.advice) : undefined,
    });
    if (chosen) rememberSize(chosen, sizeFit(p));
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
      </Link>
      <Link
        to="/proizvod/$slug"
        params={{ slug: p.slug! }}
        onClick={onNavigate}
        className="exit-upsell-name"
        aria-label={p.name ?? undefined}
      >
        {cardName(p)}
        <small>{cardModel(p)}</small>
      </Link>
      <div className="exit-upsell-price">
        {din(price)}
        {inBundle != null && <span className="exit-upsell-inpack">u paketu {din(inBundle)}</span>}
      </div>
      <div className="exit-upsell-actions">
        {choosing && !added && (
          <select
            value={size}
            onChange={(e) => setChosen(e.target.value)}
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
          disabled={!size || added || (pending && !chosen)}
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
          <button type="button" onClick={() => setOther(true)} className="exit-upsell-other">
            Druga veličina
          </button>
        )}
      </div>
    </li>
  );
}
