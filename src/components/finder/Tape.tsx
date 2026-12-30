import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import {
  clampTo,
  pxPerUnit,
  releaseSpeed,
  restingPlace,
  showNumber,
  snapTo,
  withEdges,
  type Sample,
} from "@/lib/tape";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Kratak otkucaj na telefonima koji ga imaju (Android); iPhone ga ne podržava. */
function tick() {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(4);
}

/**
 * Krojački metar: kupac ga prevlači pod zelenom crtom, a svaka crtica (centimetar, kilogram ili pola
 * centimetra) ima 10 px. Zato je jednako tačan na uskom telefonu i na računaru; običan klizač na
 * telefonu ima 2–4 px po kilogramu i broj pobegne kad se podigne prst. Zamah ga nosi dalje, dodir na
 * broj ga dovodi pod crtu, a strelice na tastaturi pomeraju po jednu crticu. Skrol strane nagore i
 * nadole ostaje slobodan.
 *
 * `value` je `null` dok kupac nije rekao meru: metar stoji na `start`, ali to nije njegova mera.
 */
export function Tape({
  label,
  unit,
  value,
  start,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  unit: string;
  value: number | null;
  /** Gde metar stoji dok mera nije podešena. */
  start?: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  const px = pxPerUnit(step);
  const at = (place: number) => `translate3d(${(min - place) * px}px, 0, 0)`;
  const shown = value ?? start ?? min;
  const strip = useRef<HTMLDivElement>(null);
  const pos = useRef(shown);
  const sent = useRef(shown);
  const frame = useRef(0);
  const drag = useRef<{ x: number; from: number; moved: boolean; samples: Sample[] } | null>(null);
  const change = useRef(onChange);
  change.current = onChange;
  // React postavlja samo početno mesto; dalje ga pomera `paint`, da se prevlačenje ne trza.
  const [origin] = useState(() => at(shown));

  const paint = () => {
    if (strip.current) strip.current.style.transform = at(pos.current);
  };
  const emit = (felt: boolean) => {
    const next = clampTo(snapTo(pos.current, step), min, max);
    if (next === sent.current) return;
    sent.current = next;
    if (felt) tick();
    change.current(next);
  };
  const glide = (to: number, ms: number, speak: boolean) => {
    cancelAnimationFrame(frame.current);
    const from = pos.current;
    if (from === to || calm()) {
      pos.current = to;
      paint();
      if (speak) emit(false);
      return;
    }
    const began = performance.now();
    const next = (now: number) => {
      const t = Math.min(1, (now - began) / ms);
      pos.current = from + (to - from) * (1 - (1 - t) ** 3);
      paint();
      if (speak) emit(false);
      if (t < 1) frame.current = requestAnimationFrame(next);
    };
    frame.current = requestAnimationFrame(next);
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  // Broj promenjen spolja (dugmad, kucanje, zapamćene ili obrisane mere): metar dođe na njega.
  useEffect(() => {
    if (shown === sent.current || drag.current) return;
    sent.current = shown;
    glide(shown, 200, false);
    // `glide` čita samo reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    cancelAnimationFrame(frame.current);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, from: pos.current, moved: false, samples: [] };
  };
  const move = (event: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved) {
      if (Math.abs(event.clientX - d.x) < 4) return;
      d.moved = true;
      d.x = event.clientX;
    }
    d.samples.push({ t: event.timeStamp, x: event.clientX });
    if (d.samples.length > 12) d.samples.shift();
    pos.current = withEdges(d.from - (event.clientX - d.x) / px, min, max, step);
    paint();
    emit(true);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    let to: number;
    if (d.moved) {
      to = restingPlace(pos.current, releaseSpeed(d.samples, event.timeStamp), min, max, step);
    } else {
      const box = event.currentTarget.getBoundingClientRect();
      const off = (event.clientX - (box.left + box.width / 2)) / px;
      to = clampTo(snapTo(pos.current + off, step), min, max);
    }
    // I kad broj ostane isti, kupac ga je potvrdio dodirom.
    if (to === sent.current) change.current(to);
    glide(to, clampTo(200 + (Math.abs(to - pos.current) / step) * 22, 200, 700), true);
  };
  const cancel = () => {
    if (!drag.current) return;
    drag.current = null;
    glide(clampTo(snapTo(pos.current, step), min, max), 160, true);
  };

  // Broj na svakoj desetoj crtici, srednja crtica na svakoj petoj (kod 0,5 cm: na 5 cm i na 1 cm).
  const ten = step < 1 ? 5 : 10;
  const five = step < 1 ? 1 : 5;
  const labels: number[] = [];
  for (let n = Math.ceil(min / ten) * ten; n <= max; n += ten) labels.push(n);
  const offset = (every: number) => `${((every - (min % every)) % every) * px}px`;

  return (
    <div
      className="exit-tape"
      role="slider"
      tabIndex={0}
      aria-label={`${label}, metar`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={shown}
      aria-valuetext={
        value === null ? `nije podešeno, metar stoji na ${shown}` : `${showNumber(value)} ${unit}`
      }
      data-unset={value === null || undefined}
      data-half={step < 1 || undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onKeyDown={(event) => {
        const by = {
          ArrowRight: step,
          ArrowUp: step,
          ArrowLeft: -step,
          ArrowDown: -step,
          PageUp: five,
          PageDown: -five,
          Home: min - shown,
          End: max - shown,
          // Potvrda mesta na kom metar već stoji.
          Enter: 0,
        }[event.key];
        if (by === undefined) return;
        event.preventDefault();
        change.current(clampTo(shown + by, min, max));
      }}
    >
      <div
        ref={strip}
        className="exit-tape-strip"
        style={
          {
            width: (max - min) * px + 1,
            transform: origin,
            "--five": offset(five),
            "--ten": offset(ten),
          } as CSSProperties
        }
      >
        {labels.map((n) => (
          <span key={n} style={{ left: (n - min) * px }}>
            {n}
          </span>
        ))}
      </div>
    </div>
  );
}
