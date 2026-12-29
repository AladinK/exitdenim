import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { TAPE_PX, clampTo, releaseSpeed, restingPlace, withEdges, type Sample } from "@/lib/tape";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const at = (pos: number, min: number) => `translate3d(${(min - pos) * TAPE_PX}px, 0, 0)`;

/** Kratak otkucaj na telefonima koji ga imaju (Android); iPhone ga ne podržava. */
function tick() {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(4);
}

/**
 * Krojački metar: kupac ga prevlači pod zelenom crtom, a svaki centimetar (kilogram) ima 10 px. Zato
 * je jednako tačan na uskom telefonu i na računaru; običan klizač na telefonu ima 2–4 px po
 * kilogramu i broj pobegne kad se podigne prst. Zamah ga nosi dalje, dodir na broj ga dovodi pod
 * crtu, a strelice na tastaturi pomeraju po jedan. Skrol strane nagore i nadole ostaje slobodan.
 */
export function Tape({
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
  const strip = useRef<HTMLDivElement>(null);
  const pos = useRef(value);
  const sent = useRef(value);
  const frame = useRef(0);
  const drag = useRef<{ x: number; from: number; moved: boolean; samples: Sample[] } | null>(null);
  const change = useRef(onChange);
  change.current = onChange;
  // React postavlja samo početno mesto; dalje ga pomera `paint`, da se prevlačenje ne trza.
  const [start] = useState(() => at(value, min));

  const paint = () => {
    if (strip.current) strip.current.style.transform = at(pos.current, min);
  };
  const emit = (felt: boolean) => {
    const next = clampTo(Math.round(pos.current), min, max);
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
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / ms);
      pos.current = from + (to - from) * (1 - (1 - t) ** 3);
      paint();
      if (speak) emit(false);
      if (t < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  // Broj promenjen spolja (dugmad, kucanje, zapamćene mere): metar dođe na njega.
  useEffect(() => {
    if (value === sent.current || drag.current) return;
    sent.current = value;
    glide(value, 200, false);
    // `glide` čita samo reference.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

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
    pos.current = withEdges(d.from - (event.clientX - d.x) / TAPE_PX, min, max);
    paint();
    emit(true);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    let to: number;
    if (d.moved) {
      to = restingPlace(pos.current, releaseSpeed(d.samples, event.timeStamp), min, max);
    } else {
      const box = event.currentTarget.getBoundingClientRect();
      const off = (event.clientX - (box.left + box.width / 2)) / TAPE_PX;
      to = clampTo(Math.round(pos.current + off), min, max);
    }
    // I kad broj ostane isti, kupac ga je potvrdio dodirom.
    if (to === sent.current) change.current(to);
    glide(to, clampTo(200 + Math.abs(to - pos.current) * 22, 200, 700), true);
  };
  const cancel = () => {
    if (!drag.current) return;
    drag.current = null;
    glide(clampTo(Math.round(pos.current), min, max), 160, true);
  };

  const labels: number[] = [];
  for (let n = Math.ceil(min / 10) * 10; n <= max; n += 10) labels.push(n);
  const offset = (step: number) => `${((step - (min % step)) % step) * TAPE_PX}px`;

  return (
    <div
      className="exit-tape"
      role="slider"
      tabIndex={0}
      aria-label={`${label}, metar`}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value} ${unit}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onKeyDown={(event) => {
        const by = {
          ArrowRight: 1,
          ArrowUp: 1,
          ArrowLeft: -1,
          ArrowDown: -1,
          PageUp: 5,
          PageDown: -5,
          Home: min - value,
          End: max - value,
        }[event.key];
        if (by === undefined) return;
        event.preventDefault();
        change.current(clampTo(value + by, min, max));
      }}
    >
      <div
        ref={strip}
        className="exit-tape-strip"
        style={
          {
            width: (max - min) * TAPE_PX + 1,
            transform: start,
            "--five": offset(5),
            "--ten": offset(10),
          } as CSSProperties
        }
      >
        {labels.map((n) => (
          <span key={n} style={{ left: (n - min) * TAPE_PX }}>
            {n}
          </span>
        ))}
      </div>
    </div>
  );
}
