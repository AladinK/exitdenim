import { fitName } from "@/lib/fit-names";
import { Link } from "@tanstack/react-router";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, Check } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { ProductCard } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/useCart";
import { ecommerce, itemFromProduct } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { bundleShort } from "@/lib/bundle-pricing";
import { adviseFit } from "@/lib/fit.functions";
import { FIT_ADVISOR, PREFS, THIGHS, TUMMY, adviseSize, type Body } from "@/lib/fit-advisor";
import { START_BODY, finderFits, fitWhy, readBody, saveBody } from "@/lib/kroj-finder";
import { productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";
import { rememberSize } from "@/lib/shopper-context";
import { SIZE_STEPS } from "@/lib/size-calc";

// Birač „Pronađite svoj broj“ (/moj-kroj; vlasnik, 15. 12. 2026): kupac upiše visinu i težinu i
// dobije broj, krojeve i modele u tom broju, spremne za korpu jednim dodirom. Jedan ulaz, jedna
// odluka (vlasnik, 16. 12.: put preko slikanja etikete je izbačen jer je bunio kupce). Izgled i
// glas prate ostatak prodavnice: ista slova, dugmad, klizači i kartice modela kao na strani modela.
// Mere ostaju na uređaju kupca (exit_fit_v1, exit_size_v1), pa strane modela same biraju njegov
// broj. Broj po krojevima računa server po našim šablonima kad su dostupni (mere se nikad ne šalju
// kupcu), inače važi javno pravilo vlasnika.

const { height: H, weight: W } = FIT_ADVISOR;

function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return settled;
}

