import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FitFigure } from "@/components/FitFigure";
import { SmartImg } from "@/components/SmartImg";
import { FitForm } from "@/components/fit/FitForm";
import { FitResult } from "@/components/fit/FitResult";
import { JeansCompare } from "@/components/fit/JeansCompare";
import { Button } from "@/components/ui/button";
import type { useFitAdvice } from "@/hooks/useFit";
import { cardModel, cardName } from "@/lib/card-name";
import { BRAND } from "@/lib/brand";
import { phoneHref, viberHref, whatsappHref } from "@/lib/contact";
import { adviseProfile } from "@/lib/fit/advise.functions";
import { acceptable, resolveProduct } from "@/lib/fit/resolve";
import { NO_FIT_WHY } from "@/lib/fit/text";
import {
  EMPTY_PROFILE,
  FIT_INPUT,
  type LengthZone,
  type ProductAdvice,
  type Zones,
} from "@/lib/fit/types";
import { productsQuery } from "@/lib/product-queries";
import type { ProductWithStock } from "@/lib/products.functions";
import { modelsThatFit, notMeasured, wontFit } from "@/lib/shopper-context";

/** Crtež prati ocenu dužine: koliko je nogavica na njemu duža (+) ili kraća (−). Nije mera. */
const HEM: Record<Exclude<LengthZone, "nepoznato">, number> = {
  "iznad-clanka": -10,
  "do-clanka": -5,
  "do-patike": 0,
  "preko-patike": 2.5,
  "nabira-se": 6,
};

/**
 * Da kupac ne unosi mere za model koji nemamo izmeren (chino, cargo, bootcut), pitamo server samo
 * koji modeli imaju mere. Broj iz tog odgovora nije ničija preporuka: ne prikazuje se i ne pamti.
 */
const measuredQuery = {
  queryKey: ["preporuka", "izmereni-modeli"],
  queryFn: () => adviseProfile({ data: { ...EMPTY_PROFILE, waistCm: FIT_INPUT.waistCm.start } }),
  staleTime: Infinity,
  retry: false,
  refetchOnWindowFocus: false,
};

/**
 * Savetnik u prvom koraku kupovine („Ne znam svoj broj“, 23. 12. 2026): mere kupca i broj za OVAJ
 * model. Broj, rečenica i dugme dolaze iz istog završenog računanja (useFitAdvice), koje strana
 * modela već ima. Kad model ne odgovara, dugmeta nema: umesto njega idu modeli koji su sami prošli
 * proveru. Dok je otvoren, broj bira kupac dugmetom „Uzmi broj 34“.
 */
