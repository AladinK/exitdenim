import { Link } from "@tanstack/react-router";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, Camera, Check } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { ProductCard } from "@/components/ProductCard";
import { Button } from "@/components/ui/button";
import { useCart } from "@/hooks/useCart";
import { ecommerce } from "@/lib/analytics";
import { BRAND, SIZE_EXCHANGE } from "@/lib/brand";
import { bundleShort } from "@/lib/bundle-pricing";
import { adviseFit } from "@/lib/fit.functions";
import { FIT_ADVISOR, PREFS, THIGHS, TUMMY, adviseSize, type Body } from "@/lib/fit-advisor";
import {
  LABEL_FIT_CHOICES,
  START_BODY,
  finderFits,
  fitWhy,
  fitsFromLabel,
  readBody,
  saveBody,
  sizeFromWaist,
  waistFromEu,
} from "@/lib/kroj-finder";
import { productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";
import { rememberSize } from "@/lib/shopper-context";
import { SIZE_STEPS } from "@/lib/size-calc";

// Birač „Pronađite svoj broj“ (/moj-kroj; vlasnik, 15. 12. 2026): kupac upiše visinu i težinu,
// ili broj sa etikete farmerki koje mu već stoje, i dobije broj, krojeve i modele u tom broju,
// spremne za korpu jednim dodirom. Izgled i glas prate ostatak prodavnice (vlasnik, 16. 12.:
// „da se sve globalizuje“): ista slova, dugmad, klizači i kartice modela kao na strani modela.
// Sve što kupac unese ostaje na njegovom uređaju (exit_fit_v1, exit_label_v1, exit_size_v1), pa
// strane modela same biraju njegov broj. Broj po krojevima računa server po našim šablonima kad
// su dostupni (mere se nikad ne šalju kupcu), inače važi javno pravilo vlasnika.

type Mode = "telo" | "etiketa";
/** Broj struka (W), izbor kroja sa etikete i odgovor na test čučnja. */
type Label = { waist: number | null; choice: string | null; tight: boolean | null };

const fitOfChoice = (choice: string | null) =>
  LABEL_FIT_CHOICES.find((c) => c.value === choice)?.fit ?? null;

const LABEL_KEY = "exit_label_v1";
const W_GRID = [28, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 42];
const EU_GRID = [44, 46, 48, 50, 52, 54, 56, 58];
const { height: H, weight: W } = FIT_ADVISOR;

function readLabel(): Label | null {
  try {
    const v = JSON.parse(localStorage.getItem(LABEL_KEY) ?? "null") as Partial<Label> | null;
    if (!v) return null;
    const waist = Number(v.waist);
    return {
      waist: waist >= 26 && waist <= 46 ? Math.round(waist) : null,
      choice: LABEL_FIT_CHOICES.some((c) => c.value === v.choice) ? (v.choice as string) : null,
      tight: typeof v.tight === "boolean" ? v.tight : null,
    };
  } catch {
    return null;
  }
}

function saveLabel(label: Label) {
  try {
    localStorage.setItem(LABEL_KEY, JSON.stringify(label));
  } catch {
    /* bez pamćenja */
  }
}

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
  const [mode, setMode] = useState<Mode>("telo");
  const [body, setBody] = useState<Body>(START_BODY);
  const [bodyKnown, setBodyKnown] = useState(false);
  const [label, setLabel] = useState<Label>({ waist: null, choice: null, tight: null });
  const [chosenFit, setChosenFit] = useState<string | null>(null);
  const resultsRef = useRef<HTMLElement>(null);

  // Ono što je kupac već uneo (naslovna, savetnik na strani modela ili ranije ovde).
  useEffect(() => {
    const savedBody = readBody();
    const savedLabel = readLabel();
    if (savedBody) {
      setBody(savedBody);
      setBodyKnown(true);
    }
    if (savedLabel) setLabel(savedLabel);
    if (!savedBody && savedLabel?.waist) setMode("etiketa");
    if (savedBody && window.location.hash === "#modeli") {
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ block: "start" }));
    }
  }, []);

  const updateBody = (patch: Partial<Body>) => {
    const next = { ...body, ...patch, waistCm: null };
    setBody(next);
    setBodyKnown(true);
    setChosenFit(null);
    saveBody(next);
  };
  const updateLabel = (patch: Partial<Label>) => {
    const next = { ...label, ...patch };
    setLabel(next);
    setChosenFit(null);
    saveLabel(next);
  };

  const jeans = useMemo(() => products.filter((p) => isJeans(p) && inStockAny(p)), [products]);
  const fitsInStock = useMemo(
    () => [...new Set(jeans.map((p) => p.fit).filter(Boolean) as string[])],
    [jeans],
  );

  // Rezultat po putu koji je kupac izabrao.
  const labelSize = label.waist != null ? sizeFromWaist(label.waist) : null;
  const known = mode === "telo" ? bodyKnown : labelSize != null;
  const fits =
    mode === "telo"
      ? finderFits(body, fitsInStock)
      : fitsFromLabel(fitOfChoice(label.choice), label.tight === true, fitsInStock);
  const publicSize =
    mode === "telo" ? adviseSize({ ...body, waistCm: null }).ideal : (labelSize?.size ?? null);

  // Broj po krojevima iz naših šablona (server); dok ne stigne, ili kad kroj nema šablon, važi
  // javno pravilo. Jedan zahtev po kroju, tek kad kupac stane.
  const settledBody = useSettled(JSON.stringify(body), 600);
  const exact = useQueries({
    queries: (mode === "telo" && bodyKnown ? fits : []).map(({ fit }) => ({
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
    const size = data && data.ok ? data.size.ideal : publicSize;
    if (size) sizeByFit[fit] = size;
  });

  const activeFit =
    chosenFit && fits.some((f) => f.fit === chosenFit) ? chosenFit : (fits[0]?.fit ?? null);
  const size = (activeFit && sizeByFit[activeFit]) || publicSize;

  const shown = useMemo(() => {
    if (!known || !activeFit || !size) return [];
    return jeans
      .filter((p) => p.fit === activeFit && (p.stock?.[size] ?? 0) > 0)
      .sort((a, b) => (a.bestseller ?? 9) - (b.bestseller ?? 9))
      .slice(0, 8);
  }, [known, activeFit, size, jeans]);

  const showModels = () => {
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    ecommerce.cta("finder_models", mode);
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
          Upišite visinu i težinu, ili broj sa etikete farmerki koje vam već stoje. Za deset sekundi
          znate koji broj i kroj da naručite.
        </p>
      </section>

      <section className="container-x pb-10 md:pb-16" aria-label="Unos mera">
        <div className="exit-finder-layout">
          <div className="exit-finder-panel">
            <div className="exit-finder-tabs" role="group" aria-label="Kako da nađemo vaš broj">
              {(
                [
                  ["telo", "Visina i težina"],
                  ["etiketa", "Etiketa farmerki"],
                ] as const
              ).map(([value, text]) => (
                <Button
                  key={value}
                  type="button"
                  variant="fashion"
                  aria-pressed={mode === value}
                  onClick={() => setMode(value)}
                  className={`h-10 px-4 text-sm ${mode === value ? "bg-primary text-primary-foreground hover:bg-primary/90" : ""}`}
                >
                  {text}
                </Button>
              ))}
            </div>
            {mode === "telo" ? (
              <BodyForm body={body} onChange={updateBody} />
            ) : (
              <LabelForm label={label} onChange={updateLabel} />
            )}
          </div>

          <aside className="exit-finder-result" aria-live="polite">
            <p className="text-[12px] text-muted-foreground">Vaš broj</p>
            <p className="exit-finder-size" data-known={known}>
              <span key={known ? (size ?? "") : "-"}>{known && size ? size : "?"}</span>
            </p>
            {known ? (
              <>
                {mode === "etiketa" && labelSize?.note ? (
                  <p className="text-[13px] text-muted-foreground">{labelSize.note}</p>
                ) : null}
                <p className="mt-4 text-[12px] text-muted-foreground">Krojevi za vas</p>
                <ul className="exit-finder-fits">
                  {fits.map(({ fit, why }) => (
                    <li key={fit}>
                      <button
                        type="button"
                        aria-pressed={fit === activeFit}
                        onClick={() => setChosenFit(fit)}
                      >
                        <span className="font-semibold">{fit}</span>
                        <span className="text-[12px] text-muted-foreground">
                          {why || fitWhy(fit)}
                          {sizeByFit[fit] && sizeByFit[fit] !== size
                            ? ` · u ovom kroju broj ${sizeByFit[fit]}`
                            : ""}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {size ? (
                  <Button type="button" size="lg" className="mt-4 w-full" onClick={showModels}>
                    Pogledajte modele u broju {size} <ArrowDown />
                  </Button>
                ) : null}
              </>
            ) : (
              <p className="mt-2 text-[13px] text-muted-foreground">
                {mode === "telo"
                  ? "Pomerite klizače ili upišite svoje mere."
                  : "Izaberite broj sa etikete."}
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
        {known && size && activeFit ? (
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
  wide,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  wide?: boolean;
}) {
  return (
    <div
      className="exit-finder-choice"
      data-wide={wide || undefined}
      role="group"
      aria-label={label}
    >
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

function BodyForm({ body, onChange }: { body: Body; onChange: (patch: Partial<Body>) => void }) {
  return (
    <div className="exit-finder-form">
      <div className="grid grid-cols-2 gap-3">
        <Measure
          label="Visina"
          unit="cm"
          value={body.height}
          min={H.min}
          max={H.max}
          onChange={(height) => onChange({ height })}
        />
        <Measure
          label="Težina"
          unit="kg"
          value={body.weight}
          min={W.min}
          max={W.max}
          onChange={(weight) => onChange({ weight })}
        />
      </div>
      <Choice
        label="Butine"
        options={THIGHS}
        value={body.thighs}
        onChange={(thighs) => onChange({ thighs })}
      />
      <details className="exit-finder-more">
        <summary>Još preciznije: stomak i kako volite da sede</summary>
        <div className="mt-3 space-y-2">
          <Choice
            label="Stomak"
            options={TUMMY}
            value={body.tummy}
            onChange={(tummy) => onChange({ tummy })}
          />
          <Choice
            label="Da sede"
            options={PREFS}
            value={body.pref}
            onChange={(pref) => onChange({ pref })}
          />
        </div>
      </details>
    </div>
  );
}

function LabelForm({
  label,
  onChange,
}: {
  label: Label;
  onChange: (patch: Partial<Label>) => void;
}) {
  const [eu, setEu] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [pants, setPants] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (photo) URL.revokeObjectURL(photo);
    },
    [photo],
  );
  useEffect(
    () => () => {
      if (pants) URL.revokeObjectURL(pants);
    },
    [pants],
  );

  const pick = (set: (url: string) => void) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) set(URL.createObjectURL(file));
  };
  const ask =
    "Pozdrav! Šaljem slike etikete i farmerki koje mi stoje. Koji EXIT broj i kroj da uzmem?";

  return (
    <div className="exit-finder-form">
      <div className="exit-finder-label-how">
        <img
          src="/media/exit-etiketa-pojas.webp"
          width={960}
          height={408}
          alt="Unutrašnje etikete na pojasu EXIT farmerki"
          loading="lazy"
        />
        <p className="text-[13px] text-muted-foreground">
          Etiketa je unutra, na pojasu ili uz bočni šav. Na njoj je broj struka (W, npr. W33), a
          često i kroj.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="exit-finder-shot">
          <input type="file" accept="image/*" onChange={pick(setPhoto)} />
          <Camera className="h-4 w-4" /> {photo ? "Nova slika etikete" : "Slikajte etiketu"}
        </label>
        <label className="exit-finder-shot">
          <input type="file" accept="image/*" onChange={pick(setPants)} />
          <Camera className="h-4 w-4" /> {pants ? "Nova slika farmerki" : "Slikajte farmerke"}
        </label>
      </div>
      {photo || pants ? (
        <div className="exit-finder-previews">
          {photo ? (
            <figure>
              <img src={photo} alt="Vaša etiketa" />
              <figcaption>Pročitajte broj sa etikete i izaberite ga ispod.</figcaption>
            </figure>
          ) : null}
          {pants ? (
            <figure>
              <img src={pants} alt="Vaše farmerke" />
            </figure>
          ) : null}
        </div>
      ) : (
        <p className="text-[12px] text-muted-foreground">
          Slike ostaju na vašem telefonu. Ne šaljemo ih nikome dok nam ih sami ne pošaljete.
        </p>
      )}

      <div className="space-y-2">
        <span className="text-[12px] text-muted-foreground">
          {eu ? "Evropski broj sa etikete" : "Broj struka sa etikete (W)"}
        </span>
        <div className="exit-finder-w" role="group" aria-label="Broj sa etikete">
          {(eu ? EU_GRID : W_GRID).map((n) => {
            const waist = eu ? waistFromEu(n) : n;
            return (
              <Button
                key={n}
                type="button"
                variant="outline"
                aria-pressed={label.waist === waist}
                onClick={() => onChange({ waist })}
                className="px-0 text-[13px] tabular-nums"
              >
                {eu ? n : `W${n}`}
              </Button>
            );
          })}
        </div>
        <button
          type="button"
          className="text-[12px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
          onClick={() => setEu(!eu)}
        >
          {eu
            ? "Na etiketi piše W (npr. W33)"
            : "Na etiketi piše 46, 48, 50…? To je evropski broj."}
        </button>
      </div>

      <Choice
        wide
        label="Kroj sa etikete"
        options={[...LABEL_FIT_CHOICES, { value: "nema", label: "Ne piše" }]}
        value={label.choice ?? null}
        onChange={(choice) => onChange({ choice })}
      />
      <Choice
        wide
        label="Kad čučnete ili sednete u kola, stežu li u butini?"
        options={[
          { value: "da", label: "Da, stežu" },
          { value: "ne", label: "Ne" },
        ]}
        value={label.tight == null ? null : label.tight ? "da" : "ne"}
        onChange={(value) => onChange({ tight: value === "da" })}
      />

      <div className="border-t border-border pt-4">
        <p className="text-[13px] text-muted-foreground">
          Niste sigurni? Pošaljite nam slike etikete i farmerki, pa vam kažemo broj i kroj.
        </p>
        <div className="mt-2 flex gap-2">
          <Button asChild variant="outline" size="sm">
            <a
              href={`${BRAND.whatsapp}?text=${encodeURIComponent(ask)}`}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={`viber://chat?number=${encodeURIComponent(BRAND.phone)}`}>Viber</a>
          </Button>
        </div>
      </div>
    </div>
  );
}
