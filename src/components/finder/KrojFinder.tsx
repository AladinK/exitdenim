import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { BuyCard } from "@/components/BuyCard";
import { ProductCard } from "@/components/ProductCard";
import { useKeptFit, usePrecise, useSteadyFit } from "@/components/finder/useSteadyFit";
import { FitForm } from "@/components/fit/FitForm";
import { FitResult } from "@/components/fit/FitResult";
import { Button } from "@/components/ui/button";
import { ecommerce } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { bundleShort } from "@/lib/bundle-pricing";
import { sizeLabel, zoneLine } from "@/lib/fit-lines";
import { fitName } from "@/lib/fit-names";
import { outOfStockText } from "@/lib/fit/text";
import type { ProductAdvice } from "@/lib/fit/types";
import { fitsInStock, modelsForHim, otherFeel, type ModelsForHim } from "@/lib/kroj-finder";
import { productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";

// Birač „Pronađi svoj broj“ (/moj-kroj; vlasnik, 15. 12. 2026): kupac unese mere i dobije broj,
// krojeve koji mu odgovaraju i modele, spremne za korpu jednim dodirom. Broj, objašnjenje, krojevi i
// kartice čitaju isti završen odgovor motora (29. 12. 2026), a svaki model ima svoj broj: isti kroj
// ne znači uvek isti broj. Mere ostaju na uređaju kupca.

const models = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "model" : "modela"}`;

export function KrojFinder() {
  const { data: products = [] } = useSuspenseQuery(productsQuery());
  const available = useMemo(() => fitsInStock(products), [products]);
  const { update, known, pending, failed, retry, shown, fits, none, adviceFor } =
    useSteadyFit(available);
  const { openPrecise, precise } = usePrecise();

  const [kept, keepFit] = useKeptFit();
  const active = fits.find((f) => f.fit === kept) ?? fits[0] ?? null;

  /** Jedna mera još odlučuje: glavni korak je merenje, a modeli su ispod bez njegovog broja. */
  const provisional = active?.state === "NEEDS_MEASUREMENT";

  const byFit = useMemo(
    () => new Map(fits.map((f) => [f.fit, modelsForHim(products, f.fit, adviceFor)])),
    [fits, products, adviceFor],
  );
  const list = active ? byFit.get(active.fit)! : null;

  const resultRef = useRef<HTMLDivElement>(null);
  const modelsRef = useRef<HTMLElement>(null);
  const resultSeen = useSeen(resultRef);
  useOpenAtModels(modelsRef, Boolean(shown));

  const showModels = () => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    modelsRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    ecommerce.cta("finder_models", active?.fit ?? "");
  };

  return (
    <div className="exit-finder">
      <section className="exit-category-heading container-x pt-6 md:pt-14 pb-4 md:pb-8">
        <nav
          aria-label="Putanja"
          className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground"
        >
          <Link to="/" className="hover:text-foreground">
            Početna
          </Link>{" "}
          / <span>Pronađi svoj broj</span>
        </nav>
        <h1 className="mt-3 md:mt-4 text-[clamp(2.25rem,6vw,4.5rem)] leading-none">
          Pronađi svoj broj
        </h1>
        <p className="mt-3 md:mt-4 max-w-2xl text-muted-foreground">
          Podesi visinu i težinu. Odmah vidiš koji broj ti treba i koji krojevi ti odgovaraju.
        </p>
      </section>

      <section className="container-x pb-10 md:pb-16" aria-label="Tvoje mere">
        <div className="exit-finder-layout">
          <div className="exit-finder-panel">
            <FitForm mode="puno" />
          </div>

          <aside className="exit-finder-result" aria-label="Tvoja preporuka">
            {/* Na telefonu ovaj red stoji uz dno ekrana dok kupac podešava mere, pa broj uvek vidi.
                Čim se ispod pojavi cela preporuka, red se skloni. */}
            {active && (
              <div
                className="exit-finder-answer exit-finder-peek"
                data-away={resultSeen || undefined}
              >
                <p
                  className="exit-finder-size"
                  data-known="true"
                  data-two={active.between ? true : undefined}
                  data-pending={pending || undefined}
                >
                  <span key={sizeLabel(active)}>{sizeLabel(active)}</span>
                </p>
                <p className="exit-finder-label">
                  <b>{provisional ? "Okvirno" : "Tvoj broj"}</b>
                  <span>{fitName(active.fit)}</span>
                </p>
                <Button type="button" disabled={pending} onClick={showModels}>
                  Modeli <ArrowDown />
                </Button>
              </div>
            )}
            <div ref={resultRef} className="exit-finder-main">
              <FitResult
                size="veliko"
                advice={active ?? none}
                fit={active?.fit ?? null}
                known={known}
                pending={pending}
                failed={failed}
                onRetry={retry}
                onOther={
                  active?.other
                    ? () => {
                        keepFit(active.fit);
                        update({ feel: otherFeel(active.other!) });
                      }
                    : undefined
                }
                onPrecise={openPrecise}
                action={
                  active && (
                    <Button
                      type="button"
                      size="lg"
                      variant={provisional ? "outline" : "default"}
                      disabled={pending}
                      onClick={showModels}
                    >
                      {provisional ? "Pogledaj modele" : "Pogledaj modele za mene"} <ArrowDown />
                    </Button>
                  )
                }
              />
            </div>
            {fits.length > 0 && (
              <div className="exit-finder-rest" data-stale={pending || undefined} inert={pending}>
                <h2>Krojevi koji ti odgovaraju</h2>
                <ul className="exit-finder-fits">
                  {fits.map((f) => {
                    const { ready, unsure } = byFit.get(f.fit)!;
                    const count = ready.length || unsure.length;
                    return (
                      <li key={f.fit}>
                        <button
                          type="button"
                          aria-pressed={f === active}
                          onClick={() => keepFit(f.fit)}
                        >
                          <span>
                            <b>{fitName(f.fit)}</b>
                            <small>{zoneLine(f)}</small>
                            <small>
                              {count ? models(count) : "Tvoj broj trenutno nije na stanju"}
                            </small>
                          </span>
                          <strong>
                            <span className="sr-only">broj </span>
                            {sizeLabel(f)}
                          </strong>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </section>

      <section
        ref={modelsRef}
        id="modeli"
        className="exit-finder-results container-x pb-16"
        aria-label="Modeli za tebe"
        aria-busy={pending}
      >
        {active && list && (
          <div data-stale={pending || undefined} inert={pending}>
            <Models
              fit={active.fit}
              size={active.size}
              list={list}
              onPrecise={openPrecise}
              onOtherFit={
                [...byFit].find(([fit, m]) => fit !== active.fit && m.ready.length)?.[0] ?? null
              }
              onPickFit={keepFit}
            />
          </div>
        )}
      </section>
      {precise}
    </div>
  );
}

const SHOWN = 8;

function Models({
  fit,
  size,
  list: { ready, unsure, out },
  onPrecise,
  onOtherFit,
  onPickFit,
}: {
  fit: string;
  size: string | null;
  list: ModelsForHim;
  onPrecise: () => void;
  /** Kroj koji mu odgovara i ima ga u njegovom broju, kad ga ovaj nema. */
  onOtherFit: string | null;
  onPickFit: (fit: string) => void;
}) {
  const name = fitName(fit);
  // Svi u istom broju: kaže se jednom, u naslovu. Kad se razlikuju, broj piše uz svaki model.
  const same = ready.every((m) => m.size === ready[0].size) ? ready[0]?.size : null;
  return (
    <>
      <h2 className="text-lg md:text-xl">
        {ready.length && same ? `${name} u broju ${same}` : `${name}: modeli`}
      </h2>
      {ready.length > 0 && (
        <ul className="exit-finder-grid exit-showroom-grid">
          {ready.slice(0, SHOWN).map((m) => (
            <FinderCard
              key={m.product.id}
              product={m.product}
              advice={m.advice}
              size={m.size}
              note={m.size === size ? null : `U ovom modelu tvoj broj je ${m.size}.`}
            />
          ))}
        </ul>
      )}
      {!ready.length && unsure.length > 0 && (
        <>
          <p className="exit-finder-say">
            Broj ispod svakog modela biraš sam. Kad preciziraš preporuku, ovde piše tvoj broj.{" "}
            <button type="button" onClick={onPrecise}>
              Preciziraj preporuku
            </button>
          </p>
          <ul className="exit-finder-grid exit-showroom-grid">
            {unsure.slice(0, SHOWN).map((m) => (
              <FinderCard key={m.product.id} product={m.product} advice={m.advice} size={null} />
            ))}
          </ul>
        </>
      )}
      {!ready.length && !unsure.length && (
        <p className="exit-finder-say">
          {size
            ? `U kroju ${name} broj ${size} trenutno nije na stanju.`
            : `${name} trenutno nemamo.`}{" "}
          {onOtherFit && (
            <button type="button" onClick={() => onPickFit(onOtherFit)}>
              Pogledaj {fitName(onOtherFit)}
            </button>
          )}
        </p>
      )}
      {out.length > 0 && (
        <>
          <h3 className="exit-finder-out-title">Trenutno ih nema u tvom broju</h3>
          <ul className="exit-finder-grid exit-showroom-grid exit-finder-out">
            {out.slice(0, 4).map(({ product, advice }) => (
              <li key={product.id} className="exit-finder-card">
                <ProductCard product={product} />
                <p className="exit-finder-note">{outOfStockText(advice.size!)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      <ul className="mt-8 space-y-1 border-t border-border pt-5 text-[13px] text-muted-foreground">
        <li>Ne odgovara broj? Zamena je besplatna u roku od {SIZE_EXCHANGE.days} dana.</li>
        <li>EXIT DUO i TRIO: {bundleShort()}.</li>
        <li>Besplatna dostava u Srbiji. Plaćaš kad preuzmeš paket.</li>
      </ul>
      {same && ready.length > SHOWN && (
        <p className="mt-4 text-sm">
          <Link
            to="/katalog"
            search={{ q: same, fit }}
            className="inline-flex min-h-11 items-center gap-1.5 font-medium underline underline-offset-4"
          >
            Svi {name} modeli u broju {same} <ArrowRight className="h-4 w-4" />
          </Link>
        </p>
      )}
    </>
  );
}

const FinderCard = memo(function FinderCard({
  product,
  advice,
  size,
  note,
}: {
  product: ProductWithStock;
  advice: ProductAdvice;
  size: string | null;
  note?: string | null;
}) {
  return (
    <li className="exit-finder-card">
      <BuyCard product={product} size={size} advice={advice} source="finder_add" />
      {note && <p className="exit-finder-note">{note}</p>}
    </li>
  );
});

/** Da li se element vidi iznad donje ivice ekrana (red uz dno mu tada ustupa mesto). */
function useSeen(ref: RefObject<HTMLElement | null>) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(
      ([e]) => setSeen(e.isIntersecting || e.boundingClientRect.top < 0),
      { rootMargin: "0px 0px -120px" },
    );
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [ref]);
  return seen;
}

/**
 * Link „Pogledaj modele za mene“ (#modeli) vodi pravo na modele. Sa naslovne je odgovor već tu, pa
 * na mesto dovodi ruter; kad se strana otvori direktno, modeli stignu malo kasnije, i tada se strana
 * pomeri jednom, samo ako kupac u međuvremenu nije ništa dodirnuo.
 */
function useOpenAtModels(ref: RefObject<HTMLElement | null>, ready: boolean) {
  const waiting = useRef<boolean | null>(null);
  waiting.current ??= !ready;
  useEffect(() => {
    if (!waiting.current) return;
    const stop = () => (waiting.current = false);
    const events = ["pointerdown", "touchstart", "wheel", "keydown"] as const;
    for (const name of events) window.addEventListener(name, stop, { passive: true, once: true });
    return () => {
      for (const name of events) window.removeEventListener(name, stop);
    };
  }, []);
  useEffect(() => {
    if (!ready || !waiting.current || window.location.hash !== "#modeli") return;
    const go = () =>
      waiting.current && ref.current?.scrollIntoView({ behavior: "instant", block: "start" });
    go();
    // Pregledač još dovršava svoj blagi prelaz ka #modeli i prebaci cilj, pa se mesto potvrdi.
    const again = setTimeout(() => {
      go();
      waiting.current = false;
    }, 150);
    return () => clearTimeout(again);
  }, [ready, ref]);
}
