import { Link } from "@tanstack/react-router";

/** Brojevi kao krupna dugmad; broj kojeg nema se vidi, ali ne može da se izabere. */
export function SizeGrid({
  sizes,
  value,
  available,
  onPick,
}: {
  sizes: readonly string[];
  value: string | null;
  available: (size: string) => boolean;
  onPick: (size: string) => void;
}) {
  return (
    <>
      <div className="exit-size-grid">
        {sizes.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={value === s}
            disabled={!available(s)}
            onClick={() => onPick(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <p className="exit-choice-help">
        Ne znaš svoj broj? <Link to="/moj-kroj">Izračunaj ga iz visine i težine</Link>
      </p>
    </>
  );
}
