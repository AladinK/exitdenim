import { useEffect, useId, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";

// Polja za mere, ista na /moj-kroj i u vođenoj kupovini (/izaberi).

const fill = (value: number, min: number, max: number) =>
  ({ "--fill": `${((value - min) / (max - min)) * 100}%` }) as CSSProperties;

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
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-[12px] text-muted-foreground">
        {label}
      </label>
      <div className="exit-finder-number">
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          value={draft}
          onChange={(event) => {
            const text = event.target.value.replace(/\D/g, "").slice(0, 3);
            setDraft(text);
            const n = Number(text);
            if (n >= min && n <= max) onChange(n);
          }}
          onBlur={() => setDraft(String(value))}
          onFocus={(event) => event.target.select()}
        />
        <span>{unit}</span>
      </div>
      <input
        type="range"
        className="exit-fit-range"
        min={min}
        max={max}
        value={value}
        style={fill(value, min, max)}
        aria-label={label}
        aria-valuetext={`${value} ${unit}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

/** Izbor kao u savetniku na strani modela: oznaka levo, dugmad desno. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="exit-finder-choice" role="group" aria-label={label}>
      <span className="text-[12px] text-muted-foreground">{label}</span>
      <div>
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="outline"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className="px-2 py-1.5 text-[13px]"
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
