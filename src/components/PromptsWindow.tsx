import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CartThumb } from "@/components/CartLine";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { useCart } from "@/hooks/useCart";
import { useCartCatalog } from "@/hooks/useCartCatalog";
import { promptEvent } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { din, lineKey } from "@/lib/cart-helpers";
import {
  closePrompt,
  isReturnVisit,
  markActive,
  markPrompt,
  mayPrompt,
  onLeaving,
  placeOf,
  promptFor,
  screenBusy,
  type PromptKind,
} from "@/lib/prompts";
import { readSize } from "@/lib/shopper-context";

/** Koliko kupac gleda jedan model bez izabranog broja, odnosno spisak bez otvorenog modela. */
const ON_MODEL = 25;
const ON_LIST = 30;
/** Povratak na karticu posle ovolike pauze. */
const AWAY_MS = 20_000;
/** Tek dodat par: kupac je usred kupovine, korpa se ne pominje. */
const JUST_ADDED_MS = 30_000;
const SHOWN_LINES = 3;

type Kind = Exclude<PromptKind, "popust" | "kasa">;
const TITLES: Record<Kind, string> = {
  korpa: "Tvoja korpa te čeka",
  broj: "Ne znaš koji broj da uzmeš?",
  izbor: "Ne znaš koje farmerke da uzmeš?",
};

export default function PromptsWindow() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { items, ready, total, lastAdded } = useCart();
  const [kind, setKind] = useState<Kind>("korpa");
  const [open, setOpen] = useState(false);
  const { blocking } = useCartCatalog(open && kind === "korpa");
  const place = placeOf(path);
  const sawModel = useRef(false);
  if (place === "model") sawModel.current = true;

  const now = useRef({ place, ready, inCart: 0, lastAdded });
  now.current = { place, ready, inCart: items.length, lastAdded };
  const [returned] = useState(isReturnVisit);

  useEffect(() => {
    markActive();
    let watched = 0;
    let at = window.location.pathname;
    let hiddenAt = 0;
    let waiting = returned;

    const show = (want: PromptKind | null) => {
      const added = now.current.lastAdded;
      if (!want || want === "popust" || want === "kasa" || !now.current.ready) return;
      if (want === "korpa" && added && Date.now() - added.at < JUST_ADDED_MS) return;
      // Savetnik je već otvoren, ili model nema nijedan broj na stanju.
      if (
        want === "broj" &&
        (!document.querySelector('.exit-buy-help[aria-expanded="false"]') ||
          !document.querySelector(".exit-buy-sizes button:not(:disabled)"))
      )
        return;
      if (screenBusy() || !mayPrompt(want)) return;
      waiting = false;
      markPrompt(want);
      setKind(want);
      setOpen(true);
      promptEvent(want, "shown");
    };
    const helpful = () =>
      promptFor({
        place: now.current.place,
        inCart: now.current.inCart,
        knowsSize: readSize() !== null,
        sawModel: sawModel.current,
      });

    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (window.location.pathname !== at) {
        // Gledanje modela se broji za svaki model posebno, a razgledanje spiskova zajedno.
        if (placeOf(at) === "model" || placeOf(window.location.pathname) === "model") watched = 0;
        at = window.location.pathname;
      }
      if (waiting && now.current.ready) {
        // Kupac koji se vratio sa punom korpom: čim je na strani prodavnice.
        if (!now.current.inCart || now.current.lastAdded) waiting = false;
        else if (now.current.place) return show("korpa");
      }
      if (screenBusy()) return;
      watched += 1;
      const want = helpful();
      if ((want === "broj" && watched >= ON_MODEL) || (want === "izbor" && watched >= ON_LIST))
        show(want);
    }, 1000);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        markActive();
      } else if (hiddenAt && Date.now() - hiddenAt >= AWAY_MS) show(helpful());
    };
    document.addEventListener("visibilitychange", onVisibility);
    const offLeaving = onLeaving(() => show(helpful()));
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisibility);
      offLeaving();
    };
  }, [returned]);

  // Strana ispod prozora se promenila (nazad na telefonu): prozor više nema o čemu da govori.
  const openedAt = useRef(path);
  useEffect(() => {
    if (openedAt.current !== path) setOpen(false);
    openedAt.current = path;
  }, [path]);

  const no = () => {
    setOpen(false);
    closePrompt();
    promptEvent(kind, "no");
  };
  const yes = () => {
    setOpen(false);
    closePrompt();
    promptEvent(kind, "yes");
  };
  const more = items.length - SHOWN_LINES;

  return (
    <div className="storefront">
      <ChoiceSheet open={open} title={TITLES[kind]} onClose={no}>
        {kind === "korpa" && (
          <>
            <ul className="exit-co-lines exit-prompt-lines">
              {items.slice(0, SHOWN_LINES).map((it) => (
                <li key={lineKey(it)}>
                  <span className="exit-co-line-photo">
                    <CartThumb src={it.image} sizes="56px" />
                  </span>
                  <span className="exit-co-line-text">
                    <span className="exit-co-line-name">{it.name}</span>
                    <span className="exit-co-line-meta">
                      Broj {it.size} · {it.quantity} kom
                    </span>
                  </span>
                  <span className="exit-co-line-price">{din(it.unitPrice * it.quantity)}</span>
                </li>
              ))}
            </ul>
            {more > 0 && <p className="exit-choice-lead">U korpi je i ostalo: {more}.</p>}
            <p className="exit-choice-lead">
              {blocking
                ? "Jedan broj iz korpe više nije na stanju. Otvori korpu i izaberi drugi."
                : `Plaćaš kuriru kad paket stigne. Ako broj ne odgovara, zamena je besplatna ${SIZE_EXCHANGE.days} dana.`}
            </p>
            {blocking ? (
              <Link to="/korpa" className="exit-cta" onClick={yes}>
                Otvori korpu <ArrowRight aria-hidden="true" />
              </Link>
            ) : (
              <Link to="/kasa" className="exit-cta" onClick={yes}>
                Završi kupovinu · {din(total)}
              </Link>
            )}
            <button type="button" className="exit-deal-no" onClick={no}>
              Još razgledam
            </button>
          </>
        )}
        {kind === "broj" && (
          <>
            <p className="exit-choice-lead">
              Podesi visinu i težinu i odmah vidiš svoj broj za ovaj model. Ako ipak ne odgovara,
              zamena je besplatna {SIZE_EXCHANGE.days} dana.
            </p>
            <button
              type="button"
              className="exit-cta"
              onClick={() => {
                yes();
                window.dispatchEvent(new Event("exit:open-advisor"));
              }}
            >
              Nađi moj broj
            </button>
            <button type="button" className="exit-deal-no" onClick={no}>
              Znam svoj broj
            </button>
          </>
        )}
        {kind === "izbor" && (
          <>
            <p className="exit-choice-lead">
              Izaberi kroj sa slike, pa model i broj. Pitamo jedno po jedno, a ako nisi siguran,
              kroj predlažemo po visini i težini.
            </p>
            <Link to="/izaberi" className="exit-cta" onClick={yes}>
              Pomozi mi da izaberem <ArrowRight aria-hidden="true" />
            </Link>
            <button type="button" className="exit-deal-no" onClick={no}>
              Ne, hvala
            </button>
          </>
        )}
      </ChoiceSheet>
    </div>
  );
}
