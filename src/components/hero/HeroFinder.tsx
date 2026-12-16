import { Link } from "@tanstack/react-router";
import { useEffect, useState, type CSSProperties } from "react";
import { ecommerce } from "@/lib/analytics";
import { FIT_ADVISOR, adviseSize, type Body } from "@/lib/fit-advisor";
import { START_BODY, readBody, saveBody } from "@/lib/kroj-finder";

// Kraj filma na naslovnoj: kupac klizačima podesi visinu i kilažu i odmah vidi svoj broj na
// zelenoj traci (kao u našim reklamama: „183 cm, 94 kg“ → broj). Klizači, a ne polja za kucanje:
// tastatura na telefonu bi pomerila stranicu i film. Broj je vlasnikovo javno pravilo
// (size-calc.ts); mere ostaju na uređaju i birač /moj-kroj ih preuzima.
const { height: H, weight: W } = FIT_ADVISOR;

const fill = (value: number, min: number, max: number) =>
  ({ "--fill": `${((value - min) / (max - min)) * 100}%` }) as CSSProperties;

export function HeroFinder({ from, to }: { from: number; to: number }) {
  const [body, setBody] = useState<Body>(START_BODY);
  /** Kupac je već podesio mere (ovde, u biraču ili u savetniku): tek tada pokazujemo broj. */
  const [known, setKnown] = useState(false);

  useEffect(() => {
    const saved = readBody();
    if (saved) {
      setBody(saved);
      setKnown(true);
    }
  }, []);

  const update = (patch: Partial<Body>) => {
    // Na naslovnoj broj ide po visini i kilaži; ranije upisan obim struka ovde ne važi.
    const next = { ...body, ...patch, waistCm: null };
    setBody(next);
    setKnown(true);
    saveBody(next);
  };

  const size = adviseSize({ ...body, waistCm: null }).ideal;

  return (
    <div className="exit-film-cap exit-film-end" data-from={from} data-to={to}>
      <p className="exit-strips">
        <span className="exit-strip">Koliko si visok?</span>
        <span className="exit-strip">Koliko imaš kila?</span>
      </p>
      <div className="exit-pick">
        <div className="exit-pick-sliders">
          <label className="exit-pick-row">
            <span className="exit-pick-name">Visina</span>
            <output className="exit-pick-value">{body.height} cm</output>
            <input
              type="range"
              min={H.min}
              max={H.max}
              step={1}
              value={body.height}
              style={fill(body.height, H.min, H.max)}
              aria-valuetext={`${body.height} centimetara`}
              onChange={(event) => update({ height: Number(event.target.value) })}
            />
          </label>
          <label className="exit-pick-row">
            <span className="exit-pick-name">Težina</span>
            <output className="exit-pick-value">{body.weight} kg</output>
            <input
              type="range"
              min={W.min}
              max={W.max}
              step={1}
              value={body.weight}
              style={fill(body.weight, W.min, W.max)}
              aria-valuetext={`${body.weight} kilograma`}
              onChange={(event) => update({ weight: Number(event.target.value) })}
            />
          </label>
        </div>
        <p className="exit-pick-tile" data-known={known} aria-live="polite">
          <span>{known ? "Tvoj broj" : "Tvoj broj?"}</span>
          <strong key={known ? size : "?"}>{known ? size : "?"}</strong>
        </p>
      </div>
      <Link
        to="/moj-kroj"
        hash={known ? "modeli" : undefined}
        className="exit-film-cta"
        onClick={() => ecommerce.cta("find_fit", known ? "hero_size" : "hero_end")}
      >
        {known ? `Modeli u broju ${size}` : "Pronađi svoj kroj"} <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}
