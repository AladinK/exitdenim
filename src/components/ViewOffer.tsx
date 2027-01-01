import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { useCart } from "@/hooks/useCart";
import { promptEvent, track } from "@/lib/analytics";
import { closePrompt, markPrompt, mayPrompt, onEngaged, screenBusy } from "@/lib/prompts";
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
/** Toliko sekundi na jednom modelu, ili ukupno na više modela u istoj poseti. */
const ON_ONE = 8;
const ON_ALL = 15;
let watched = 0;

/**
 * Ko jedan model gleda 8 sekundi, ili više modela ukupno 15, dobija ponudu od 10% (vlasnik,
 * 29. 12. 2026. posle 15 s na jednom modelu; 1. 1. 2027: „Ubrzaj popape“). Popust važi samo ako ga
 * prihvati; ko zatvori prozor, ne dobija ga i ponuda se ne ponavlja. Računa se vreme
 * dok je strana na ekranu i ništa drugo nije otvoreno preko nje.
 */
export function ViewOffer({ price }: { price: number }) {
  const { promo, applyPromo } = useCart();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (readPromo() || offerDeclined()) return;
    let seen = 0;
    let touched = false;
    const offTouch = onEngaged(() => {
      touched = true;
    });
    const t = window.setInterval(() => {
      if (screenBusy()) return;
      seen += 1;
      watched += 1;
      // Pre 15 s samo ako je kupac dodirnuo stranu: pretraživaču se ništa ne otvara preko sadržaja.
      if (watched < ON_ALL && (seen < ON_ONE || !touched)) return;
      if (readPromo() || offerDeclined()) return window.clearInterval(t);
      if (!mayPrompt("popust")) return;
      window.clearInterval(t);
      markPrompt("popust");
      setOpen(true);
      track("popust_ponuda");
      promptEvent("popust", "shown");
    }, 1000);
    return () => {
      window.clearInterval(t);
      offTouch();
    };
  }, []);
  const decline = () => {
    declineOffer();
    setOpen(false);
    closePrompt();
    track("popust_odbijen");
    promptEvent("popust", "no");
  };
  const accept = () => {
    const won = { pct: PCT, code: makeCode(PCT, "POPUST"), wonAt: Date.now() };
    savePromo(won);
    applyPromo(won);
    setOpen(false);
    closePrompt();
    track("popust_prihvacen");
    promptEvent("popust", "yes");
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
