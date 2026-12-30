import { fitName } from "@/lib/fit-names";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "@tanstack/react-router";
import { Check, ChevronRight } from "lucide-react";
import { useCart } from "@/hooks/useCart";
import { ecommerce, itemFromProduct } from "@/lib/analytics";
import type { ProductWithStock } from "@/lib/products.functions";
import { Button } from "@/components/ui/button";
import { FitAdvisor } from "@/components/FitAdvisor";
import { InseamInfo } from "@/components/InseamInfo";
import { PriceTag } from "@/components/PriceTag";
import { CartThumb } from "@/components/CartLine";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { bundleOptions } from "@/lib/bundle-pricing";
import { BundlePartners } from "@/components/BundlePartners";
import { useBundlePartners } from "@/hooks/useBundlePartners";
import { bestDiscount } from "@/lib/discounts";
import { bundleLines, din } from "@/lib/cart-helpers";
import { useFitAdvice } from "@/hooks/useFit";
import { acceptable } from "@/lib/fit/resolve";
import { traceOf, type ProductAdvice } from "@/lib/fit/types";
import {
  NO_PICK,
  byMeasuresText,
  firstPick,
  followAdvice,
  followAdviceFor,
  offeredSize,
  readShopperContext,
  rememberSize,
  sizeFit,
  type SizePick,
} from "@/lib/shopper-context";
import { inBundleOffer } from "@/lib/promotion-validator";
import { fewSizesLeft } from "@/lib/sale";
import { track } from "@/lib/analytics";

type StepKey = "size" | "pairs" | "order";
export type BundleGoal = 1 | 2 | 3;

const PAIRS: Record<BundleGoal, string> = { 1: "1 par", 2: "2 para", 3: "3 para" };

/**
 * Kupovina u koracima (vlasnik, 23. 12. 2026: „previše informacija, gubi se… prebaciti kupovinu
 * u korake, ekstremno laka i pregledna“). Uvek je otvoren samo jedan korak: broj, koliko pari,
 * pregled i poručivanje. Dodir na broj ili na „1 par“ sam otvara sledeći korak; završen korak
 * ostaje jedan red sa izborom i „Promeni“. Model van ponude paketa ima dva koraka.
 */
