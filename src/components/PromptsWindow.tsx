import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CartThumb } from "@/components/CartLine";
import { ChoiceSheet } from "@/components/ChoiceSheet";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { useCartCatalog } from "@/hooks/useCartCatalog";
import { promptEvent, track } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { BUNDLE_BASE_PRICE } from "@/lib/bundle-pricing";
import { din, lineKey } from "@/lib/cart-helpers";
import { whatsappHref } from "@/lib/contact";
import { langOf } from "@/lib/intl";
import { memberAmount } from "@/lib/discounts";
import { MEMBER_CYCLE_DAYS, MEMBER_PCT } from "@/lib/member";
import { declineOffer, discountFor, makeCode, offerDeclined, savePromo } from "@/lib/promo";
import {
  candidates,
  closePrompt,
  currentModelPrice,
  isReturnVisit,
  markActive,
  markPrompt,
  mayPrompt,
  onLeaving,
  placeOf,
  screenBusy,
  type Candidate,
  type PromptKind,
} from "@/lib/prompts";
import { readSize } from "@/lib/shopper-context";

/** Ponuda od 10% na celu porudžbinu (vlasnik, 29. 12. 2026. i 2. 1. 2027). Ne sabira se sa paketom. */
const PCT = 10;
/** Ukupno gledanja u poseti posle kog se popust nudi i na tek otvorenom modelu. */
const OFFER_ALL = 10;
/** Povratak na karticu posle ovolike pauze. */
const AWAY_MS = 20_000;
/** Tek dodat par: kupac je usred kupovine, ništa se ne otvara preko toga. */
const JUST_ADDED_MS = 30_000;
const SHOWN_LINES = 3;

type Kind = Exclude<PromptKind, "kasa">;

const PARTNER = {
  "/postani-partner": {
    title: "Hoćete EXIT u svom butiku?",
    lead: "U jednom gradu radimo samo sa jednim butikom. Pošaljite naziv butika i grad, pa vam javljamo da li je slobodan i koji su uslovi.",
    message: "Zdravo, zanima me EXIT u mom butiku.\nNaziv butika: \nGrad: ",
  },
  "/private-label": {
    title: "Šijemo i za vaš brend",
    lead: "Napišite šta vam treba i koliko komada, pa se javljamo sa uslovima izrade.",
    message: "Zdravo, zanima me izrada za moj brend.\nŠta mi treba: \nKoliko komada: ",
  },
} as const;
const FOREIGN = {
  en: {
    title: "Not sure about your size?",
    lead: "Send us your height, weight and usual size on WhatsApp and we will tell you which size to take.",
    message: "Hello, which EXIT size should I take?\nHeight: \nWeight: \nUsual size: ",
    yes: "Ask on WhatsApp",
    no: "No, thanks",
    close: "Close",
  },
  de: {
    title: "Unsicher bei der Größe?",
    lead: "Schick uns Körpergröße, Gewicht und deine übliche Größe per WhatsApp, und wir sagen dir, welche Größe passt.",
    message: "Hallo, welche EXIT Größe passt mir?\nKörpergröße: \nGewicht: \nÜbliche Größe: ",
    yes: "Per WhatsApp fragen",
    no: "Nein, danke",
    close: "Schließen",
  },
} as const;

