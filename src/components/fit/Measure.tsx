import { Minus, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Tape } from "@/components/finder/Tape";
import { useHold } from "@/hooks/useHold";
import { clampTo, readNumber, showNumber, snapTo, typedText } from "@/lib/tape";

/**
 * Jedna mera: prevuci metar, dodirni − ili +, ili upiši broj. Isti unos na celom sajtu (vlasnik,
 * 29. 12. 2026: „optimizuj ceo slajder… dovedi do perfekcije“).
 *
 * `value` je `null` dok kupac nije rekao meru: broj je tada bled i stoji kao predlog u polju, a prvi
 * dodir ga potvrđuje. Polazno mesto metra nikad se ne računa kao mera kupca.
 */
export function Measure({
  label,
  note,
  unit,
  value,
  start,
  min,
  max,
  step = 1,
  help,
  onWrong,
  onChange,
}: {
  label: string;
  /** Kratko ispod naziva: na čemu se meri. */
  note?: string;
  unit: string;
  value: number | null;
  /** Gde metar stoji dok mera nije podešena. */
  start?: number;
  min: number;
  max: number;
  step?: number;
  /** id teksta koji objašnjava ovu meru. */
  help?: string;
  /** Broj van granica (ili `null` kad je opet ispravno); bez ovoga poruka stoji uz naziv mere. */
  onWrong?: (typed: number | null) => void;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const place = value ?? start ?? min;
  const [draft, setDraft] = useState<string | null>(null);
  const [wrong, setWrong] = useState(false);
  const latest = useRef(place);
  useEffect(() => {
    latest.current = place;
  }, [place]);

  const flag = (typed: number | null) => {
    setWrong(typed !== null);
    onWrong?.(typed);
  };
  const set = (next: number) => {
    if (wrong) flag(null);
    latest.current = next;
    onChange(next);
  };
  const by = (n: number) => set(clampTo(latest.current + n, min, max));
  const less = useHold(() => by(-step));
  const more = useHold(() => by(step));
  const fits = (n: number | null): n is number => n !== null && n >= min && n <= max;

  return (
    <div className="exit-measure" data-unset={value === null || undefined}>
      <div className="exit-measure-top">
        <label htmlFor={id}>
          {label}
          {note && <small>{note}</small>}
        </label>
        {wrong && !onWrong && (
          <span id={`${id}-w`} role="alert" className="exit-measure-range">
            Može od {min} do {max} {unit}
          </span>
        )}
        <span className="exit-measure-value">
          <input
            id={id}
            inputMode={step < 1 ? "decimal" : "numeric"}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={showNumber(place)}
            value={draft ?? (value === null ? "" : showNumber(value))}
            aria-describedby={
              [wrong && !onWrong && `${id}-w`, help].filter(Boolean).join(" ") || undefined
            }
            aria-invalid={wrong || undefined}
            onFocus={(event) => event.target.select()}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              // Enter u praznom polju potvrđuje broj koji se vidi.
              if (value === null && !draft) set(place);
              event.currentTarget.blur();
            }}
            onChange={(event) => {
              const text = typedText(event.target.value, step);
              const n = readNumber(text);
              setDraft(text);
              if (wrong) flag(null);
              if (fits(n)) onChange(snapTo(n, step));
            }}
            onBlur={() => {
              const n = readNumber(draft ?? "");
              flag(n === null || fits(n) ? null : n);
              setDraft(null);
            }}
          />
          <span aria-hidden="true">{unit}</span>
        </span>
      </div>
      <div className="exit-measure-row">
        <button type="button" aria-label={`${label}, manje`} disabled={place <= min} {...less}>
          <Minus aria-hidden="true" />
        </button>
        <Tape
          label={label}
          unit={unit}
          value={value}
          start={start}
          min={min}
          max={max}
          step={step}
          onChange={set}
        />
        <button type="button" aria-label={`${label}, više`} disabled={place >= max} {...more}>
          <Plus aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
