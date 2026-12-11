import { Link } from "@tanstack/react-router";
import { Check, HandCoins, Phone, RefreshCcw, Truck, X } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { BUNDLE } from "@/lib/discounts";
import { BRAND, SIZE_EXCHANGE } from "@/lib/brand";
import { phoneHref } from "@/lib/contact";
import { din } from "@/lib/cart-helpers";

// Zajednički delovi korpe i kase (8.12.2026, vlasnik: korpa ne sme da plaši novog kupca).
// Svaka tvrdnja ovde je stvarna: plaćanje pouzećem, besplatna dostava, zamena veličine iz
// SIZE_EXCHANGE i popust iz discounts.ts. Ništa ne izmišljati i ne ponavljati isto više puta.

/** Red popusta u zbiru (dt/dd unutar CartTotals). */
export function DiscountRow({
  removable = false,
  showCode = true,
}: {
  removable?: boolean;
  showCode?: boolean;
}) {
  const { discount, discountPct, discountSource, promo, clearPromo } = useCart();
  if (discount <= 0 || !discountSource) return null;
  const label =
    discountSource === "wheel"
      ? `Točak sreće ${discountPct}%${showCode && promo ? ` · ${promo.code}` : ""}`
      : `Popust ${discountPct}% za ${BUNDLE.minQty}+ komada`;
  return (
    <div className="exit-sum-row exit-sum-discount">
      <dt>{label}</dt>
      <dd>
        −{din(discount)}
        {removable && discountSource === "wheel" && (
          <button type="button" onClick={clearPromo} aria-label="Ukloni popust sa točka sreće">
            <X aria-hidden="true" />
          </button>
        )}
      </dd>
    </div>
  );
}

/**
 * Zbir porudžbine. Sažeto (fioka): samo popust kad postoji i ukupno. Detaljno (korpa, kasa):
 * cena artikala, popust, dostava i ukupno.
 */
export function CartTotals({
  detailed = false,
  removable = false,
  showCode = true,
  credit = 0,
}: {
  detailed?: boolean;
  removable?: boolean;
  showCode?: boolean;
  /** Store kredit koji se oduzima u kasi. */
  credit?: number;
}) {
  const { subtotal, shipping, discount, total } = useCart();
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
      {credit > 0 && (
        <div className="exit-sum-row exit-sum-discount">
          <dt>Vaš kredit</dt>
          <dd>−{din(credit)}</dd>
        </div>
      )}
      <div className="exit-sum-total">
        <dt>Ukupno</dt>
        <dd>{din(total - credit)}</dd>
      </div>
    </dl>
  );
}

/** Tri stvari koje novog kupca najviše brinu, svaka jednom i kratko. */
export function CartAssurance({ className = "" }: { className?: string }) {
  const rows = [
    { icon: HandCoins, text: "Plaćate kuriru kad preuzmete paket, bez kartice" },
    { icon: Truck, text: "Besplatna dostava na adresu, 2–5 radnih dana" },
    {
      icon: RefreshCcw,
      text: `Veličina ne odgovara? Zamena je besplatna ${SIZE_EXCHANGE.days} dana`,
    },
  ];
  return (
    <ul className={`exit-assure ${className}`}>
      {rows.map(({ icon: Icon, text }) => (
        <li key={text}>
          <Icon aria-hidden="true" />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

/** Pomoć ljudskim glasom: broj za poziv, Viber i WhatsApp. */
export function HelpLine({
  className = "",
  label = "Pomoć oko veličine",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <p className={`exit-help ${className}`}>
      <Phone aria-hidden="true" />
      <span>
        {label}:{" "}
        <a href={phoneHref} className="tabular-nums">
          {BRAND.phoneLabel}
        </a>{" "}
        · poziv, Viber, WhatsApp
      </span>
    </p>
  );
}

/**
 * Put paketa (kasa): danas poručujete, kurir donosi, plaćate pri preuzimanju. Isprekidana linija
 * je šav, jedini ukrasni detalj korpe i kase.
 */
export function DeliveryRoute({ eta }: { eta: string | null }) {
  return (
    <ol className="exit-route">
      <li>
        <b>Danas poručujete</b>
        <span>Šaljemo za 1–2 radna dana</span>
      </li>
      <li>
        <b>Kurir donosi paket</b>
        <span>Besplatna dostava{eta ? `, okvirno ${eta}` : ", za 2–5 radnih dana"}</span>
      </li>
      <li data-pay>
        <b>Plaćate pri preuzimanju</b>
        <span>Gotovinom kuriru, bez plaćanja unapred</span>
      </li>
    </ol>
  );
}

const STEPS = ["Korpa", "Podaci", "Potvrda"] as const;

/** Koraci kupovine: kupac vidi da posle podataka nema ničeg drugog osim potvrde. */
export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Koraci kupovine" className="exit-steps-nav">
      <ol className="exit-steps">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const state = n < current ? "done" : n === current ? "current" : "todo";
          return (
            <li
              key={label}
              data-state={state}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span className="exit-step-dot" aria-hidden="true">
                {state === "done" ? <Check /> : n}
              </span>
              {n === 1 && current === 2 ? (
                <Link to="/korpa" className="exit-step-label">
                  {label}
                </Link>
              ) : (
                <span className="exit-step-label">{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
