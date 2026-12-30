import { fitName } from "@/lib/fit-names";
import { RefreshCw } from "lucide-react";
import { CartThumb } from "@/components/CartLine";
import type { BundlePartner } from "@/hooks/useBundlePartners";

const STEP = ["Drugi par", "Treći par"];

/**
 * Predloženi parovi za paket (ispod izbora EXIT DUO / EXIT TRIO): fotografija, naziv, kroj i broj
 * tog modela. Broj stoji izabran samo kad ga znamo baš za taj model; inače ga kupac bira. Kupac može
 * da zameni model („Drugi predlog“) i broj; ništa ne ide u korpu dok ne pritisne dugme.
 */
export function BundlePartners({
  partners,
  canSwap,
  missingId,
  onSwap,
  onSize,
}: {
  partners: BundlePartner[];
  canSwap: boolean;
  /** Model kome još fali broj (posle pokušaja poručivanja), da se polje označi. */
  missingId: string | null;
  onSwap: (slot: number) => void;
  onSize: (partner: BundlePartner["product"], size: string) => void;
}) {
  if (!partners.length) return null;
  return (
    <div className="exit-partners" aria-live="polite">
      <ul className="exit-partners-list">
        {partners.map((p, slot) => {
          const missing = missingId === p.product.id && !p.size;
          return (
            <li key={p.product.id} className="exit-partner">
              <span className="exit-partner-photo">
                <CartThumb src={p.product.image_url} sizes="72px" />
              </span>
              <span className="exit-partner-body">
                <span className="exit-partner-step">{STEP[slot] ?? "Još jedan par"}</span>
                <span className="exit-partner-name">{p.product.name}</span>
                <span className="exit-partner-meta">
                  {p.product.fit && p.product.fit !== "Cargo" && (
                    <span>{fitName(p.product.fit)}</span>
                  )}
                  <label className="exit-partner-size" data-missing={missing || undefined}>
                    <span>Broj</span>
                    <select
                      value={p.size ?? ""}
                      onChange={(e) => onSize(p.product, e.target.value)}
                      aria-label={`Broj za ${p.product.name}`}
                      aria-invalid={missing || undefined}
                    >
                      {!p.size && <option value="">izaberite</option>}
                      {p.sizes.map((s) => (
                        <option key={s.size} value={s.size} disabled={s.inStock === false}>
                          {s.size}
                          {s.inStock === false ? " – nema" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                </span>
              </span>
              {canSwap && (
                <button
                  type="button"
                  className="exit-partner-swap"
                  onClick={() => onSwap(slot)}
                  aria-label={`Drugi predlog umesto modela ${p.product.name}`}
                >
                  <RefreshCw aria-hidden="true" /> Drugi predlog
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="exit-partners-note">
        Predlog prati kroj koji gledaš, a svaki model ima svoj broj. Model i broj možeš da promeniš.
      </p>
    </div>
  );
}
