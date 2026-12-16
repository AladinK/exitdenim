import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { ecommerce } from "@/lib/analytics";
import { FIT_ADVISOR, adviseSize, type Body } from "@/lib/fit-advisor";
import { START_BODY, readBody, saveBody } from "@/lib/kroj-finder";

// Kraj filma na naslovnoj: kupac pomeri visinu i kilažu i odmah vidi svoj broj (kao u našim
// reklamama: „183 cm, 94 kg“ → 34). Klizači, a ne polja za kucanje: tastatura na telefonu bi
// pomerila stranicu i film. Klizači su isti kao u savetniku na strani modela. Broj je vlasnikovo
// javno pravilo (size-calc.ts); mere ostaju na uređaju i birač /moj-kroj ih preuzima.
const { height: H, weight: W } = FIT_ADVISOR;

function Slider({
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
  return (
    <label className="exit-pick-row">
      <span>{label}</span>
      <output>
        {value} {unit}
      </output>
      <input
        type="range"
        className="exit-fit-range"
        min={min}
        max={max}
        step={1}
        value={value}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        aria-valuetext={`${value} ${unit}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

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
      <h2>Koji broj nosiš?</h2>
      <div className="exit-pick">
        <div className="exit-pick-sliders">
          <Slider
            label="Visina"
            unit="cm"
            value={body.height}
            min={H.min}
            max={H.max}
            onChange={(height) => update({ height })}
          />
          <Slider
            label="Težina"
            unit="kg"
            value={body.weight}
            min={W.min}
            max={W.max}
            onChange={(weight) => update({ weight })}
          />
        </div>
        <p className="exit-pick-size" data-known={known} aria-live="polite">
          <span>Tvoj broj</span>
          <strong key={known ? size : "?"}>{known ? size : "?"}</strong>
        </p>
      </div>
      <Button asChild size="lg" className="exit-film-cta">
        <Link
          to="/moj-kroj"
          hash={known ? "modeli" : undefined}
          onClick={() => ecommerce.cta("find_fit", known ? "hero_size" : "hero_end")}
        >
          {known ? `Modeli u broju ${size}` : "Pronađi svoj kroj"} <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}