const fill = (value: number, min: number, max: number) =>
  ({ "--fill": `${((value - min) / (max - min)) * 100}%` }) as CSSProperties;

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

  const update = (patch: Partial<Body>) => {
    const next = { ...body, ...patch, waistCm: null };
    setBody(next);
    setKnown(true);
    setChosenFit(null);
    saveBody(next);
  };

  const jeans = useMemo(() => products.filter((p) => isJeans(p) && inStockAny(p)), [products]);
  const fitsInStock = useMemo(
    () => [...new Set(jeans.map((p) => p.fit).filter(Boolean) as string[])],
    [jeans],
  );
  const fits = finderFits(body, fitsInStock);
  const publicSize = adviseSize({ ...body, waistCm: null }).ideal;

  // Broj po krojevima iz naših šablona (server); dok ne stigne, ili kad kroj nema šablon, važi
  // javno pravilo. Jedan zahtev po kroju, tek kad kupac stane.
  const settledBody = useSettled(JSON.stringify(body), 600);
  const exact = useQueries({
    queries: (known ? fits : []).map(({ fit }) => ({
      queryKey: ["moj-kroj", fit, settledBody],
      queryFn: () => {
        const b = JSON.parse(settledBody) as Body;
        return adviseFit({
          data: {
            height: b.height,
            weight: b.weight,
            waistCm: null,
            tummy: b.tummy,
            thighs: b.thighs,
            pref: b.pref,
            fit,
            sizes: [...SIZE_STEPS],
            fits: [],
          },
        });
      },
      staleTime: Infinity,
      gcTime: 10 * 60_000,
      retry: false,
      refetchOnWindowFocus: false,
    })),
  });
  const sizeByFit: Record<string, string> = {};
  fits.forEach(({ fit }, i) => {
    const data = exact[i]?.data;
    sizeByFit[fit] = data && data.ok ? data.size.ideal : publicSize;
  });

  const activeFit =
    chosenFit && fits.some((f) => f.fit === chosenFit) ? chosenFit : (fits[0]?.fit ?? null);
  const size = (activeFit && sizeByFit[activeFit]) || publicSize;

  const shown = useMemo(() => {
    if (!known || !activeFit) return [];
    return jeans
      .filter((p) => p.fit === activeFit && (p.stock?.[size] ?? 0) > 0)
      .sort((a, b) => (a.bestseller ?? 9) - (b.bestseller ?? 9))
      .slice(0, 8);
  }, [known, activeFit, size, jeans]);

  const showModels = () => {
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    ecommerce.cta("finder_models", activeFit ?? "");
  };

  return (
    <div className="exit-finder">
      <section className="exit-category-heading container-x pt-10 md:pt-16 pb-6 md:pb-8">
        <nav
          aria-label="Putanja"
          className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground"
        >
          <Link to="/" className="hover:text-foreground">
            Početna
          </Link>{" "}
          / <span>Pronađite svoj broj</span>
        </nav>
        <h1 className="mt-4 text-[clamp(2.25rem,6vw,4.5rem)] leading-none">Pronađite svoj broj</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Upišite visinu i težinu. Za deset sekundi znate koji broj i kroj da naručite.
        </p>
      </section>

      <section className="container-x pb-10 md:pb-16" aria-label="Unos mera">
        <div className="exit-finder-layout">
          <div className="exit-finder-panel">
            <div className="exit-finder-form">
              <div className="grid grid-cols-2 gap-3">
                <Measure
                  label="Visina"
                  unit="cm"
                  value={body.height}
                  min={H.min}
                  max={H.max}
                  onChange={(height) => update({ height })}
                />
                <Measure
                  label="Težina"
                  unit="kg"
                  value={body.weight}
                  min={W.min}
                  max={W.max}
                  onChange={(weight) => update({ weight })}
                />
              </div>
              <Choice
                label="Butine"
                options={THIGHS}
                value={body.thighs}
                onChange={(thighs) => update({ thighs })}
              />
              <details className="exit-finder-more">
                <summary>Još preciznije: stomak i kako volite da sede</summary>
                <div className="mt-3 space-y-2">
                  <Choice
                    label="Stomak"
                    options={TUMMY}
                    value={body.tummy}
                    onChange={(tummy) => update({ tummy })}
                  />
                  <Choice
                    label="Da sede"
                    options={PREFS}
                    value={body.pref}
                    onChange={(pref) => update({ pref })}
                  />
                </div>
              </details>
            </div>
          </div>

          <aside className="exit-finder-result" aria-live="polite">
            <p className="text-[12px] text-muted-foreground">Vaš broj</p>
            <p className="exit-finder-size" data-known={known}>
              <span key={known ? size : "-"}>{known ? size : "?"}</span>
            </p>
            {known ? (
              <>
                <p className="mt-4 text-[12px] text-muted-foreground">Krojevi za vas</p>
                <ul className="exit-finder-fits">
                  {fits.map(({ fit, why }) => (
                    <li key={fit}>
                      <button
                        type="button"
                        aria-pressed={fit === activeFit}
                        onClick={() => setChosenFit(fit)}
                      >
                        <span className="font-semibold">{fitName(fit)}</span>
                        <span className="text-[12px] text-muted-foreground">
                          {why || fitWhy(fit)}
                          {sizeByFit[fit] !== size ? ` · u ovom kroju broj ${sizeByFit[fit]}` : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <Button type="button" size="lg" className="mt-4 w-full" onClick={showModels}>
                  Pogledajte modele u broju {size} <ArrowDown />
                </Button>
              </>
            ) : (
              <p className="mt-2 text-[13px] text-muted-foreground">
                Pomerite klizače ili upišite svoje mere.
              </p>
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
              {activeFit} u broju {size}
            </h2>
            {shown.length ? (
              <ul className="exit-finder-grid exit-showroom-grid">
                {shown.map((product) => (
                  <FinderCard key={product.id} product={product} size={size} />
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-muted-foreground">
                U kroju {activeFit} broj {size} je trenutno rasprodat. Izaberite drugi kroj iznad
                ili{" "}
                <Link
                  to="/katalog"
                  search={{ q: size }}
                  className="text-foreground underline underline-offset-4"
                >
                  pogledajte sve modele u broju {size}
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
                search={{ q: size }}
                className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4"
              >
                Svi modeli u broju {size} <ArrowRight className="h-4 w-4" />
              </Link>
            </p>
          </>
        ) : null}
      </section>
    </div>
  );
}

function FinderCard({ product, size }: { product: ProductWithStock; size: string }) {
  const { add, setOpen } = useCart();
  const [added, setAdded] = useState(false);
  const buy = () => {
    add(
      {
        productId: product.id!,
        sku: product.sku!,
        slug: product.slug!,
        name: product.name!,
        size,
        unitPrice: Number(product.retail),
        image: product.image_url,
        bundle: product.bundle_offer !== false,
      },
      1,
    );
    rememberSize(size);
    setAdded(true);
    setOpen(true);
    ecommerce.addToCart(itemFromProduct({ ...product, name: product.name!, retail: product.retail! }, { item_variant: size }));
    ecommerce.cta("finder_add", product.fit ?? "");
  };
  return (
    <li className="exit-finder-card" onClickCapture={() => rememberSize(size)}>
      <ProductCard product={product} />
      <Button
        type="button"
        variant={added ? "outline" : "default"}
        className="mt-2 w-full"
        onClick={buy}
      >
        {added ? (
          <>
            <Check /> U korpi · broj {size}
          </>
        ) : (
          `Dodaj · broj ${size}`
        )}
      </Button>
    </li>
  );
}

function Measure({
  label,
  unit,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-[12px] text-muted-foreground">
        {label}
      </label>
      <div className="exit-finder-number">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={draft}
          onChange={(event) => {
            const text = event.target.value.replace(/\D/g, "").slice(0, 3);
            setDraft(text);
            const n = Number(text);
            if (n >= min && n <= max) onChange(n);
          }}
          onBlur={() => setDraft(String(value))}
          onFocus={(event) => event.target.select()}
        />
        <span>{unit}</span>
      </div>
      <input
        type="range"
        className="exit-fit-range"
        min={min}
        max={max}
        value={value}
        style={fill(value, min, max)}
        aria-label={label}
        aria-valuetext={`${value} ${unit}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

/** Izbor kao u savetniku na strani modela: oznaka levo, dugmad desno. */
function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="exit-finder-choice" role="group" aria-label={label}>
      <span className="text-[12px] text-muted-foreground">{label}</span>
      <div>
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="outline"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className="px-2 py-1.5 text-[13px]"
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