export function FitAdvisor({
  product,
  fit,
  advice,
  onTake,
}: {
  product: ProductWithStock;
  fit: ReturnType<typeof useFitAdvice>;
  advice: ProductAdvice | null;
  onTake: (advice: ProductAdvice) => void;
}) {
  const [compare, setCompare] = useState(false);
  const { profile, update, known, pending, failed, retry, fits, forProduct } = fit;
  const { data: all = [] } = useQuery(productsQuery());
  const { data: measured } = useQuery({ ...measuredQuery, enabled: fit.ready && !known });

  const blind = advice ?? (measured?.ok ? resolveProduct(measured, product) : null);
  if (notMeasured(blind))
    return (
      <section className="exit-fit exit-advisor" aria-label="Koji broj uzeti">
        <p className="exit-advisor-note">{NO_FIT_WHY["nema-mera"]}</p>
        <Contact product={product} />
      </section>
    );

  // Rasprodat broj, model koji ne odgovara i kroj sa širokim pojasom: nudimo samo modele u kojima
  // kupac ima svoj broj (kod širokog pojasa samo drugi krojevi, i to oni kojima pojas nije širok).
  const loose = (a: ProductAdvice | null) => a?.zones?.struk === "komotan";
  const instead =
    advice && (wontFit(advice) || advice.state === "OUT_OF_STOCK" || loose(advice))
      ? modelsThatFit(
          all.filter(
            (p) =>
              p.category === "jeans" &&
              (!loose(advice) || (p.fit !== product.fit && !loose(forProduct(p)))),
          ),
          product,
          fits,
          forProduct,
        )
      : [];
  // Broj telefona tada već stoji u samoj preporuci.
  const phoneShown = failed || (wontFit(advice) && !instead.length);
  const take = advice?.size && advice.state !== "OUT_OF_STOCK" && !wontFit(advice) ? advice : null;

  return (
    <section className="exit-fit exit-advisor" aria-label="Koji broj uzeti">
      <FitForm mode="puno" />
      <div className="exit-advisor-answer">
        <FitResult
          advice={advice}
          fit={product.fit}
          known={known}
          pending={pending}
          failed={failed}
          onRetry={retry}
          size="veliko"
          onOther={
            advice?.other
              ? () => update({ feel: advice.other!.feel === "uze" ? "uze" : "komotno" })
              : undefined
          }
          action={
            take && (
              // Između dva broja je broj samo privremen, pa dugme nije glavno.
              <Button
                type="button"
                variant={acceptable(take) ? "default" : "outline"}
                className="exit-buy-main"
                disabled={pending}
                onClick={() => onTake(take)}
              >
                Uzmi broj {take.size}
              </Button>
            )
          }
          // Bez mera kupca isti ulaz već stoji u obrascu iznad.
          onPrecise={known ? () => setCompare(true) : undefined}
          alternatives={instead.length > 0}
        />
        {instead.length > 0 && (
          <ul className="exit-advisor-instead" aria-label="Modeli koji ti odgovaraju">
            {instead.map(({ product: p, size }) => (
              <li key={p.id}>
                <Link to="/proizvod/$slug" params={{ slug: p.slug }}>
                  <SmartImg src={p.image_url} widths={[96, 192]} sizes="56px" alt="" />
                  <span>
                    <b>{cardName(p)}</b>
                    <small>{cardModel(p)}</small>
                    <small>Tvoj broj: {size}</small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {advice?.zones && <Drawing product={product} zones={advice.zones} profile={profile} />}
      </div>
      {!phoneShown && <Contact product={product} />}
      <JeansCompare open={compare} onClose={() => setCompare(false)} />
    </section>
  );
}

/** Figura kupca u ovom kroju, pored modela sa fotografija. Bez visine i težine je nema. */
function Drawing({
  product,
  zones,
  profile,
}: {
  product: ProductWithStock;
  zones: Zones;
  profile: ReturnType<typeof useFitAdvice>["profile"];
}) {
  const { height, weight, tummy, thighs } = profile;
  if (!height || !weight || zones.duzina === "nepoznato") return null;
  // Isprekidana figura nosi punu dužinu, pa uz Cropped ne bi bila tačna.
  const model = product.fit === "Cropped" ? null : (product.model_height_cm ?? null);
  return (
    <details className="exit-advisor-more">
      <summary>Kako ti stoji ovaj kroj</summary>
      <div className="exit-advisor-figure">
        <FitFigure
          user={{
            height,
            weight,
            tummy: tummy ?? "prosecan",
            thighs: thighs ?? "prosecne",
            fit: product.fit ?? "Regular Slim",
            hemOffset: HEM[zones.duzina],
          }}
          ghostHeight={model}
          fit={product.fit ?? "Regular Slim"}
          color={product.color}
          active
          label={`Crtež: ti, ${height} cm, u ovom modelu${model ? `, pored modela sa fotografija visokog ${model} cm` : ""}.`}
        />
        <ul>
          <li>Ti, {height} cm</li>
          {model && <li data-model>Model na slikama, {model} cm</li>}
        </ul>
      </div>
    </details>
  );
}

function Contact({ product }: { product: ProductWithStock }) {
  const text = `Zdravo, koji broj da uzmem za ${product.name} (${product.sku})?`;
  return (
    <p className="exit-advisor-contact">
      <span>Nisi siguran? Pitaj nas:</span>
      <a href={viberHref}>Viber</a>
      <a href={whatsappHref(text)} target="_blank" rel="noreferrer">
        WhatsApp
      </a>
      <a href={phoneHref} aria-label={`Pozovi ${BRAND.phoneLabel}`}>
        065 371 6716
      </a>
    </p>
  );
}
