import { useEffect, useState } from "react";
import { Gift } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { STORE_CREDIT, creditDate, dinars } from "@/lib/store-credit";

/** Broji od nule do iznosa (oko 1 s); pod "reduced motion" odmah prikazuje iznos. */
function useCountUp(target: number, ms = 1100) {
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (typeof window === "undefined" || target <= 0) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    let frame = 0;
    const start = performance.now();
    setValue(0);
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return value;
}

/**
 * Store kredit kao poklon (stranica potvrde i stranica novčanika): iznos se "napuni" pred
 * kupcem, ispod piše od kada i do kada važi. Bez lažne hitnosti, samo tačni iznosi i rokovi.
 */
export function CreditGiftCard({
  amount,
  state,
  expiresAt,
  cta = true,
}: {
  amount: number;
  /** "pending": važi od preuzimanja paketa; "ready": može odmah da se troši. */
  state: "pending" | "ready";
  expiresAt?: string | null;
  cta?: boolean;
}) {
  const shown = useCountUp(amount);
  if (!(amount > 0)) return null;
  return (
    <div className="exit-gift" role="status">
      <div className="exit-gift-icon" aria-hidden="true">
        <Gift />
      </div>
      <p className="exit-gift-kicker">
        {state === "pending" ? "Poklon za sledeću kupovinu" : "Vaš kredit"}
      </p>
      <p className="exit-gift-amount tabular-nums" aria-label={dinars(amount)}>
        {dinars(shown)}
      </p>
      <p className="exit-gift-text">
        {state === "pending"
          ? `Upisali smo vam ${dinars(amount)} na račun, kao prave pare. Važe ${STORE_CREDIT.validDays} dana od trenutka kad preuzmete paket i oduzimaju se sami u kasi.`
          : `Troše se kao gotovina na bilo koji model${expiresAt ? `, do ${creditDate(expiresAt)}` : ""}. Na ovom uređaju kasa ih oduzima sama.`}
      </p>
      {cta && state === "ready" && (
        <Link to="/katalog" className="btn-primary exit-gift-cta">
          Izaberi model
        </Link>
      )}
    </div>
  );
}
