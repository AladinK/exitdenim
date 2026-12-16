import { Link } from "@tanstack/react-router";
import { useQueries, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { PriceTag } from "@/components/PriceTag";
import { SmartImg } from "@/components/SmartImg";
import { useCart } from "@/hooks/useCart";
import { ecommerce } from "@/lib/analytics";
import { BRAND, SIZE_EXCHANGE } from "@/lib/brand";
import { bundleShort } from "@/lib/bundle-pricing";
import { adviseFit } from "@/lib/fit.functions";
import { FIT_ADVISOR, PREFS, THIGHS, TUMMY, adviseSize, type Body } from "@/lib/fit-advisor";
import { CARD_SIZES, CARD_WIDTHS } from "@/lib/image-urls";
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
import { productAlt } from "@/lib/seo-labels";
import { rememberSize } from "@/lib/shopper-context";
import { SIZE_STEPS } from "@/lib/size-calc";

// Birač „Pronađi svoj kroj“ (vlasnik, 15. 12. 2026): kupac upiše visinu i kilažu, ili broj sa
// etikete farmerki koje mu već stoje, i dobije broj, krojeve i modele u tom broju, spremne za
// korpu jednim dodirom. Sve što unese ostaje na njegovom uređaju (exit_fit_v1, exit_label_v1,
// exit_size_v1), pa strane modela same biraju njegov broj. Broj po krojevima računa server po
// našim šablonima kad su dostupni (mere se nikad ne šalju kupcu), inače javno pravilo vlasnika.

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
    if (!known || !activeFit) return [];
    const want = sizeByFit[activeFit] ?? size;
    if (!want) return [];
    return jeans
      .filter((p) => p.fit === activeFit && (p.stock?.[want] ?? 0) > 0)
      .sort((a, b) => (a.bestseller ?? 9) - (b.bestseller ?? 9))
      .slice(0, 8)
      .map((product) => ({ product, size: want }));
    // sizeByFit se računa iz fits i exact pri svakom renderu; ključ je broj.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [known, activeFit, size, jeans, JSON.stringify(sizeByFit)]);

  const showModels = () => {
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    ecommerce.cta("finder_models", mode);
  };

  return (
    <div className="exit-finder">
      <section className="exit-finder-top" aria-labelledby="finder-title">
        <div className="exit-finder-photo" aria-hidden="true" />
        <div className="exit-finder-inner">
          <h1 id="finder-title" className="exit-strips">
            <span className="exit-strip">Tvoj broj.</span>
            <span className="exit-strip">Tvoj kroj.</span>
          </h1>
          <p className="exit-finder-lead">
            Upiši visinu i kilažu, ili broj sa etikete farmerki koje ti već stoje. Za deset sekundi
            znaš šta da naručiš.
          </p>

          <div className="exit-finder-tabs" role="tablist" aria-label="Kako da nađemo tvoj broj">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "telo"}
              onClick={() => setMode("telo")}
            >
              Visina i kilaža
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "etiketa"}
              onClick={() => setMode("etiketa")}
            >
              Etiketa farmerki
            </button>
          </div>

          {mode === "telo" ? (
            <BodyForm body={body} onChange={updateBody} />
          ) : (
            <LabelForm label={label} onChange={updateLabel} />
          )}

          <div className="exit-finder-answer" data-known={known} aria-live="polite">
            <p className="exit-finder-tag">
              <span>Tvoj broj</span>
              <strong key={known ? (size ?? "?") : "?"}>{known && size ? size : "?"}</strong>
            </p>
            <div className="exit-finder-fits">
              {known ? (
                <>
                  <p className="exit-finder-small">
                    {mode === "etiketa" && labelSize?.note
                      ? labelSize.note
                      : "Krojevi za tebe. Dodirni kroj da vidiš modele."}
                  </p>
                  <ul>
                    {fits.map(({ fit, why }) => (
                      <li key={fit}>
                        <button
                          type="button"
                          aria-pressed={fit === activeFit}
                          onClick={() => setChosenFit(fit)}
                        >
                          <b>{fit}</b>
                          <span>{why || fitWhy(fit)}</span>
                          {sizeByFit[fit] && sizeByFit[fit] !== size ? (
                            <em>u ovom kroju broj {sizeByFit[fit]}</em>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="exit-finder-small">
                  {mode === "telo"
                    ? "Pomeri klizače ili upiši svoje mere."
                    : "Izaberi broj sa etikete."}
                </p>
              )}
            </div>
          </div>

          {known && size ? (
            <button type="button" className="exit-film-cta exit-finder-go" onClick={showModels}>
              Modeli u broju {size} <span aria-hidden="true">↓</span>
            </button>
          ) : null}
        </div>
      </section>

      <section
        ref={resultsRef}
        id="modeli"
        className="exit-finder-results"
        aria-label="Modeli u tvom broju"
      >
        {known && size && activeFit ? (
          <>
            <h2>
              {activeFit} u broju {size}
            </h2>
            {shown.length ? (
              <ul className="exit-finder-grid">
                {shown.map(({ product, size: s }) => (
                  <FinderCard key={product.id} product={product} size={s} />
                ))}
              </ul>
            ) : (
              <p className="exit-finder-empty">
                U kroju {activeFit} broj {size} je trenutno rasprodat. Pogledaj drugi kroj iznad ili{" "}
                <Link to="/katalog" search={{ q: size }}>
                  sve modele u broju {size}
                </Link>
                .
              </p>
            )}
            <ul className="exit-finder-perks">
              <li>Ne odgovara broj? Zamena je besplatna u roku od {SIZE_EXCHANGE.days} dana.</li>
              <li>EXIT DUO i TRIO: {bundleShort()}.</li>
              <li>Besplatna dostava u Srbiji · Plaćanje pouzećem</li>
            </ul>
            <p className="exit-finder-more">
              <Link to="/katalog" search={{ q: size }}>
                Svi modeli u broju {size}, i chino i cargo →
              </Link>
            </p>
          </>
        ) : (
          <p className="exit-finder-empty">Tvoji modeli stižu ovde čim upišeš mere.</p>
        )}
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
    <li className="exit-finder-card">
      <Link
        to="/proizvod/$slug"
        params={{ slug: product.slug! }}
        onClick={() => rememberSize(size)}
        className="exit-finder-card-link"
      >
        <span className="exit-finder-card-photo">
          <SmartImg
            src={product.image_url}
            widths={CARD_WIDTHS}
            sizes={CARD_SIZES}
            alt={productAlt(product)}
          />
        </span>
        <span className="exit-finder-card-name">{product.name}</span>
      </Link>
      <PriceTag product={product} size="card" />
      <button type="button" className="exit-finder-add" onClick={buy} data-added={added}>
        {added ? `U korpi · broj ${size}` : `Dodaj u korpu · broj ${size}`}
      </button>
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
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  return (
    <div className="exit-finder-measure">
      <label htmlFor={id}>{label}</label>
      <div className="exit-finder-number">
        <button
          type="button"
          aria-label={`${label}: manje`}
          onClick={() => onChange(clamp(value - 1))}
        >
          −
        </button>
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
        <button
          type="button"
          aria-label={`${label}: više`}
          onClick={() => onChange(clamp(value + 1))}
        >
          +
        </button>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        style={fill(value, min, max)}
        aria-label={`${label} u ${unit === "cm" ? "centimetrima" : "kilogramima"}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="exit-finder-choice">
      <legend>{label}</legend>
      <div>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function BodyForm({ body, onChange }: { body: Body; onChange: (patch: Partial<Body>) => void }) {
  return (
    <div className="exit-finder-form">
      <div className="exit-finder-measures">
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
      <details className="exit-finder-more-body">
        <summary>Još preciznije: stomak i kako voliš da stoje</summary>
        <Choice
          label="Stomak"
          options={TUMMY}
          value={body.tummy}
          onChange={(tummy) => onChange({ tummy })}
        />
        <Choice
          label="Kako voliš da stoje"
          options={PREFS}
          value={body.pref}
          onChange={(pref) => onChange({ pref })}
        />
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

  const ask = `Pozdrav! Šaljem slike etikete i farmerki koje mi stoje. Koji EXIT broj i kroj da uzmem?`;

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
        <p>
          Etiketa je unutra, na pojasu ili uz bočni šav. Na njoj su broj (W, npr. W33) i često kroj
          (Slim, Regular, Relaxed).
        </p>
      </div>

      <div className="exit-finder-shots">
        <label className="exit-finder-shot">
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setPhoto(URL.createObjectURL(file));
            }}
          />
          {photo ? <img src={photo} alt="Tvoja fotografija etikete" /> : null}
          <span>{photo ? "Slikaj ponovo" : "Slikaj etiketu"}</span>
        </label>
        <label className="exit-finder-shot" data-kind="pants">
          <input
            type="file"
            accept="image/*"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) setPants(URL.createObjectURL(file));
            }}
          />
          {pants ? <img src={pants} alt="Tvoja fotografija farmerki" /> : null}
          <span>{pants ? "Slikaj ponovo" : "Slikaj cele farmerke"}</span>
        </label>
      </div>
      {photo ? (
        <figure className="exit-finder-preview">
          <img src={photo} alt="Tvoja etiketa, uvećano" />
          <figcaption>Pročitaj broj sa svoje etikete i dodirni ga ispod.</figcaption>
        </figure>
      ) : (
        <p className="exit-finder-small">
          Slike ostaju na tvom telefonu: ne šaljemo ih nikome dok nam ih sam ne pošalješ.
        </p>
      )}

      <fieldset className="exit-finder-choice exit-finder-w">
        <legend>{eu ? "Evropski broj sa etikete" : "Broj struka sa etikete (W)"}</legend>
        <div>
          {(eu ? EU_GRID : W_GRID).map((n) => {
            const waist = eu ? waistFromEu(n) : n;
            return (
              <button
                key={n}
                type="button"
                aria-pressed={label.waist === waist}
                onClick={() => onChange({ waist })}
              >
                {eu ? n : `W${n}`}
              </button>
            );
          })}
        </div>
        <button type="button" className="exit-finder-link" onClick={() => setEu(!eu)}>
          {eu ? "Na etiketi piše W (npr. W33)" : "Na etiketi piše 46, 48, 50…? To je evropski broj"}
        </button>
      </fieldset>

      <Choice
        label="Kroj sa etikete"
        options={[...LABEL_FIT_CHOICES, { value: "nema", label: "Ne piše" }]}
        value={label.choice ?? null}
        onChange={(choice) => onChange({ choice })}
      />
      <Choice
        label="Test čučnja: kad čučneš ili sedneš u kola, stežu u butini?"
        options={[
          { value: "da", label: "Da, stežu" },
          { value: "ne", label: "Ne, taman su" },
        ]}
        value={label.tight == null ? null : label.tight ? "da" : "ne"}
        onChange={(value) => onChange({ tight: value === "da" })}
      />

      <div className="exit-finder-send">
        <p>Nisi siguran? Pošalji nam slike etikete i farmerki, pa ti kažemo broj i kroj.</p>
        <div>
          <a
            href={`${BRAND.whatsapp}?text=${encodeURIComponent(ask)}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
          <a href={`viber://chat?number=${encodeURIComponent(BRAND.phone)}`}>Viber</a>
        </div>
      </div>
    </div>
  );
}
