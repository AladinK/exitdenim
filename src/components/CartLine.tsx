import { Link } from "@tanstack/react-router";
import { ChevronDown, Minus, Plus } from "lucide-react";
import { useCart, type CartItem } from "@/hooks/useCart";
import { MAX_QTY_PER_LINE, din, type LineInfo } from "@/lib/cart-helpers";
import { THUMB_WIDTHS } from "@/lib/image-urls";
import { rememberSize } from "@/lib/shopper-context";
import { rememberCard } from "@/lib/model-morph";
import { SmartImg } from "@/components/SmartImg";

/** Mala fotografija stavke: umanjena kopija kad postoji, a original ako ona ne uspe. */
export function CartThumb({ src, sizes = "88px" }: { src?: string | null; sizes?: string }) {
  return <SmartImg src={src} widths={THUMB_WIDTHS} sizes={sizes} alt="" />;
}

/** Veličina u stavki: mali padajući izbor kad je katalog poznat, inače samo broj. */
function SizeChoice({ item, info }: { item: CartItem; info: LineInfo | null }) {
  const { changeSize } = useCart();
  const sizes = info?.sizes ?? [];
  if (sizes.length < 2) return <span>Veličina {item.size}</span>;
  return (
    <label className="exit-cart-size">
      <span>Veličina</span>
      <span className="exit-cart-size-chip">
        <select
          value={item.size}
          onChange={(e) => {
            // Ručni izbor: preporuka ga ne menja i ne komentariše; važi i za ostale modele tog kroja.
            changeSize(item.productId, item.size, e.target.value);
            rememberSize(e.target.value, info?.fit);
          }}
          aria-label={`Veličina za ${item.name}`}
        >
          {sizes.map((s) => (
            <option
              key={s.size}
              value={s.size}
              disabled={s.inStock === false && s.size !== item.size}
            >
              {s.size}
              {s.inStock === false ? " – rasprodato" : ""}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden="true" />
      </span>
    </label>
  );
}

function LineProblem({ info }: { info: LineInfo | null }) {
  if (info?.status === "soldOut") {
    return (
      <p role="alert" className="exit-cart-problem">
        Ova veličina je u međuvremenu rasprodata. Izaberite drugu ili uklonite model.
      </p>
    );
  }
  if (info?.status === "unavailable") {
    return (
      <p role="alert" className="exit-cart-problem">
        Ovaj model više nije u ponudi. Uklonite ga iz korpe.
      </p>
    );
  }
  return null;
}

function Stepper({ item }: { item: CartItem }) {
  const { update } = useCart();
  const atMax = item.quantity >= MAX_QTY_PER_LINE;
  return (
    <div className="exit-cart-stepper" role="group" aria-label={`Količina, ${item.name}`}>
      <button
        type="button"
        onClick={() => update(item.productId, item.size, item.quantity - 1)}
        disabled={item.quantity <= 1}
        aria-label="Smanji količinu"
      >
        <Minus aria-hidden="true" />
      </button>
      <span aria-live="polite" aria-label={`${item.quantity} kom`}>
        {item.quantity}
      </span>
      <button
        type="button"
        onClick={() => update(item.productId, item.size, item.quantity + 1)}
        disabled={atMax}
        title={atMax ? `Najviše ${MAX_QTY_PER_LINE} komada po veličini` : undefined}
        aria-label="Povećaj količinu"
      >
        <Plus aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * Stavka korpe, ista u fioci i na strani korpe: fotografija, naziv, cena stavke, veličina koja
 * se menja na licu mesta, količina i uklanjanje (sa vraćanjem).
 */
export function CartLine({
  item,
  info,
  onNavigate,
}: {
  item: CartItem;
  info: LineInfo | null;
  onNavigate?: () => void;
}) {
  const { remove } = useCart();
  const problem = info?.status === "soldOut" || info?.status === "unavailable";
  return (
    <li className="exit-cart-line" data-problem={problem || undefined}>
      <Link
        to="/proizvod/$slug"
        params={{ slug: item.slug }}
        onClick={(event) => {
          rememberCard(item.slug, event.currentTarget);
          onNavigate?.();
        }}
        data-model-card={item.slug}
        className="exit-cart-line-photo"
        tabIndex={-1}
        aria-hidden="true"
      >
        <CartThumb src={item.image} />
      </Link>
      <div className="exit-cart-line-body">
        <div className="exit-cart-line-top">
          <Link
            to="/proizvod/$slug"
            params={{ slug: item.slug }}
            onClick={(event) => {
              rememberCard(item.slug, event.currentTarget.closest("li")!);
              onNavigate?.();
            }}
            className="exit-cart-line-name"
          >
            {item.name}
          </Link>
          <span className="exit-cart-line-price">{din(item.unitPrice * item.quantity)}</span>
        </div>
        <div className="exit-cart-line-meta">
          <SizeChoice item={item} info={info} />
          {item.quantity > 1 && <span>{din(item.unitPrice)} po komadu</span>}
        </div>
        <LineProblem info={info} />
        <div className="exit-cart-line-actions">
          <Stepper item={item} />
          <button
            type="button"
            onClick={() => remove(item.productId, item.size)}
            className="exit-cart-remove"
          >
            Ukloni
          </button>
        </div>
      </div>
    </li>
  );
}

/** Kratka poruka posle uklanjanja, sa dugmetom za vraćanje stavke. */
export function RemovedNotice({ className = "" }: { className?: string }) {
  const { lastRemoved, undoRemove } = useCart();
  if (!lastRemoved) return null;
  return (
    <div role="status" className={`exit-cart-removed ${className}`}>
      <span>
        Uklonjeno: {lastRemoved.item.name}, veličina {lastRemoved.item.size}
      </span>
      <button type="button" onClick={undoRemove}>
        Vrati
      </button>
    </div>
  );
}
