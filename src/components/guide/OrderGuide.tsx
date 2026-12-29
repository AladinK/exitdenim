import { useSuspenseQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { CatalogUnavailable } from "@/components/CatalogUnavailable";
import { FIT_NOTE, fitTiles } from "@/components/FitPicker";
import { PriceTag } from "@/components/PriceTag";
import { ProductBadge } from "@/components/ProductBadge";
import { SmartImg } from "@/components/SmartImg";
import { Choice, Measure } from "@/components/finder/measures";
import { useBuy } from "@/hooks/useBuy";
import { useCart } from "@/hooks/useCart";
import { useFitSizes } from "@/hooks/useFitSizes";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { BUNDLE_OFFERS } from "@/lib/bundle-pricing";
import { cardModel, cardName } from "@/lib/card-name";
import { FIT_ADVISOR, THIGHS, type Body } from "@/lib/fit-advisor";
import { fitName } from "@/lib/fit-names";
import { fitPhoto } from "@/lib/fit-photos";
import { fitSlug, guideModels, guideStep, type GuideSearch, type GuideStep } from "@/lib/guide";
import { CARD_SIZES, CARD_WIDTHS, publicImageUrl } from "@/lib/image-urls";
import { START_BODY, finderFits, readBody, saveBody } from "@/lib/kroj-finder";
import { catalogStateQuery, productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";
import { inBundleOffer } from "@/lib/promotion-validator";
import { din, productBadge } from "@/lib/sale";
import { rememberSize } from "@/lib/shopper-context";

const { height: H, weight: W } = FIT_ADVISOR;
const models = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? "model" : "modela"}`;

/**
 * Vođena kupovina (vlasnik, 29. 12. 2026: „prvo bira kroj, pa kad to klikne ide na model, a zatim
 * ostali koraci da naruči“). Na ekranu je uvek jedno pitanje i svaki dodir vodi na sledeće. Ko ne
 * zna kroj ili broj, dobija ga iz visine i težine; mere ostaju na njegovom uređaju.
 */
export function OrderGuide({ search }: { search: GuideSearch }) {
  const { data: products } = useSuspenseQuery(productsQuery());
  const { data: state } = useSuspenseQuery(catalogStateQuery());
  const { step, fit, model, size } = guideStep(search, products);

  // Mere koje je kupac već uneo (naslovna, birač broja ili strana modela).
  const [body, setBody] = useState<Body>(START_BODY);
  const [known, setKnown] = useState(false);
  useEffect(() => {
    const saved = readBody();
    if (!saved) return;
    setBody(saved);
    setKnown(true);
  }, []);
  const update = (part: Partial<Body>) => {
    const next = { ...body, ...part, waistCm: null };
    setBody(next);
    setKnown(true);
    saveBody(next);
  };
  const measures = { body, known, update };

  if (state === "down" && products.length === 0) {
    return (
      <div className="container-x py-10">
        <CatalogUnavailable />
      </div>
    );
  }
  return (
    <>
      <Progress step={step} search={search} fit={fit} model={model} size={size} />
      <div className="exit-guide container-x" key={step}>
        {step === "kroj" && <FitStep products={products} />}
        {step === "mere" && <MeasureStep products={products} {...measures} />}
        {step === "model" && fit && <ModelStep products={products} fit={fit} search={search} />}
        {step === "broj" && model && <SizeStep model={model} search={search} {...measures} />}
        {step === "narudzba" && model && size && (
          <OrderStep model={model} size={size} search={search} />
        )}
      </div>
    </>
  );
}

/** Četiri koraka; završeni pokazuje šta je izabrano i vodi nazad na taj izbor. */
function Progress({
  step,
  search,
  fit,
  model,
  size,
}: {
  step: GuideStep;
  search: GuideSearch;
  fit: string | null;
  model: ProductWithStock | null;
  size: string | null;
}) {
  const at = { kroj: 0, mere: 0, model: 1, broj: 2, narudzba: 3 }[step];
  const { kroj, broj, jos } = search;
  const steps: { label: string; value: string | null; back: GuideSearch }[] = [
    { label: "Kroj", value: fit && fitName(fit), back: { broj, jos } },
    {
      label: "Model",
      value: model && (model.name?.match(/\bE-\d{4}\b/)?.[0] ?? "Izabran"),
      back: { kroj, broj, jos },
    },
    { label: "Broj", value: size, back: { kroj, model: search.model, jos } },
    { label: "Narudžba", value: null, back: {} },
  ];
  return (
    <nav className="exit-guide-steps" aria-label="Koraci do narudžbe">
      <ol className="container-x">
        {steps.map(({ label, value, back }, i) => {
          const text = (
            <>
              <small>{label}</small>
              <b>{i < at ? value : i === at ? "Izaberi" : ""}</b>
            </>
          );
          return (
            <li
              key={label}
              data-state={i < at ? "done" : i === at ? "now" : undefined}
              aria-current={i === at ? "step" : undefined}
            >
              {i < at ? (
                <Link to="/izaberi" search={back} aria-label={`${label}: ${value}. Promeni`}>
                  {text}
                </Link>
              ) : (
                <span>
                  {i === 3 && i === at ? (
                    <>
                      <small>{label}</small>
                      <b>Pregled</b>
                    </>
                  ) : (
                    text
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Head({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="exit-guide-head">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}

function FitStep({ products }: { products: ProductWithStock[] }) {
  return (
    <>
      <Head title="Koji kroj ti se sviđa?">Dodirni sliku. Posle biraš model i broj.</Head>
      <ul className="exit-guide-fits">
        {fitTiles(products).map(({ fit, model, count }, i) => {
          const photo = fitPhoto(fit);
          return (
            <li key={fit}>
              <Link
                to="/izaberi"
                search={{ kroj: fitSlug(fit) }}
                className="exit-fit-tile"
                aria-label={`${fitName(fit)}: ${FIT_NOTE[fit]}. ${models(count)}`}
              >
                <span className="exit-fit-photo">
                  {photo ? (
                    <img
                      {...photo}
                      sizes="(min-width: 1024px) 200px, 50vw"
                      width={800}
                      height={1000}
                      alt=""
                      decoding="async"
                      loading={i < 4 ? "eager" : "lazy"}
                    />
                  ) : (
                    <SmartImg
                      src={model.image_url}
                      widths={CARD_WIDTHS}
                      sizes={CARD_SIZES}
                      alt=""
                    />
                  )}
                </span>
                <span className="exit-fit-text">
                  <span>
                    <b>{fitName(fit)}</b>
                    <small>{FIT_NOTE[fit]}</small>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link to="/izaberi" search={{ mere: true }} className="exit-guide-unsure">
            <b>Nisam siguran</b>
            <span>Podesi visinu i težinu, pa ti preporučimo kroj i broj.</span>
            <em>
              Preporuči mi <ArrowRight aria-hidden="true" />
            </em>
          </Link>
        </li>
      </ul>
    </>
  );
}

type Measures = { body: Body; known: boolean; update: (part: Partial<Body>) => void };

function Measuring({ body, update }: Omit<Measures, "known">) {
  return (
    <div className="exit-finder exit-guide-measures">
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
    </div>
  );
}

function MeasureStep({
  products,
  body,
  known,
  update,
}: Measures & { products: ProductWithStock[] }) {
  const tiles = fitTiles(products);
  const fits = finderFits(
    body,
    tiles.map((t) => t.fit),
  ).map((f) => f.fit);
  const { sizeByFit } = useFitSizes(body, fits, known);
  return (
    <>
      <Head title="Preporučićemo ti kroj">
        Podesi visinu i težinu. Mere ostaju samo na tvom telefonu.
      </Head>
      <Measuring body={body} update={update} />
      <div aria-live="polite">
        {known ? (
          <>
            <h2 className="exit-guide-sub">Za tebe</h2>
            {fits.map((fit, i) => (
              <Link
                key={fit}
                to="/izaberi"
                search={{ kroj: fitSlug(fit) }}
                className="exit-option exit-guide-option"
              >
                <img src={fitPhoto(fit)?.srcSet.split(" ")[0]} alt="" width={64} height={80} />
                <span>
                  <b>
                    {fitName(fit)}
                    {i === 0 && <mark>Preporuka</mark>}
                  </b>
                  <small>{FIT_NOTE[fit]}</small>
                  <small>Broj {sizeByFit[fit]}</small>
                </span>
                <ArrowRight aria-hidden="true" />
              </Link>
            ))}
          </>
        ) : (
          <p className="exit-guide-wait">
            Pomeri klizače ili upiši brojke, pa ti se ovde pokažu krojevi.
          </p>
        )}
      </div>
      <Link to="/izaberi" className="exit-guide-back">
        Ipak ću sam da izaberem kroj
      </Link>
    </>
  );
}

function ModelStep({
  products,
  fit,
  search,
}: {
  products: ProductWithStock[];
  fit: string;
  search: GuideSearch;
}) {
  const { own, similar } = guideModels(products, fit, search.broj);
  const inSize = search.broj ? ` u broju ${search.broj}` : "";
  const list = (items: ProductWithStock[], first: number) => (
    <ul className="exit-guide-models">
      {items.map((p, i) => {
        const badge = productBadge(p, false, undefined, false);
        return (
          <li key={p.id}>
            <Link
              to="/izaberi"
              search={{
                kroj: fitSlug(String(p.fit)),
                model: p.slug!,
                broj: search.broj,
                jos: search.jos,
              }}
              aria-label={`Izaberi: ${p.name}, ${din(Number(p.retail))}`}
            >
              <span className="exit-guide-photo">
                <SmartImg
                  src={p.image_url}
                  widths={CARD_WIDTHS}
                  sizes={CARD_SIZES}
                  alt=""
                  loading={i < first ? "eager" : "lazy"}
                  fetchPriority={first && i === 0 ? "high" : undefined}
                />
                {badge && badge.kind !== "bundle" && <ProductBadge badge={badge} />}
              </span>
              <b>{cardName(p)}</b>
              <small>{cardModel(p)}</small>
              <PriceTag product={p} size="card" />
              <span className="exit-guide-pick">Izaberi</span>
            </Link>
          </li>
        );
      })}
      {items === own && own.length % 2 === 1 && (
        <li>
          <Link
            to="/izaberi"
            search={{ broj: search.broj, jos: search.jos }}
            className="exit-guide-unsure"
          >
            <b>Nije to to?</b>
            <span>Vrati se i izaberi drugi kroj.</span>
            <em>
              Drugi kroj <ArrowRight aria-hidden="true" />
            </em>
          </Link>
        </li>
      )}
    </ul>
  );
  return (
    <>
      <Head title="Izaberi model">
        {own.length
          ? `${fitName(fit)} farmerke${inSize}: ${models(own.length)}.`
          : `${fitName(fit)} trenutno nemamo${inSize}.`}
      </Head>
      {own.length > 0 && list(own, 4)}
      {similar.length > 0 && (
        <>
          <h2 className="exit-guide-sub">Slični modeli u drugom kroju</h2>
          {list(similar, 0)}
        </>
      )}
    </>
  );
}

function SizeStep({
  model,
  search,
  body,
  known,
  update,
}: Measures & { model: ProductWithStock; search: GuideSearch }) {
  const navigate = useNavigate();
  const fit = String(model.fit);
  const { sizeByFit } = useFitSizes(body, [fit], known);
  const advised = known ? sizeByFit[fit] : null;
  const [measuring, setMeasuring] = useState(false);
  const stock = model.stock ?? {};
  const sizes = Object.keys(stock).sort((a, b) => Number(a) - Number(b));
  const has = (s: string) => (stock[s] ?? 0) > 0;
  // U listi modela galerija stiže kao putanja u skladištu, pa se ovde pretvara u adresu slike.
  const gallery = Array.isArray(model.gallery) ? model.gallery : [];
  const photos = [...new Set([model.image_url, ...gallery].map((url) => publicImageUrl(url, "p")))]
    .filter((url): url is string => Boolean(url))
    .slice(0, 4);
  const pick = (s: string) => {
    rememberSize(s);
    navigate({ to: "/izaberi", search: { ...search, broj: Number(s) } });
  };
  return (
    <div className="exit-guide-two">
      <div className="exit-guide-gallery" role="group" aria-label="Fotografije modela" tabIndex={0}>
        {photos.map((url, i) => (
          <SmartImg
            key={url}
            src={url}
            widths={CARD_WIDTHS}
            sizes="(min-width: 768px) 260px, 200px"
            alt={i === 0 ? (model.name ?? "") : ""}
            loading={i < 2 ? "eager" : "lazy"}
          />
        ))}
      </div>
      <div>
        <p className="exit-guide-chosen">
          <b>{cardName(model)}</b> {cardModel(model)}
        </p>
        <Head title="Koji broj nosiš?" />
        {advised && (
          <p className="exit-guide-advice" role="status">
            {has(advised) ? (
              <>
                Za {body.height} cm i {body.weight} kg uzmi <b>broj {advised}</b>
                {body.pref === "komotno" && ", malo komotniji"}.
              </>
            ) : (
              <>
                Tvoj broj je <b>{advised}</b>, ali ga u ovom modelu trenutno nema.{" "}
                <Link
                  to="/izaberi"
                  search={{ kroj: search.kroj, broj: Number(advised), jos: search.jos }}
                >
                  Pogledaj modele u broju {advised}
                </Link>
              </>
            )}
          </p>
        )}
        <div className="exit-size-grid">
          {sizes.map((s) => (
            <button
              key={s}
              type="button"
              data-advised={s === advised || undefined}
              disabled={!has(s)}
              onClick={() => pick(s)}
              aria-label={s === advised ? `${s}, preporučen broj` : s}
            >
              {s}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="exit-guide-more"
          aria-expanded={measuring}
          onClick={() => setMeasuring(!measuring)}
        >
          {known ? "Promeni visinu i težinu" : "Ne znam svoj broj"}{" "}
          <ChevronDown aria-hidden="true" />
        </button>
        {measuring && <Measuring body={body} update={update} />}
        <p className="exit-guide-note">
          Ne odgovara? Zamena broja je besplatna u roku od {SIZE_EXCHANGE.days} dana.
        </p>
      </div>
    </div>
  );
}

function OrderStep({
  model,
  size,
  search,
}: {
  model: ProductWithStock;
  size: string;
  search: GuideSearch;
}) {
  const navigate = useNavigate();
  const buy = useBuy();
  const { items, count } = useCart();
  const already = items.some((i) => i.productId === model.id && i.size === size);
  const others =
    count -
    items
      .filter((i) => i.productId === model.id && i.size === size)
      .reduce((n, i) => n + i.quantity, 0);

  // Povratak iz kase i ponovno „Naruči“ ne sme da udvostruči par; drugi par ide samo kroz „još jedan“.
  const order = async () => {
    if (!already || search.jos) buy(model, size, "vodic_naruci");
    if (search.jos)
      await navigate({ to: "/izaberi", search: { ...search, jos: undefined }, replace: true });
    navigate({ to: "/kasa" });
  };
  const another = () => {
    if (!already || search.jos) buy(model, size, "vodic_jos_par");
    navigate({ to: "/izaberi", search: { kroj: search.kroj, broj: Number(size), jos: true } });
  };
  return (
    <>
      <Head title="To je to. Proveri i naruči." />
      <div className="exit-guide-order">
        <div className="exit-guide-item">
          <SmartImg
            src={model.image_url}
            widths={CARD_WIDTHS}
            sizes="120px"
            alt=""
            loading="eager"
          />
          <div>
            <b>{cardName(model)}</b>
            <span>{cardModel(model)}</span>
            <span>
              Broj <strong>{size}</strong>
            </span>
            <PriceTag product={model} size="card" />
          </div>
        </div>
        <ul className="exit-guide-sure">
          <li>
            <Check aria-hidden="true" /> Dostava u Srbiji je besplatna
          </li>
          <li>
            <Check aria-hidden="true" /> Plaćaš kuriru kad paket stigne
          </li>
          <li>
            <Check aria-hidden="true" /> Zamena broja je besplatna {SIZE_EXCHANGE.days} dana
          </li>
        </ul>
        <button type="button" className="exit-cta" onClick={order}>
          Naruči <ArrowRight aria-hidden="true" />
        </button>
        <p className="exit-guide-note">
          Još samo ime, adresa i telefon.
          {others > 0 && ` U korpi već imaš ${others} ${others === 1 ? "par" : "para"}.`}
        </p>
        <button type="button" className="exit-guide-another" onClick={another}>
          Dodaj još jedan par
          {inBundleOffer(model) && (
            <small>2 para izađu {din(BUNDLE_OFFERS.duo.saving)} manje</small>
          )}
        </button>
      </div>
    </>
  );
}
