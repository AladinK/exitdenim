// DynamicCartSummary: zbir porudžbine u fioci, korpi i kasi. Menja se sa svakom izmenom korpe
// i uvek pokazuje isto što server naplaćuje (lib/discounts.ts): cene artikala, paket EXIT DUO /
// EXIT TRIO, točak sreće ili 20% uz nalog (najveći), dostavu, ukupno i stvarnu uštedu u dinarima.
import { X } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { SavingsIndicator } from "@/components/SavingsIndicator";
import { din } from "@/lib/cart-helpers";
import { MEMBER_CYCLE_DAYS } from "@/lib/member";

/** Red popusta u zbiru (dt/dd unutar zbira). */
export function DiscountRow({
  removable = false,
  showCode = true,
}: {
  removable?: boolean;
  showCode?: boolean;
}) {
  const { discount, discountPct, discountSource, bundle, promo, clearPromo } = useCart();
  if (discount <= 0 || !discountSource) return null;
  const label =
    discountSource === "member"
      ? `${discountPct}% uz nalog`
      : discountSource === "wheel"
        ? `${promo?.code.startsWith("POPUST-") ? "Popust" : "Točak sreće"} ${discountPct}%${showCode && promo ? ` · ${promo.code}` : ""}`
        : `Paket ${bundle.label}`;
  return (
    <div className="exit-sum-row exit-sum-discount">
      <dt>
        {label}
        {discountSource === "member" && (
          <small className="block text-xs text-muted-foreground">
            Važi za jednu kupovinu u {MEMBER_CYCLE_DAYS} dana
          </small>
        )}
      </dt>
      <dd>
        −{din(discount)}
        {removable && discountSource === "wheel" && (
          <button type="button" onClick={clearPromo} aria-label="Ukloni popust">
            <X aria-hidden="true" />
          </button>
        )}
      </dd>
    </div>
  );
}

/**
 * Zbir porudžbine. Sažeto (fioka): popust kad postoji, ukupno i ušteda. Detaljno (korpa, kasa):
 * cena artikala, popust, dostava, ukupno i ušteda.
 */
export function DynamicCartSummary({
  detailed = false,
  removable = false,
  showCode = true,
}: {
  detailed?: boolean;
  removable?: boolean;
  showCode?: boolean;
}) {
  const { subtotal, shipping, discount, discountSource, bundle, total } = useCart();
  return (
    <dl className="exit-sum">
      {(detailed || discount > 0) && (
        <div className="exit-sum-row">
          <dt>Cena artikala</dt>
          <dd>{din(subtotal)}</dd>
        </div>
      )}
      <DiscountRow removable={removable} showCode={showCode} />
      {detailed && (
        <div className="exit-sum-row">
          <dt>Dostava</dt>
          <dd>{shipping === 0 ? "Besplatna" : din(shipping)}</dd>
        </div>
      )}
      <div className="exit-sum-total">
        <dt>Ukupno</dt>
        <dd>{din(total)}</dd>
      </div>
      {discount > 0 && (
        <div className="exit-sum-saved">
          <dt className="sr-only">Ušteda</dt>
          <dd>
            <SavingsIndicator
              amount={discount}
              label="Štedite"
              note={discountSource === "bundle" && bundle.label ? `uz ${bundle.label}` : undefined}
            />
          </dd>
        </div>
      )}
    </dl>
  );
}

/** Stari naziv, ostaje za postojeće uvoze. */
export const CartTotals = DynamicCartSummary;
