import { fitName } from "@/lib/fit-names";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight } from "lucide-react";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { BuyCard } from "@/components/BuyCard";
import { BodyForm, OtherSize, SizeWhy } from "@/components/finder/measures";
import { Button } from "@/components/ui/button";
import { useFitSizes } from "@/hooks/useFitSizes";
import { ecommerce } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { bundleShort } from "@/lib/bundle-pricing";
import { adviseSize, type Body } from "@/lib/fit-advisor";
import { START_BODY, finderFits, fitWhy, fitsInStock, readBody, saveBody } from "@/lib/kroj-finder";
import { productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";

// Birač „Pronađite svoj broj“ (/moj-kroj; vlasnik, 15. 12. 2026): kupac upiše visinu i težinu i
// dobije broj, krojeve i modele u tom broju, spremne za korpu jednim dodirom. Jedan ulaz, jedna
// odluka (vlasnik, 16. 12.: put preko slikanja etikete je izbačen jer je bunio kupce). Izgled i
// glas prate ostatak prodavnice: ista slova, dugmad, klizači i kartice modela kao na strani modela.
// Mere ostaju na uređaju kupca (exit_fit_v1, exit_size_v1), pa strane modela same biraju njegov
// broj. Broj po krojevima računa server po našim šablonima kad su dostupni (mere se nikad ne šalju
// kupcu), inače važi javno pravilo vlasnika.

const inStockAny = (p: ProductWithStock) => Object.values(p.stock ?? {}).some((n) => n > 0);
const isJeans = (p: ProductWithStock) => p.category === "jeans" && p.active !== false;

export function KrojFinder() {
  const { data: products = [] } = useSuspenseQuery(productsQuery());
  const [body, setBody] = useState<Body>(START_BODY);
  const [known, setKnown] = useState(false);
  const [chosenFit, setChosenFit] = useState<string | null>(null);
  const resultsRef = useRef<HTMLElement>(null);

  // Mere koje je kupac već uneo (naslovna, savetnik na strani modela ili ranije ovde).
  useEffect(() => {
    const saved = readBody();
    if (!saved) return;
    setBody(saved);
    setKnown(true);
    if (window.location.hash === "#modeli") {
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start" }));
    }
  }, []);

  /** `keep`: promena „uže/komotnije“ ne sme da prebaci kupca na drugi kroj. */
  const update = (patch: Partial<Body>, keep: string | null = null) => {
    const next = { ...body, ...patch, waistCm: null };
    setBody(next);
    setKnown(true);
    setChosenFit(keep);
    saveBody(next);
  };

  const jeans = useMemo(() => products.filter((p) => isJeans(p) && inStockAny(p)), [products]);
  const available = useMemo(() => fitsInStock(products), [products]);
  const fits = finderFits(body, available);
  const { byFit, pending } = useFitSizes(
    body,
    fits.map((f) => f.fit),
    known,
  );

  const activeFit =
    chosenFit && fits.some((f) => f.fit === chosenFit) ? chosenFit : (fits[0]?.fit ?? null);
  const active = activeFit ? byFit[activeFit] : null;
  const size = active?.size ?? adviseSize({ ...body, waistCm: null }).ideal;
  // Modeli se menjaju tek kad je broj konačan, da metar ide glatko i lista ne treperi.
  const settledSize = useRef(size);
  if (!pending) settledSize.current = size;
  const listSize = settledSize.current;

  const shown = useMemo(() => {
    if (!known || !activeFit) return [];
    return jeans
      .filter((p) => p.fit === activeFit && (p.stock?.[listSize] ?? 0) > 0)
      .sort((a, b) => (a.bestseller ?? 9) - (b.bestseller ?? 9))
      .slice(0, 8);
  }, [known, activeFit, listSize, jeans]);

  const showModels = () => {
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    ecommerce.cta("finder_models", activeFit ?? "");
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
          / <span>Pronađite svoj broj</span>
        </nav>
        <h1 className="mt-3 md:mt-4 text-[clamp(2.25rem,6vw,4.5rem)] leading-none">
          Pronađite svoj broj
        </h1>
        <p className="mt-3 md:mt-4 max-w-2xl text-muted-foreground">
          Prevucite metar na svoju visinu i težinu. Broj vidite odmah.
        </p>
      </section>

      <section className="container-x pb-10 md:pb-16" aria-label="Unos mera">
        <div className="exit-finder-layout">
          <div className="exit-finder-panel">
            <BodyForm body={body} update={update} />
          </div>

          <aside className="exit-finder-result">
            {/* Na telefonu ovaj red stoji uz dno ekrana dok kupac podešava mere, pa broj uvek vidi. */}
            <div className="exit-finder-answer" data-known={known} aria-live="polite">
              <p
                className="exit-finder-size"
                data-known={known}
                data-pending={pending || undefined}
                aria-busy={pending}
              >
                <span key={known ? size : "-"}>{known ? size : "?"}</span>
              </p>
              <p className="exit-finder-label">
                <b>Vaš broj</b>
                <span>
                  {known && activeFit
                    ? `${fitName(activeFit)}, ${body.pref === "komotno" ? "komotno" : "uže"}`
                    : "Podesite mere"}
                </span>
              </p>
              {known && (
                <Button type="button" onClick={showModels}>
                  Modeli <ArrowDown />
                </Button>
              )}
            </div>
            {known && (
              <div className="exit-finder-rest">
                {active && (
                  <OtherSize
                    komotno={active.komotno}
                    usko={active.usko}
                    pref={body.pref}
                    onPref={(pref) => update({ pref }, activeFit)}
                  />
                )}
                <SizeWhy body={body} by={active?.by ?? "struk"} />
                <p className="mt-4 text-[14px] font-semibold">Krojevi za vas</p>
                <ul className="exit-finder-fits">
                  {fits.map(({ fit, why }) => (
                    <li key={fit}>
                      <button
                        type="button"
                        aria-pressed={fit === activeFit}
                        onClick={() => setChosenFit(fit)}
                      >
                        <span>
                          <b>{fitName(fit)}</b>
                          <small>{why || fitWhy(fit)}</small>
                        </span>
                        <strong>
                          <span className="sr-only">broj </span>
                          {byFit[fit].size}
                        </strong>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </section>

      <section
        ref={resultsRef}
        id="modeli"
        className="exit-finder-results container-x pb-16"
        aria-label="Modeli u vašem broju"
      >
        {known && activeFit ? (
          <>
            <h2 className="text-lg md:text-xl">
              {fitName(activeFit)} u broju {listSize}
            </h2>
            {shown.length ? (
              <ul className="exit-finder-grid exit-showroom-grid">
                {shown.map((product) => (
                  <FinderCard key={product.id} product={product} size={listSize} />
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-muted-foreground">
                U kroju {fitName(activeFit)} broj {listSize} je trenutno rasprodat. Izaberite drugi
                kroj iznad ili{" "}
                <Link
                  to="/katalog"
                  search={{ q: listSize }}
                  className="text-foreground underline underline-offset-4"
                >
                  pogledajte sve modele u broju {listSize}
                </Link>
                .
              </p>
            )}
            <ul className="mt-8 space-y-1 border-t border-border pt-5 text-[13px] text-muted-foreground">
              <li>Ne odgovara broj? Zamena je besplatna u roku od {SIZE_EXCHANGE.days} dana.</li>
              <li>EXIT DUO i TRIO: {bundleShort()}.</li>
              <li>Besplatna dostava u Srbiji. Plaćate kada preuzmete paket.</li>
            </ul>
            <p className="mt-4 text-sm">
              <Link
                to="/katalog"
                search={{ q: listSize }}
                className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4"
              >
                Svi modeli u broju {listSize} <ArrowRight className="h-4 w-4" />
              </Link>
            </p>
          </>
        ) : null}
      </section>
    </div>
  );
}

const FinderCard = memo(function FinderCard({
  product,
  size,
}: {
  product: ProductWithStock;
  size: string;
}) {
  return (
    <li className="exit-finder-card">
      <BuyCard product={product} size={size} source="finder_add" />
    </li>
  );
});
