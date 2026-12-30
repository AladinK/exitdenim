import { ArrowRight, RotateCw } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useFitPart } from "@/components/fit/useFitField";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import {
  ASK_US,
  FAILED_HELP,
  FAILED_TEXT,
  PRECISE_START,
  RESULT_LABEL,
  RETRY,
  PENDING_TEXT,
  ZONE_NAMES,
  announce,
  missingView,
  resultView,
  whatToSet,
  type ResultView,
} from "@/lib/fit/text";
import type { ProductAdvice, SizeAdvice } from "@/lib/fit/types";

const START = { label: PRECISE_START, first: false };

type Shown = { view: ResultView; action: ReactNode };

/**
 * Prikaz preporuke: broj, kroj, ocene (Struk, Butine, Sedište, Dužina), jedna rečenica zašto, drugi
 * broj kad i on odgovara, i stanja NEEDS_MEASUREMENT / NO_FIT / OUT_OF_STOCK. Tekst i odluka šta se
 * vidi dolaze samo iz text.ts. Dok se računa, ostaje prethodni prikaz, bled i bez dodira, pa se
 * kartica ne pomera; isti prostor ima i dok broja nema.
 */
export function FitResult({
  advice,
  fit,
  known,
  pending,
  failed,
  onRetry,
  size = "veliko",
  onOther,
  action,
  onPrecise,
  alternatives = false,
}: {
  /** Završena preporuka, ili null dok je nema. */
  advice: SizeAdvice | ProductAdvice | null;
  /** Kroj za ispis (sirovo ime; komponenta sama zove fitName). */
  fit: string | null;
  known: boolean;
  pending: boolean;
  failed: boolean;
  onRetry: () => void;
  /** „veliko“ za /moj-kroj i stranu modela, „malo“ za naslovnu i vođenu kupovinu. */
  size?: "veliko" | "malo";
  /** Dodir na drugi broj: menja samo želju (uže/komotnije), ne bira broj umesto kupca. */
  onOther?: () => void;
  /** Glavno dugme; komponenta ga ne prikazuje dok je `pending` ili kad nema broja. */
  action?: ReactNode;
  /** „Preciziraj preporuku“: otvara poređenje sa farmerkama. */
  onPrecise?: () => void;
  /** Strana ispod nudi krojeve koji odgovaraju (samo tada NO_FIT sme da ih najavi). */
  alternatives?: boolean;
}) {
  const ask = useFitPart(whatToSet, whatToSet({ height: null, weight: null }));
  const last = useRef<Shown | null>(null);

  const now: Shown | null =
    known && !pending && !failed
      ? { view: advice ? resultView(advice, fit, alternatives) : missingView(fit), action }
      : null;
  if (now) last.current = now;
  if (!known) last.current = null;
  const held = now ?? (known && pending && !failed ? last.current : null);
  const waiting = known && pending && !failed;

  const view = held?.view ?? null;
  const kind = failed && known ? "greska" : view ? view.kind : waiting ? "racuna" : "nepoznato";

  const status = failed && known ? FAILED_TEXT : now ? announce(now.view) : "";
  const lines =
    kind === "greska"
      ? [FAILED_TEXT, FAILED_HELP]
      : kind === "racuna"
        ? [PENDING_TEXT]
        : kind === "nepoznato"
          ? [ask]
          : (view?.lines ?? []);

  const precise = onPrecise && (view ? view.precise : kind === "nepoznato" ? START : null);
  const preciseButton = precise && (
    <Button
      type="button"
      variant={precise.first ? "default" : "outline"}
      className="exit-fit-precise"
      data-first={precise.first || undefined}
      onClick={onPrecise}
    >
      {precise.label}
      {precise.first && <ArrowRight aria-hidden="true" />}
    </Button>
  );
  const rows = view ? view.rows : ZONE_NAMES;

  return (
    <section
      className="exit-fit-result"
      data-size={size}
      data-kind={kind}
      data-pending={waiting || undefined}
      data-ask={precise?.first || undefined}
      // Mesto za dugmad je rezervisano i dok ih nema, da kartica ne poraste kad broj stigne.
      data-go={Number(Boolean(action)) + Number(Boolean(onPrecise))}
      aria-busy={waiting}
      aria-label={RESULT_LABEL}
    >
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
      <div className="exit-fit-result-body" inert={waiting}>
        {kind === "nema-broja" ? (
          // Bez broja nema ni naslova „preporučena veličina“: ostaje kroj i otvorena poruka.
          view?.fit && <p className="exit-fit-result-label">{view.fit}</p>
        ) : (
          <>
            <p className="exit-fit-result-label">{RESULT_LABEL}</p>
            <div className="exit-fit-result-head">
              <strong
                key={view?.number ?? "?"}
                data-two={view?.number?.includes(" ") || undefined}
                aria-hidden={!view || undefined}
              >
                {view?.number ?? "?"}
              </strong>
              <p>
                {view?.fit && <b>{view.fit}</b>}
                {view?.basis && <span>{view.basis}</span>}
              </p>
            </div>
          </>
        )}
        {size === "veliko" && rows && (
          <dl className="exit-fit-result-rows">
            {rows.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="exit-fit-result-why">
          {lines.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {(view?.phone || kind === "greska") && (
            <p>
              {kind !== "greska" && `${ASK_US} `}
              <a href={`tel:${BRAND.phone}`}>{BRAND.phoneLabel}</a>
            </p>
          )}
          {view?.other &&
            (onOther ? (
              <button type="button" className="exit-fit-other" onClick={onOther}>
                {view.other}
              </button>
            ) : (
              <p className="exit-fit-other">{view.other}</p>
            ))}
        </div>
        <div className="exit-fit-result-go">
          {kind === "greska" && (
            <Button type="button" onClick={onRetry}>
              <RotateCw aria-hidden="true" /> {RETRY}
            </Button>
          )}
          {precise?.first && preciseButton}
          {view?.action && held?.action}
          {!precise?.first && preciseButton}
        </div>
      </div>
    </section>
  );
}
