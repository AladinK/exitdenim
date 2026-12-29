import { fitName } from "@/lib/fit-names";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { BodyForm, Measure, OtherSize, SizeWhy } from "@/components/finder/measures";
import { Button } from "@/components/ui/button";
import { FitFigure } from "@/components/FitFigure";
import { useSettled } from "@/hooks/useFitSizes";
import { SmartImg } from "@/components/SmartImg";
import { productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";
import { fitPath } from "@/lib/seo-labels";
import { formatCm, inseamFor } from "@/lib/inseam";
import { adviseFit, type AdviseFitInput } from "@/lib/fit.functions";
import {
  FIT_ADVISOR,
  FIT_STORAGE_KEY,
  adviseFits,
  adviseSize,
  storeBody,
  hemOffsetForDrawing,
  parseStoredBody,
  verdictFor,
  type Body,
} from "@/lib/fit-advisor";

const START: Body = {
  height: FIT_ADVISOR.height.start,
  weight: FIT_ADVISOR.weight.start,
  tummy: "prosecan",
  thighs: "prosecne",
  pref: "komotno",
  waistCm: null,
};

const inStock = (p: ProductWithStock, size?: string | null) =>
  size ? (p.stock?.[size] ?? 0) > 0 : Object.values(p.stock ?? {}).some((n) => n > 0);

/** Za crtež: koliko je nogavica duža (+) ili kraća (−), po opisu dužine iz saveta po merama. */
const HEM_BY_LENGTH: Record<string, number> = {
  kratko: -3,
  taman: 0,
  "malo-duze": 2.5,
  duze: 6,
  "cropped-kratko": -14,
  "cropped-taman": -9,
  "cropped-duze": -4,
};

/**
 * Savetnik za broj i kroj (vlasnik, 4. 12. 2026): otvara se u prvom koraku kupovine
 * („Ne znam svoj broj“, 23. 12. 2026). Kupac
 * metrom podesi visinu i težinu (po želji i obim struka) i izabere građu, pa vidi broj, drugi broj
 * ako voli uže, i figuru u farmerkama ovog modela pored modela od 195 cm.
 * Preporučuje broj (dugme ga bira) i kroj; ispod 185 cm prvo Cropped. Unos se pamti na uređaju.
 */
export function FitAdvisor({
  product,
  picked,
  onPick,
  onAdvice,
}: {
  product: ProductWithStock;
  picked: string | null;
  onPick: (size: string) => void;
  /**
   * Broj koji savetnik preporučuje za ovaj model (na stanju), čim je preporuka gotova; samo kad
   * je kupac savetnik već popunio. Stranica ga tada sama bira, da kupac ne klikće.
   */
  onAdvice?: (size: string | null) => void;
}) {
  const [body, setBody] = useState<Body>(START);
  const [touched, setTouched] = useState(false);
  const [useWaist, setUseWaist] = useState(false);
  /** Kroj koji kupac gleda na figuri (dodir na kroj u listi); null = kroj ovog modela. */
  const [previewFit, setPreviewFit] = useState<string | null>(null);
  const { data: all = [] } = useQuery(productsQuery());

  useEffect(() => {
    try {
      const saved = parseStoredBody(localStorage.getItem(FIT_STORAGE_KEY));
      if (saved) {
        setBody(saved);
        setTouched(true);
        setUseWaist(saved.waistCm != null);
      }
    } catch {
      /* bez pamćenja (privatni režim) */
    }
  }, []);

  useEffect(() => {
    if (!touched) return;
    try {
      localStorage.setItem(FIT_STORAGE_KEY, storeBody(body));
    } catch {
      /* bez pamćenja */
    }
  }, [body, touched]);

  // Nova strana modela: figura opet nosi kroj tog modela.
  useEffect(() => setPreviewFit(null), [product.id]);

  const update = (patch: Partial<Body>) => {
    setBody((b) => ({ ...b, ...patch }));
    setTouched(true);
  };

  const isJeans = product.category === "jeans";
  const available = product.sizes.filter((s) => (product.stock?.[s] ?? 0) > 0);

  const jeansInStock = useMemo(
    () => all.filter((p) => p.category === "jeans" && p.active !== false && inStock(p)),
    [all],
  );
  const fitsInStock = useMemo(
    () => [...new Set(jeansInStock.map((p) => p.fit).filter(Boolean) as string[])],
    [jeansInStock],
  );
  // Dok se katalog ne učita, računamo sa krojem ovog modela i Cropped-om ako je ovo Cropped.
  const fitsKnown = fitsInStock.length ? fitsInStock : [product.fit].filter(Boolean);

  // Savet po merama našeg kroja (računa server; mere su poslovna tajna i nikad ne stižu
  // ovde). Dok ne stigne, ili kad kroj nema šablon, važi javno pravilo vlasnika.
  const request: AdviseFitInput | null =
    isJeans && product.fit
      ? {
          height: body.height,
          weight: body.weight,
          waistCm: useWaist ? (body.waistCm ?? null) : null,
          tummy: body.tummy,
          thighs: body.thighs,
          pref: body.pref,
          fit: product.fit,
          sizes: available,
          fits: fitsKnown,
          inseam: Object.fromEntries(
            product.sizes.flatMap((s) => {
              const cm = inseamFor(product.inseam_cm, s);
              return cm == null ? [] : [[s, cm]];
            }),
          ),
        }
      : null;
  const requestKey = request ? JSON.stringify(request) : "";
  const settledKey = useSettled(requestKey, 220);
  const exactQuery = useQuery({
    queryKey: ["savetnik", product.id, settledKey],
    queryFn: () => adviseFit({ data: JSON.parse(settledKey) as AdviseFitInput }),
    enabled: touched && settledKey !== "",
    staleTime: Infinity,
    gcTime: 10 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === product.id ? prev : undefined,
  });
  const exact = touched && exactQuery.data?.ok ? exactQuery.data : null;
  const pending =
    touched && request != null && (settledKey !== requestKey || exactQuery.isFetching);

  const local = adviseSize(
    useWaist ? body : { ...body, waistCm: null },
    available,
    isJeans ? (product.fit ?? undefined) : undefined,
  );
  const own = isJeans ? (product.fit ?? undefined) : undefined;
  const guess = (pref: Body["pref"]) =>
    adviseSize({ ...body, pref, waistCm: useWaist ? body.waistCm : null }, undefined, own).ideal;
  const pair = exact && !pending ? exact.size : { komotno: guess("komotno"), usko: guess("usko") };
  const size = exact && !pending ? { ideal: exact.size.ideal, size: exact.size.pick } : local;
  const fits: { fit: string; why: string; length?: string }[] = exact
    ? exact.fits
    : isJeans
      ? adviseFits(body, fitsKnown)
      : [];
  const verdict = exact ? exact.verdict : verdictFor(body, product, fitsKnown.includes("Cropped"));

  // Preporuka je gotova kad je odgovor po merama kroja stigao (ili ga za ovaj model nema).
  const settled =
    !request ||
    (settledKey === requestKey &&
      exactQuery.fetchStatus === "idle" &&
      exactQuery.status !== "pending");
  const advised = touched && settled ? (size.size ?? null) : undefined;
  const adviceRef = useRef(onAdvice);
  adviceRef.current = onAdvice;
  useEffect(() => {
    if (advised !== undefined) adviceRef.current?.(advised);
  }, [advised]);

  // Drugi modeli samo kad savetnik predlaže drugi kroj umesto ovog, u preporučenom broju.
  const suggestFit = verdict?.suggest ?? null;
  const suggestions = useMemo(() => {
    if (!suggestFit || !isJeans) return [];
    return jeansInStock
      .filter((p) => p.fit === suggestFit && p.id !== product.id && inStock(p, size.ideal))
      .slice(0, 2);
  }, [jeansInStock, suggestFit, isJeans, product.id, size.ideal]);

  const inseam = size.size ? inseamFor(product.inseam_cm, size.size) : null;
  const shownFit = previewFit ?? product.fit ?? "Regular Slim";
  const shownLength = exact
    ? shownFit === product.fit
      ? exact.lengthClass
      : exact.fits.find((f) => f.fit === shownFit)?.length
    : undefined;
  const hemOffset = !isJeans
    ? 0
    : shownLength
      ? (HEM_BY_LENGTH[shownLength] ?? 0)
      : hemOffsetForDrawing(body.height, shownFit);
  // Model sa fotografija (visina iz baze; 195 za farmerke). Bez visine nema ni poređenja.
  const modelHeight = product.model_height_cm ?? null;
  const figureLabel = `Ilustracija: figura visine ${body.height} cm u ovom modelu${modelHeight ? `, pored modela sa fotografija visokog ${modelHeight} cm` : ""}.`;

  return (
    <section className="exit-fit mt-4 border-t border-border pt-4" aria-labelledby="exit-fit-title">
      <h3 id="exit-fit-title" className="text-[15px] font-semibold">
        Podesite visinu i težinu
      </h3>

      <div className="mt-3">
        <BodyForm body={body} update={update} thighs={isJeans} tummy={!useWaist} />
        {useWaist && (
          <div className="mt-4">
            <Measure
              label="Obim struka"
              unit="cm"
              value={body.waistCm ?? FIT_ADVISOR.waist.start}
              min={FIT_ADVISOR.waist.min}
              max={FIT_ADVISOR.waist.max}
              onChange={(waistCm) => update({ waistCm })}
            />
            <p className="mt-1 text-[13px] text-muted-foreground">
              Izmerite tamo gde nosite farmerke.
            </p>
          </div>
        )}
        <button
          type="button"
          className="exit-fit-waist"
          onClick={() => {
            const next = !useWaist;
            setUseWaist(next);
            update({ waistCm: next ? (body.waistCm ?? FIT_ADVISOR.waist.start) : null });
          }}
          aria-expanded={useWaist}
        >
          {useWaist ? "Ne znam obim struka" : "Znam obim struka (tačniji broj)"}
        </button>
      </div>

      <div className="mt-4 border-t border-border pt-4" aria-live="polite" aria-busy={pending}>
        {!touched ? (
          <p className="text-[13px] text-muted-foreground">
            Prevucite metar na svoju visinu i težinu, pa ćete ovde videti broj i kako vam stoji.
          </p>
        ) : (
          <>
            <div className="exit-fit-answer">
              <div>
                <FitFigure
                  user={{ ...body, fit: shownFit, hemOffset }}
                  ghostHeight={modelHeight}
                  fit={shownFit}
                  color={product.color}
                  active={touched}
                  label={figureLabel}
                />
                <div className="mt-1.5 space-y-0.5 text-[11px] leading-tight text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <span aria-hidden className="inline-block h-px w-3 bg-foreground" /> Vi ·{" "}
                    {body.height} cm
                  </div>
                  {previewFit && (
                    <button
                      type="button"
                      onClick={() => setPreviewFit(null)}
                      className="text-left text-foreground underline underline-offset-2"
                    >
                      Na figuri: {fitName(previewFit)}. Vrati ovaj model
                    </button>
                  )}
                  {modelHeight && (
                    <div className="flex items-center gap-1.5">
                      <span
                        aria-hidden
                        className="inline-block w-3 border-t border-dashed border-muted-foreground"
                      />{" "}
                      Model · {modelHeight} cm
                    </div>
                  )}
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-[15px] text-muted-foreground">Vaš broj</p>
                <p
                  key={size.ideal}
                  className="exit-finder-size animate-in fade-in duration-300"
                  data-known="true"
                  data-pending={pending || undefined}
                >
                  {size.ideal}
                </p>
                <OtherSize
                  komotno={pair.komotno}
                  usko={pair.usko}
                  pref={body.pref}
                  onPref={(pref) => update({ pref })}
                />
                <SizeWhy
                  body={useWaist ? body : { ...body, waistCm: null }}
                  by={exact?.size.by ?? "struk"}
                />
              </div>
            </div>
            {size.size ? (
              <Button type="button" onClick={() => onPick(size.size!)} className="exit-buy-main">
                Uzmi broj {size.size}
              </Button>
            ) : (
              <p className="mt-2 text-[14px]">Ovaj model u tom broju trenutno nemamo.</p>
            )}
            {exact && exact.size.by === "struk" && exact.size.usual !== exact.size.ideal && (
              <p className="mt-2 text-[13px] text-muted-foreground">
                U drugim krojevima ste {exact.size.usual}. Ovaj je uži u struku, pa vam treba{" "}
                {exact.size.ideal}.
              </p>
            )}
            {size.size && size.size !== size.ideal && (
              <p className="mt-1 text-[12px] text-muted-foreground">
                Broj {size.ideal} ovde nemamo na stanju; najbliži veći je {size.size}.
              </p>
            )}
            {inseam != null && (
              <p className="mt-1 text-[12px] text-muted-foreground">
                Dužina nogavice u broju {size.size}: {formatCm(inseam)}.
              </p>
            )}

            {verdict && (
              <p
                className={`mt-3 border-l-2 pl-3 text-[13px] leading-relaxed ${verdict.tone === "ok" ? "border-[var(--action)]" : "border-foreground"}`}
              >
                {verdict.text}
                {verdict.suggest && fitPath(verdict.suggest) && (
                  <>
                    {" "}
                    <Link
                      to={fitPath(verdict.suggest)!}
                      className="font-semibold underline underline-offset-4"
                    >
                      {fitName(verdict.suggest)} modeli
                    </Link>
                  </>
                )}
              </p>
            )}

            <details className="exit-fit-more">
              <summary>Kako će vam stajati ovaj kroj</summary>
              {exact && (
                <div className="mt-1">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    Po merama našeg kroja
                  </div>
                  <dl className="mt-1.5 space-y-1 text-[13px]">
                    {(
                      [
                        ["Struk", exact.zones.struk],
                        ["Sedište", exact.zones.sediste],
                        ["Butina", exact.zones.butina],
                        ["Dužina", exact.zones.duzina],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label} className="grid grid-cols-[56px_1fr] gap-2">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="font-semibold">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}

              {fits.length > 0 && (
                <div className="mt-3">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    Krojevi za vas
                  </div>
                  <ol className="mt-1.5 space-y-1">
                    {fits.map((f, i) => {
                      const own = f.fit === product.fit;
                      const shown = shownFit === f.fit;
                      return (
                        <li key={f.fit} className="flex items-stretch gap-1.5">
                          <button
                            type="button"
                            aria-pressed={shown}
                            onClick={() => setPreviewFit(own ? null : f.fit)}
                            className={`flex min-w-0 flex-1 items-baseline gap-2 border px-2 py-1.5 text-left text-[13px] transition-colors ${shown ? "border-[var(--action)] bg-[var(--action-soft)]" : "border-transparent hover:border-border"}`}
                          >
                            <span className="w-4 shrink-0 tabular-nums text-muted-foreground">
                              {i + 1}.
                            </span>
                            <span className="min-w-0">
                              <span className="font-semibold">{fitName(f.fit)}</span>
                              {own && <span className="text-muted-foreground"> (ovaj model)</span>}
                              <span className="text-muted-foreground"> · {f.why}</span>
                            </span>
                          </button>
                          {!own && fitPath(f.fit) && (
                            <Link
                              to={fitPath(f.fit)!}
                              className="flex shrink-0 items-center gap-1 px-1.5 text-[12px] font-semibold underline underline-offset-4"
                              aria-label={`${fitName(f.fit)} modeli`}
                            >
                              Modeli <ArrowRight className="h-3 w-3" aria-hidden />
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Dodirnite kroj da ga vidite na figuri.
                  </p>
                </div>
              )}

              {suggestions.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {suggestions.map((p) => (
                    <Link
                      key={p.id}
                      to="/proizvod/$slug"
                      params={{ slug: p.slug }}
                      className="group flex items-center gap-2 border border-border p-2 hover:border-foreground"
                    >
                      {p.image_url && (
                        <SmartImg
                          src={p.image_url}
                          widths={[96, 192]}
                          sizes="44px"
                          alt=""
                          className="h-14 w-11 shrink-0 bg-secondary object-cover"
                        />
                      )}
                      <span className="min-w-0 text-[12px] leading-tight">
                        <span className="line-clamp-2">{p.name}</span>
                        <span className="mt-0.5 flex items-center gap-1 font-semibold tabular-nums">
                          {Number(p.retail).toLocaleString("sr-RS")} din
                          <ArrowRight
                            className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
                            aria-hidden
                          />
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </details>
          </>
        )}
      </div>

      <p className="mt-4 text-[12px] text-muted-foreground">
        {isJeans && "Nosite Levi's? Uzmite isti broj. "}Niste sigurni? Pišite na Viber/WhatsApp{" "}
        <a href="tel:+381653716716" className="text-foreground underline underline-offset-4">
          065 371 6716
        </a>
        .
      </p>
    </section>
  );
}
