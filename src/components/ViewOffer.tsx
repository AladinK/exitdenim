import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { useCart } from "@/hooks/useCart";
import { track } from "@/lib/analytics";
import {
  discountFor,
  declineOffer,
  makeCode,
  offerDeclined,
  readPromo,
  savePromo,
} from "@/lib/promo";
import { din } from "@/lib/sale";

const PCT = 10;
const AFTER = 15;

/**
 * Ko isti model gleda duže od 15 sekundi, dobija ponudu od 10% (vlasnik, 29. 12. 2026). Popust važi
 * samo ako ga prihvati; ko zatvori prozor, ne dobija ga i ponuda se ne ponavlja. Računa se vreme
 * dok je strana na ekranu i ništa drugo nije otvoreno preko nje.
 */
export function ViewOffer({ price }: { price: number }) {
  const { promo, applyPromo } = useCart();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (readPromo() || offerDeclined()) return;
    let seen = 0;
    const t = window.setInterval(() => {
      const busy = document.querySelector(
        '.exit-window, [role="dialog"][data-state="open"], .exit-cart-drawer[aria-hidden="false"]',
      );
      if (document.visibilityState !== "visible" || busy) return;
      seen += 1;
      if (seen < AFTER) return;
      window.clearInterval(t);
      if (readPromo() || offerDeclined()) return;
      setOpen(true);
      track("popust_ponuda");
    }, 1000);
    return () => window.clearInterval(t);
  }, []);
  const decline = () => {
    declineOffer();
    setOpen(false);
    track("popust_odbijen");
  };
  const accept = () => {
    const won = { pct: PCT, code: makeCode(PCT, "POPUST"), wonAt: Date.now() };
    savePromo(won);
    applyPromo(won);
    setOpen(false);
    track("popust_prihvacen");
  };
  return (
    <>
      {promo && (
        <p className="exit-offer-on" role="status">
          <Check aria-hidden="true" /> Tvoj popust od {promo.pct}% je uključen i računa se u korpi.
        </p>
      )}
      <ChoiceSheet open={open} title="10% popusta za tebe" onClose={decline}>
        <p className="exit-deal-price">
          {din(price - discountFor(price, PCT))} <span>umesto {din(price)}</span>
        </p>
        <p className="exit-choice-lead">
          Popust važi za celu porudžbinu i sam se obračuna u korpi. Ne sabira se sa paketom za 2 ili
          3 para: uvek važi ono što je za tebe povoljnije.
        </p>
        <button type="button" className="exit-cta" onClick={accept}>
          Uzmi 10% popusta
        </button>
        <button type="button" className="exit-deal-no" onClick={decline}>
          Ne, hvala
        </button>
      </ChoiceSheet>
    </>
  );
}