export default function PromptsWindow() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const cart = useCart();
  const { items, ready, subtotal, total, discount, promo, member, lastAdded } = cart;
  const { user, loading } = useAuth();
  /** 20% uz nalog koje prijavljenom kupcu sada važi, inače 0. */
  const memberPct = member?.pct ?? 0;
  const [kind, setKind] = useState<Kind>("korpa");
  const [open, setOpen] = useState(false);
  /** Popust je upravo prihvaćen na strani gde se to inače ne vidi. */
  const [taken, setTaken] = useState(false);
  const { blocking } = useCartCatalog(open && kind === "korpa");
  const place = placeOf(path);
  const sawModel = useRef(false);
  if (place === "model") sawModel.current = true;

  const now = useRef({ place, ready, inCart: 0, lastAdded, hasPromo: false, guest: false, canOffer: false });
  now.current = {
    place,
    ready,
    inCart: items.length,
    lastAdded,
    hasPromo: !!promo || memberPct > 0,
    guest: !loading && !user,
    // Dok se ne zna da li prijavljenom važi 20%, manji popust se ne nudi; ni kad je paket povoljniji.
    canOffer: !loading && (!user || (!!member && !memberPct)) && cart.discountSource !== "bundle",
  };
  const [returned] = useState(isReturnVisit);

  useEffect(() => {
    markActive();
    let here = 0;
    let all = 0;
    let at = window.location.pathname;
    let hiddenAt = 0;
    let waiting = returned;

    const show = (want: Kind): boolean => {
      const { lastAdded: added, place: where } = now.current;
      if (!now.current.ready || screenBusy() || !mayPrompt(want)) return false;
      if (where !== "korpa" && added && Date.now() - added.at < JUST_ADDED_MS) return false;
      // Savetnik je već otvoren, ili model nema nijedan broj na stanju.
      if (
        want === "broj" &&
        (!document.querySelector('.exit-buy-help[aria-expanded="false"]') ||
          !document.querySelector(".exit-buy-sizes button:not(:disabled)"))
      )
        return false;
      waiting = false;
      markPrompt(want);
      setTaken(false);
      setKind(want);
      setOpen(true);
      if (want === "popust") track("popust_ponuda");
      promptEvent(want, "shown");
      return true;
    };
    const list = (): Candidate[] =>
      candidates({
        place: now.current.place,
        inCart: now.current.inCart,
        hasPromo: now.current.hasPromo,
        guest: now.current.guest,
        canOffer: now.current.canOffer && !offerDeclined(),
        knowsSize: readSize() !== null,
        sawModel: sawModel.current,
      });
    /** Kupac odlazi ili se vratio: prvi prozor koji sme, bez čekanja. */
    const showFirst = () => list().some(([want]) => show(want as Kind));

    const tick = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const url = window.location.pathname;
      if (url !== at) {
        // Gledanje modela, korpe i ostalih se broji posebno, a razgledanje spiskova zajedno.
        if (placeOf(at) !== placeOf(url) || placeOf(url) === "model") here = 0;
        at = url;
      }
      if (waiting && now.current.ready && now.current.place) {
        // Vratio se sa punom korpom ili sa popustom koji nije iskoristio: to je prvo što vidi.
        const { inCart, hasPromo, lastAdded: added } = now.current;
        const want = added ? null : inCart ? "korpa" : hasPromo ? "podseti" : null;
        if (!want || !list().some(([k]) => k === want) || show(want)) waiting = false;
        if (waiting) return;
      }
      if (screenBusy()) return;
      here += 1;
      all += 1;
      for (const [want, after] of list()) {
        const due = here >= after || (want === "popust" && all >= OFFER_ALL);
        if (due && show(want as Kind)) return;
      }
    }, 1000);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        markActive();
      } else if (hiddenAt && Date.now() - hiddenAt >= AWAY_MS) showFirst();
    };
    document.addEventListener("visibilitychange", onVisibility);
    const offLeaving = onLeaving(showFirst);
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
    if (taken) return;
    if (kind === "popust") {
      declineOffer();
      track("popust_odbijen");
    }
    promptEvent(kind, "no");
  };
  const yes = () => {
    setOpen(false);
    closePrompt();
    promptEvent(kind, "yes");
  };
  const take = () => {
    const won = { pct: PCT, code: makeCode(PCT, "POPUST"), wonAt: Date.now() };
    savePromo(won);
    cart.applyPromo(won);
    track("popust_prihvacen");
    // Na modelu i u korpi se odmah vidi; drugde prozor potvrdi da je popust uključen.
    if (place === "model" || items.length > 0) return yes();
    promptEvent(kind, "yes");
    setTaken(true);
  };
  const more = items.length - SHOWN_LINES;

  const pct = kind === "nalog" ? MEMBER_PCT : kind === "popust" ? PCT : memberPct || (promo?.pct ?? PCT);
  /** Cena na koju se popust računa: korpa, otvoreni model ili najjeftiniji par. */
  const base = items.length > 0 ? subtotal : currentModelPrice();
  const off = (sum: number, p: number) =>
    p === MEMBER_PCT ? memberAmount(sum, p) : discountFor(sum, p);
  /** Šta kupac već plaća: uz nalog se poredi sa tim (paket, 10%), ne sa punom cenom. */
  const paid =
    kind !== "nalog"
      ? base
      : base - (items.length > 0 ? cart.discount : discountFor(base, promo?.pct ?? 0));
  const saved = off(base, pct) - (base - paid);
  const foreign = langOf(path) === "de" ? FOREIGN.de : FOREIGN.en;
  const partner = PARTNER[/private-label/.test(path) ? "/private-label" : "/postani-partner"];
  const titles: Record<Kind, string> = {
    popust: taken
      ? `Tvoj popust od ${pct}% je uključen`
      : items.length > 0
        ? `Uštedi ${din(saved)} na ovoj korpi`
        : base > 0
          ? `Uštedi ${din(saved)} na ovom modelu`
          : `${PCT}% popusta na celu porudžbinu`,
    nalog:
      base > 0 ? `Uz nalog plaćaš ${din(saved)} manje` : `${MEMBER_PCT}% popusta uz nalog`,
    podseti: `Tvoj popust od ${pct}% još nije iskorišćen`,
    korpa: place === "korpa" ? "Još jedan korak do porudžbine" : "Tvoja korpa te čeka",
    broj: "Ne znaš koji broj da uzmeš?",
    izbor: "Ne znaš koje farmerke da uzmeš?",
    partner: partner.title,
    strani: foreign.title,
  };
  const price = base > 0 && (
    <p className="exit-deal-price">
      {din(paid - saved)} <span>umesto {din(paid)}</span>
    </p>
  );
  const cheapest = `Na farmerke od ${din(BUNDLE_BASE_PRICE)} to je ${din(off(BUNDLE_BASE_PRICE, pct))} manje.`;

  return (
    <div className="storefront">
      <ChoiceSheet
        open={open}
        title={titles[kind]}
        onClose={no}
        closeLabel={kind === "strani" ? foreign.close : undefined}
      >
        {kind === "popust" && !taken && (
          <>
            {price}
            <p className="exit-choice-lead">
              {base > 0 ? "Bez popusta plaćaš punu cenu." : cheapest} Uključi ga sada i sam se
              obračuna u korpi. Ne sabira se sa paketom za 2 ili 3 para: uvek važi ono što je za tebe
              povoljnije.
            </p>
            <button type="button" className="exit-cta" onClick={take}>
              Uzmi {PCT}% popusta
            </button>
            <button type="button" className="exit-deal-no" onClick={no}>
              Ne, hvala
            </button>
          </>
        )}
        {kind === "popust" && taken && (
          <>
            <p className="exit-choice-lead">Čeka te u korpi. {cheapest}</p>
            {place === "spisak" ? (
              <button type="button" className="exit-cta" onClick={no}>
                Izaberi farmerke
              </button>
            ) : (
              <Link to="/katalog" className="exit-cta" onClick={no}>
                Izaberi farmerke <ArrowRight aria-hidden="true" />
              </Link>
            )}
          </>
        )}
        {kind === "nalog" && (
          <>
            {price}
            <p className="exit-choice-lead">
              {base > 0 ? "" : `${cheapest} `}Napravi nalog i uzmi {MEMBER_PCT}% na celu korpu, za
              jednu kupovinu u svakih {MEMBER_CYCLE_DAYS} dana. Popusti se ne sabiraju: važi najveći.
            </p>
            <Link to="/nalog" search={{ nazad: path }} className="exit-cta" onClick={yes}>
              Napravi nalog, uzmi {MEMBER_PCT}%
            </Link>
            <button type="button" className="exit-deal-no" onClick={no}>
              Ne sada
            </button>
          </>
        )}
        {kind === "podseti" && (
          <>
            {price}
            <p className="exit-choice-lead">
              {base > 0
                ? `Popust je već uključen: na ovom modelu plaćaš ${din(saved)} manje. Dodaj svoj broj i sam se obračuna.`
                : `Popust je već uključen i čeka te u korpi. ${cheapest}`}
            </p>
            {place === "model" ? (
              <button
                type="button"
                className="exit-cta"
                onClick={() => {
                  yes();
                  document
                    .querySelector(".exit-buy")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                Iskoristi popust
              </button>
            ) : (
              <Link to="/katalog" className="exit-cta" onClick={yes}>
                Iskoristi popust <ArrowRight aria-hidden="true" />
              </Link>
            )}
            <button type="button" className="exit-deal-no" onClick={no}>
              Ne sada
            </button>
          </>
        )}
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
                : `${discount > 0 ? `Ušteda od ${din(discount)} je već uračunata. ` : ""}Plaćaš kuriru kad paket stigne. Ako broj ne odgovara, zamena je besplatna ${SIZE_EXCHANGE.days} dana.`}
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
              {place === "korpa" ? "Ne još" : "Još razgledam"}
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
        {(kind === "partner" || kind === "strani") && (
          <>
            <p className="exit-choice-lead">{kind === "partner" ? partner.lead : foreign.lead}</p>
            <a
              className="exit-cta"
              href={whatsappHref(kind === "partner" ? partner.message : foreign.message)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={yes}
            >
              {kind === "partner" ? "Pošalji na WhatsApp" : foreign.yes}
            </a>
            <button type="button" className="exit-deal-no" onClick={no}>
              {kind === "partner" ? "Ne, hvala" : foreign.no}
            </button>
          </>
        )}
      </ChoiceSheet>
    </div>
  );
}
