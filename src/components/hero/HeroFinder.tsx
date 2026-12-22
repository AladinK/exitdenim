import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Minus, Plus } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { ecommerce } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { FIT_ADVISOR, adviseSize, type Body } from "@/lib/fit-advisor";
import { START_BODY, readBody, saveBody } from "@/lib/kroj-finder";

// Birač broja na naslovnoj: visina i težina → broj po vlasnikovom javnom pravilu (size-calc.ts).
// Za kupce koji retko koriste telefon: krupna dugmad − i + (držanje ubrzava), klizač za veće
// pomake, broj se vidi čim nešto pomeri, i samo jedno dugme dalje. Mere ostaju na uređaju, pa ih
// /moj-kroj i savetnik na strani modela preuzimaju.
const { height: H, weight: W } = FIT_ADVISOR;

function useHold(step: () => void) {
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(step);
  latest.current = step;
  const stop = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };
  useEffect(() => stop, []);
  const start = () => {
    stop();
    latest.current();
    let delay = 420;
    const tick = () => {
      latest.current();
      delay = Math.max(60, delay * 0.8);
      timer.current = window.setTimeout(tick, delay);
    };
    timer.current = window.setTimeout(tick, delay);
  };
  return {
    onPointerDown: (event: React.PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      start();
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
    // Tastatura (Enter i razmak) šalje click bez pokazivača.
    onClick: (event: React.MouseEvent) => {
      if (event.detail === 0) latest.current();
    },
  };
}

function Stepper({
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
  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  const ref = useRef(value);
  ref.current = value;
  const less = useHold(() => onChange(clamp(ref.current - 1)));
  const more = useHold(() => onChange(clamp(ref.current + 1)));
  return (
    <div className="exit-step" role="group" aria-label={label}>
      <span className="exit-step-label">{label}</span>
      <div className="exit-step-ctrl">
        <button type="button" aria-label={`${label} manje`} disabled={value <= min} {...less}>
          <Minus aria-hidden="true" />
        </button>
        <output aria-live="polite">
          {value}
          <small> {unit}</small>
        </output>
        <button type="button" aria-label={`${label} više`} disabled={value >= max} {...more}>
          <Plus aria-hidden="true" />
        </button>
      </div>
      <input
        type="range"
        className="exit-fit-range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-label={`${label} u ${unit}`}
        aria-valuetext={`${value} ${unit}`}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export function HeroFinder({ from }: { from: number | null }) {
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
    setBody((prev) => {
      const next = { ...prev, ...patch, waistCm: null };
      saveBody(next);
      return next;
    });
    setKnown(true);
  };

  const size = adviseSize({ ...body, waistCm: null }).ideal;
  const price = from ? Math.round(from).toLocaleString("sr-RS") : null;

  return (
    <div className="exit-finder-box">
      <div className="exit-finder-steps">
        <Stepper
          label="Visina"
          unit="cm"
          value={body.height}
          min={H.min}
          max={H.max}
          onChange={(height) => update({ height })}
        />
        <Stepper
          label="Težina"
          unit="kg"
          value={body.weight}
          min={W.min}
          max={W.max}
          onChange={(weight) => update({ weight })}
        />
      </div>
      <p className="exit-finder-result" data-known={known} aria-live="polite">
        <span>{known ? "Tvoj broj" : "Tvoj broj vidiš ovde"}</span>
        <strong key={known ? size : "?"}>{known ? size : "?"}</strong>
      </p>
      <Button asChild size="lg" className="exit-finder-go">
        <Link
          to="/moj-kroj"
          hash={known ? "modeli" : undefined}
          onClick={() => ecommerce.cta("find_fit", known ? "hero_size" : "hero")}
        >
          {known ? `Pogledaj farmerke u broju ${size}` : "Pronađi svoj kroj"} <ArrowRight />
        </Link>
      </Button>
      <ul className="exit-hero-sure">
        <li>
          <Check aria-hidden="true" /> Plaćaš kuriru kad paket stigne, bez kartice.
        </li>
        <li>
          <Check aria-hidden="true" /> Paket šaljemo za 1–2 radna dana
          {price ? `, a farmerke su od ${price} din` : ""}.
        </li>
        <li>
          <Check aria-hidden="true" /> Ne odgovara broj? Menjamo ga besplatno u roku od{" "}
          {SIZE_EXCHANGE.days} dana.
        </li>
      </ul>
    </div>
  );
}
