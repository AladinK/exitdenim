import { Minus, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Tape } from "@/components/finder/Tape";
import { Button } from "@/components/ui/button";
import { useHold } from "@/hooks/useHold";
import { FIT_ADVISOR, THIGHS, TUMMY, type Body, type Preference } from "@/lib/fit-advisor";
import { sizeLimit } from "@/lib/size-calc";
import { clampTo } from "@/lib/tape";

// Unos mera i prikaz broja, isti svuda: naslovna, /moj-kroj, vođena kupovina i strana modela
// (vlasnik, 29. 12. 2026: „optimizuj ceo slajder… dovedi do perfekcije“). Pravila su u AGENTS.md.

/** Jedna mera: prevuci metar, dodirni − ili +, ili upiši broj. */
export function Measure({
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
  const [draft, setDraft] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const step = (by: number) => {
    setWrong(false);
    const next = clampTo(latest.current + by, min, max);
    latest.current = next;
    onChange(next);
  };
  const less = useHold(() => step(-1));
  const more = useHold(() => step(1));
  return (
    <div className="exit-measure">
      <div className="exit-measure-top">
        <label htmlFor={id}>{label}</label>
        <span className="exit-measure-value">
          <input
            id={id}
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            value={draft ?? String(value)}
            aria-describedby={wrong ? `${id}-w` : undefined}
            aria-invalid={wrong || undefined}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
            onChange={(event) => {
              const text = event.target.value.replace(/\D/g, "").slice(0, 3);
              setDraft(text);
              setWrong(false);
              const n = Number(text);
              if (n >= min && n <= max) onChange(n);
            }}
            onBlur={() => {
              const n = Number(draft);
              setWrong(Boolean(draft) && (n < min || n > max));
              setDraft(null);
            }}
          />
          <span aria-hidden="true">{unit}</span>
        </span>
      </div>
      <div className="exit-measure-row">
        <button type="button" aria-label={`${label} manje`} disabled={value <= min} {...less}>
          <Minus aria-hidden="true" />
        </button>
        <Tape
          label={label}
          unit={unit}
          value={value}
          min={min}
          max={max}
          onChange={(next) => {
            setWrong(false);
            onChange(next);
          }}
        />
        <button type="button" aria-label={`${label} više`} disabled={value >= max} {...more}>
          <Plus aria-hidden="true" />
        </button>
      </div>
      {wrong && (
        <p id={`${id}-w`} role="alert" className="exit-measure-wrong">
          Može od {min} do {max} {unit}.
        </p>
      )}
    </div>
  );
}

/** Izbor od tri: velika dugmad cele širine, da se pogodi palcem. */
export function Choice<T extends string>({
  label,
  note,
  options,
  value,
  onChange,
}: {
  label: string;
  note?: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="exit-measure-choice" role="group" aria-label={label}>
      <p>
        <b>{label}</b>
        {note && <span> {note}</span>}
      </p>
      <div>
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="outline"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

const { height: H, weight: W } = FIT_ADVISOR;

/**
 * Sve što određuje broj: visina, težina, butine i (osim na naslovnoj) stomak. Butine su uvek na
 * vidiku, jer jače noge menjaju broj, a ne samo kroj (vlasnik, 29. 12. 2026).
 */
export function BodyForm({
  body,
  update,
  ti = false,
  tummy = true,
  thighs = true,
}: {
  body: Body;
  update: (part: Partial<Body>) => void;
  ti?: boolean;
  tummy?: boolean;
  thighs?: boolean;
}) {
  return (
    <div className="exit-measures">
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
      {thighs && (
        <Choice
          label="Butine"
          note={`Jače: farmerke ${ti ? "te" : "vas"} često stežu u nozi.`}
          options={THIGHS}
          value={body.thighs}
          onChange={(value) => update({ thighs: value })}
        />
      )}
      {tummy && (
        <Choice
          label="Stomak"
          options={TUMMY}
          value={body.tummy}
          onChange={(value) => update({ tummy: value })}
        />
      )}
    </div>
  );
}

/** Drugi broj, za one koji vole uže (ili nazad na komotnije). Red je uvek iste visine. */
export function OtherSize({
  komotno,
  usko,
  pref,
  onPref,
  ti = false,
}: {
  komotno: string;
  usko: string;
  pref: Preference;
  onPref: (pref: Preference) => void;
  ti?: boolean;
}) {
  const like = ti ? "Voliš" : "Volite";
  if (komotno === usko)
    return <p className="exit-size-other">Isti broj je i ako {like.toLowerCase()} uže.</p>;
  const other = pref === "komotno" ? "usko" : "komotno";
  return (
    <p className="exit-size-other">
      <button type="button" onClick={() => onPref(other)}>
        {like} {other === "usko" ? "uže" : "komotnije"}? Uzmi{ti ? "" : "te"}{" "}
        <b>{other === "usko" ? usko : komotno}</b>
      </button>
    </p>
  );
}

/** Zašto baš taj broj, i pošteno upozorenje kad su mere van naših brojeva. */
export function SizeWhy({ body, by, ti = false }: { body: Body; by: string; ti?: boolean }) {
  // Ko zna obim struka, granicu vidi iz mera kroja, ne iz težine.
  const limit = body.waistCm ? null : sizeLimit(body.height, body.weight, body.tummy === "izrazen");
  const your = ti ? "tvoje" : "vaše";
  if (limit)
    return (
      <p className="exit-size-why" data-warn>
        {limit === "najveci"
          ? `40 je naš najveći broj i za ${your} mere može biti tesan. `
          : `31 je naš najmanji broj i za ${your} mere može biti širok. `}
        {ti ? "Pitaj" : "Pitajte"} nas pre porudžbine: <a href="tel:+381653716716">065 371 6716</a>.
      </p>
    );
  if (by !== "butina") return null;
  return (
    <p className="exit-size-why">
      {body.pref === "usko"
        ? "Broj je knap u butini."
        : "Broj je po butini, manji bi stezao u nozi. U struku je malo širi, uz kaiš."}
    </p>
  );
}