export function AddToCart({ product }: { product: ProductWithStock }) {
  const { add, setOpen, items, promo, total: cartTotal } = useCart();
  // Izabran broj i ko ga je izabrao: kupac, ili strana po njegovim merama (shopper-context.ts).
  const [pick, setPick] = useState<SizePick>(NO_PICK);
  const { size } = pick;
  const fit = useFitAdvice();
  const advice = fit.forProduct(product);
  const [missingPartner, setMissingPartner] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [needSize, setNeedSize] = useState(false);
  const [step, setStep] = useState<StepKey>("size");
  /** „Ne znam svoj broj“: savetnik je otvoren unutar prvog koraka. */
  const [advisor, setAdvisor] = useState(false);
  /** Kupac je otvarao savetnik: broj uzima dugmetom, ne biramo ga umesto njega. */
  const [asked, setAsked] = useState(false);
  // Koliko pari kupac namerava da uzme (1, EXIT DUO ili EXIT TRIO). U korpu ništa ne ide dok ne pritisne dugme.
  const [goal, setGoal] = useState<BundleGoal>(1);
  const inOffer = inBundleOffer(product);
  const navigate = useNavigate();
  const [showSticky, setShowSticky] = useState(false);
  const [mounted, setMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  // Paket izabran na početnoj (?paket=2 ili 3): strana se otvara sa njim i predlaže ostale parove.
  useEffect(() => {
    const wanted = Number(new URLSearchParams(window.location.search).get("paket"));
    if (inOffer && (wanted === 2 || wanted === 3)) setGoal(wanted);
    // Samo pri otvaranju strane.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Traka na telefonu stoji dok se koraci (bar prvi red brojeva) ne vide na ekranu.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setShowSticky(!entry.isIntersecting), {
      rootMargin: "-80px 0px -200px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Posle promene koraka vrh kupovine ostaje na ekranu, a čitač ekrana i tastatura idu na novi
  // korak. Pri samom otvaranju strane ništa se ne pomera.
  const moved = useRef(false);
  const goTo = (next: StepKey) => {
    moved.current = true;
    setStep(next);
  };
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const el = rootRef.current;
    if (!el) return;
    el.querySelector<HTMLElement>('[data-open="true"] .exit-buy-title')?.focus({
      preventScroll: true,
    });
    const box = el.getBoundingClientRect();
    if (box.top < 72 || box.top > window.innerHeight * 0.6) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [step]);
  const afterSize: StepKey = inOffer ? "pairs" : "order";

  // Kupac je u istom kroju već sam birao broj: ovde je izabran odmah, ako ga ima na stanju.
  useEffect(() => {
    const first = firstPick(product, readShopperContext().manual);
    if (!first.by) return;
    setPick((current) => (current.by === "rucno" ? current : first));
    if (first.size) setStep((current) => (current === "size" ? afterSize : current));
    // Samo pri otvaranju modela (komponenta se pravi iznova za svaki model).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preporuka bira broj samo iz završenog računanja za trenutne mere, i nikad preko ručnog izbora.
  // Računa se pri crtanju, pa se stari broj uz nove mere ne vidi ni na trenutak.
  const advised = !fit.ready || fit.pending ? undefined : acceptable(advice);
  const next = followAdvice(pick, advised, asked);
  if (next !== pick) {
    setPick(next);
    if (!next.size) setStep("size");
    else {
      setNeedSize(false);
      if (!asked && step === "size") setStep(afterSize);
    }
  }
  const offered = offeredSize(pick, advised);
  // Mere se upravo menjaju, a izabran broj je po starim merama: poručivanje čeka.
  const recounting = pick.by === "mere" && fit.pending;

  const picked = (s: string, by: "rucno" | "mere") => {
    setPick({ size: s, by });
    setNeedSize(false);
    ecommerce.selectSize(itemFromProduct(product), s);
    setAdvisor(false);
    goTo(afterSize);
  };
  const pickSize = (s: string) => {
    rememberSize(s, sizeFit(product));
    picked(s, "rucno");
  };
  /** „Uzmi broj 34“: broj prati preporuku, osim kad je samo privremen (fali jedna mera). */
  const takeAdvised = (a: ProductAdvice) => {
    if (!a.size) return;
    if (!acceptable(a)) return pickSize(a.size);
    followAdviceFor(sizeFit(product));
    rememberSize(a.size);
    picked(a.size, "mere");
  };

  const pickGoal = (g: BundleGoal) => {
    setGoal(g);
    setMissingPartner(null);
    track("bundle_select", { item_id: product.sku, pairs: g });
    // Uz jedan par nema šta više da se bira; uz dva ili tri kupac prvo vidi predložene parove.
    if (g === 1) goTo("order");
  };

  // Paket: ostale parove predlaže sistem (kroj koji kupac gleda), svaki sa svojim brojem.
  const { partners, complete, canSwap, swap, setPartnerSize } = useBundlePartners(
    product,
    inOffer ? goal : 1,
    pick,
    fit,
  );
  const withPartners = goal > 1 && complete;
  // Koliko se stvarno doplaćuje za ceo paket, po istom obračunu kao korpa i server.
  const packLines = [
    { price: Number(product.retail), quantity: 1, eligible: inOffer },
    ...partners.map((p) => ({ price: Number(p.product.retail), quantity: 1, eligible: true })),
  ];
  const allLines = [...bundleLines(items), ...packLines];
  const packCost =
    allLines.reduce((sum, l) => sum + l.price * l.quantity, 0) -
    bestDiscount(allLines, promo?.pct ?? 0).amount -
    cartTotal;
  const packSaved = packLines.reduce((sum, l) => sum + l.price, 0) - packCost;
  const inCart = items.reduce((sum, i) => sum + i.quantity, 0);

  const askSize = () => {
    setNeedSize(true);
    setStep("size");
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onAdd = (buyNow = false, pack = false) => {
    if (!size) {
      askSize();
      return;
    }
    const others = pack ? partners : [];
    const noSize = others.find((p) => !p.size);
    if (noSize) {
      setMissingPartner(noSize.product.id);
      goTo("pairs");
      return;
    }
    add(
      {
        productId: product.id,
        sku: product.sku,
        slug: product.slug,
        name: product.name,
        size,
        unitPrice: Number(product.retail),
        image: product.image_url,
        bundle: inOffer,
        fit: advice ? traceOf(advice) : undefined,
      },
      1,
    );
    ecommerce.addToCart(itemFromProduct(product, { item_variant: size }));
    for (const p of others) {
      add(
        {
          productId: p.product.id,
          sku: p.product.sku,
          slug: p.product.slug,
          name: p.product.name,
          size: p.size!,
          unitPrice: Number(p.product.retail),
          image: p.product.image_url,
          bundle: true,
          fit: p.advice ? traceOf(p.advice) : undefined,
        },
        1,
      );
      ecommerce.addToCart(itemFromProduct(p.product, { item_variant: p.size! }));
    }
    if (others.length) {
      track("bundle_add", { item_id: product.sku, pairs: others.length + 1, suggested: true });
    }
    setAdded(true);
    setTimeout(() => setAdded(false), 1400);
    if (buyNow) navigate({ to: "/kasa" });
    else setOpen(true);
  };

  const options = inOffer ? bundleOptions(Number(product.retail)) : [];
  const keys: StepKey[] = inOffer ? ["size", "pairs", "order"] : ["size", "order"];
  const at = keys.indexOf(step);
  // Samo iz stvarnog stanja: koje veličine su ostale, bez tvrdnji o brzini prodaje.
  const left = fewSizesLeft(
    Object.fromEntries(product.sizes.map((s) => [s, product.stock?.[s] ?? 0])),
  );
  const partnerNoSize = partners.some((p) => !p.size);
  const pairLines = [
    { id: product.id, name: product.name, image: product.image_url, size, price: product.retail },
    ...partners.map((p) => ({
      id: p.product.id,
      name: p.product.name,
      image: p.product.image_url,
      size: p.size,
      price: p.product.retail,
    })),
  ];

  return (
    <div ref={rootRef} className="exit-buy">
      <ol className="exit-buy-steps">
        <Step
          n={1}
          title="Izaberite broj"
          open={step === "size"}
          done={at > 0 && !!size}
          value={size ? `Broj ${size}` : null}
          note={
            pick.by === "mere"
              ? "po tvojim merama"
              : offered
                ? byMeasuresText(offered).toLowerCase()
                : pick.by === "proslo"
                  ? "kao prošli put"
                  : null
          }
          onOpen={() => goTo("size")}
        >
          <div className="exit-buy-sizes" role="group" aria-label="Broj">
            {product.sizes.map((s) => {
              const disabled = (product.stock?.[s] ?? 0) <= 0;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={disabled}
                  onClick={() => pickSize(s)}
                  aria-pressed={size === s}
                  aria-label={`Veličina ${s}${disabled ? " (nema na stanju)" : ""}`}
                >
                  {s}
                </button>
              );
            })}
          </div>
          {needSize && !size && (
            <p role="alert" className="exit-buy-alert">
              Izaberite broj da biste nastavili.
            </p>
          )}
          {left && (
            <p className="exit-buy-few">
              {left.length === 1
                ? `Na stanju je još samo broj ${left[0]}.`
                : `Na stanju su još samo brojevi ${left.join(" i ")}.`}
            </p>
          )}
          {offered && !advisor && advice && (
            <p className="exit-size-offer">
              {byMeasuresText(offered)}.
              <button type="button" onClick={() => takeAdvised(advice)}>
                Uzmi {offered}
              </button>
            </p>
          )}
          <InseamInfo inseam={product.inseam_cm} sizes={product.sizes} selected={size} />
          <button
            type="button"
            className="exit-buy-help"
            aria-expanded={advisor}
            onClick={() => {
              setAsked(true);
              setAdvisor((v) => !v);
            }}
          >
            {advisor ? "Zatvori savetnik" : "Ne znam svoj broj"}
          </button>
          {advisor && (
            <FitAdvisor product={product} fit={fit} advice={advice} onTake={takeAdvised} />
          )}
        </Step>

        {inOffer && (
          <Step
            n={2}
            title="Koliko pari želite?"
            open={step === "pairs"}
            done={at > 1}
            value={PAIRS[goal]}
            note={goal > 1 && packSaved > 0 ? `ušteda ${din(packSaved)}` : null}
            onOpen={size ? () => goTo("pairs") : undefined}
          >
            <div className="exit-buy-pairs">
              {options.map((o) => {
                const g = o.pairs as BundleGoal;
                return (
                  <button
                    key={o.key}
                    type="button"
                    aria-pressed={goal === g && g > 1}
                    onClick={() => pickGoal(g)}
                  >
                    <span className="exit-buy-pairs-name">
                      {PAIRS[g]}
                      {o.saving > 0 && <small>Ušteda {din(o.saving)}</small>}
                    </span>
                    <b>{din(o.total)}</b>
                    <ChevronRight aria-hidden />
                  </button>
                );
              })}
            </div>
            {goal > 1 && (
              <>
                <BundlePartners
                  partners={partners}
                  canSwap={canSwap}
                  missingId={missingPartner}
                  onSwap={swap}
                  onSize={(partner, value) => {
                    setPartnerSize(partner, value);
                    setMissingPartner(null);
                  }}
                />
                {missingPartner && (
                  <p role="alert" className="exit-buy-alert">
                    Izaberite broj i za predloženi par.
                  </p>
                )}
                <Button
                  className="exit-buy-main"
                  disabled={!complete}
                  onClick={() => {
                    const noSize = partners.find((p) => !p.size);
                    if (noSize) setMissingPartner(noSize.product.id);
                    else goTo("order");
                  }}
                >
                  {complete ? "Nastavi" : "Biramo predlog…"}
                </Button>
              </>
            )}
          </Step>
        )}

        <Step n={keys.length} title="Proverite i poručite" open={step === "order"}>
          <ul className="exit-buy-lines">
            {pairLines.map((l) => (
              <li key={l.id}>
                <span className="exit-buy-photo">
                  <CartThumb src={l.image} sizes="48px" />
                </span>
                <span className="exit-buy-line-name">
                  {l.name}
                  <small>Broj {l.size}</small>
                </span>
                <span className="exit-buy-line-price">{din(Number(l.price))}</span>
              </li>
            ))}
          </ul>
          <dl className="exit-buy-sum">
            {packSaved > 0 && (
              <div data-saved>
                <dt>Ušteda</dt>
                <dd>−{din(packSaved)}</dd>
              </div>
            )}
            <div>
              <dt>Dostava</dt>
              <dd>besplatna</dd>
            </div>
            <div data-total>
              <dt>{inCart > 0 ? "Dodaje se u korpu" : "Ukupno"}</dt>
              <dd>{din(packCost)}</dd>
            </div>
          </dl>
          <Button
            className="exit-buy-main"
            onClick={() => onAdd(true, withPartners)}
            disabled={recounting || (goal > 1 && (!complete || partnerNoSize))}
          >
            Naruči odmah
          </Button>
          <Button
            variant="outline"
            className="exit-buy-second"
            onClick={() => onAdd(false, withPartners)}
            disabled={recounting || (goal > 1 && (!complete || partnerNoSize))}
          >
            {added ? (
              <>
                <Check className="w-4 h-4" /> Dodato u korpu
              </>
            ) : (
              "Dodaj u korpu"
            )}
          </Button>
          <p className="exit-buy-sure">
            Plaćate kuriru kad paket stigne, za 2–5 radnih dana. Broj ne odgovara? Menjamo ga
            besplatno u roku od {SIZE_EXCHANGE.days} dana.
          </p>
        </Step>
      </ol>

      {/* Telefon: dok koraci nisu na ekranu, na dnu stoji cena i jedno dugme koje vodi na njih. */}
      {mounted &&
        createPortal(
          <div className="exit-buy-bar" data-show={showSticky || undefined} inert={!showSticky}>
            <div className="exit-buy-bar-price">
              <PriceTag product={product} size="bar" />
              <small>{size ? `Broj ${size}` : fitName(product.fit)}</small>
            </div>
            <Button
              onClick={() =>
                rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            >
              {size ? "Nastavi kupovinu" : "Izaberite broj"}
            </Button>
          </div>,
          document.body,
        )}
    </div>
  );
}

/** Jedan korak: naslov sa brojem; kad je završen, jedan red sa izborom i „Promeni“. */
function Step({
  n,
  title,
  open,
  done = false,
  value,
  note,
  onOpen,
  children,
}: {
  n: number;
  title: string;
  open: boolean;
  done?: boolean;
  value?: string | null;
  note?: string | null;
  onOpen?: () => void;
  children: ReactNode;
}) {
  const mark = (
    <span className="exit-buy-mark" aria-hidden>
      {done ? <Check /> : n}
    </span>
  );
  return (
    <li className="exit-buy-step" data-open={open} data-done={done || undefined}>
      {done && !open ? (
        <button type="button" className="exit-buy-head" onClick={onOpen}>
          {mark}
          <span className="exit-buy-value">
            {value}
            {note && <small> · {note}</small>}
          </span>
          <span className="exit-buy-change">Promeni</span>
        </button>
      ) : (
        <div className="exit-buy-head" aria-current={open ? "step" : undefined}>
          {mark}
          <h2 className="exit-buy-title" tabIndex={-1}>
            {title}
          </h2>
        </div>
      )}
      {/* Sklopljen korak ostaje u strani, sa svime što je kupac u njemu izabrao. */}
      <div className="exit-buy-panel" hidden={!open}>
        {children}
      </div>
    </li>
  );
}
