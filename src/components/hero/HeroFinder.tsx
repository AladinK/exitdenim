import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";
import { usePrecise, useSteadyFit } from "@/components/finder/useSteadyFit";
import { FitForm } from "@/components/fit/FitForm";
import { FitResult } from "@/components/fit/FitResult";
import { Button } from "@/components/ui/button";
import { ecommerce } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import { otherFeel } from "@/lib/kroj-finder";

// Birač broja na naslovnoj: visina, težina i butine → broj u kroju koji kupcu najbolje odgovara.
// Isti odgovor i isti prvi kroj čita i /moj-kroj, pa broj na sledećoj strani ostaje isti. Za kupce
// koji retko koriste telefon: metar koji se prevlači i samo jedno dugme dalje.
export function HeroFinder({ from, fits: available }: { from: number | null; fits: string[] }) {
  const { profile, update, known, pending, failed, retry, fits, none } = useSteadyFit(available);
  const { openPrecise, precise } = usePrecise();
  // „Voliš uže / komotnije?“ menja broj u kroju koji kupac gleda, a ne kroj. Važi dok ne promeni
  // mere: tada opet ide kroj koji mu najbolje odgovara.
  const body = `${profile.height}|${profile.weight}|${profile.thighs}`;
  const [kept, setKept] = useState<{ fit: string; body: string } | null>(null);
  const best = (kept?.body === body && fits.find((f) => f.fit === kept.fit)) || fits[0] || null;
  /** Jedna mera još odlučuje: kartica tada prvo nudi merenje, a ovo dugme je drugo. */
  const provisional = best?.state === "NEEDS_MEASUREMENT";
  const price = from ? Math.round(from).toLocaleString("sr-RS") : null;

  return (
    <div className="exit-hero-box" data-side={!provisional || undefined}>
      <div className="exit-hero-form">
        <FitForm mode="kratko" />
      </div>
      <FitResult
        size="malo"
        advice={best ?? none}
        fit={best?.fit ?? null}
        known={known}
        pending={pending}
        failed={failed}
        onRetry={retry}
        onOther={
          best?.other
            ? () => {
                setKept({ fit: best.fit, body });
                update({ feel: otherFeel(best.other!) });
              }
            : undefined
        }
        onPrecise={provisional ? openPrecise : undefined}
      />
      <Button
        asChild
        size="lg"
        variant={provisional ? "outline" : "default"}
        className="exit-hero-go"
      >
        <Link
          to="/moj-kroj"
          hash={best ? "modeli" : undefined}
          state={(best && best !== fits[0] ? { kroj: best.fit } : {}) as never}
          onClick={() => ecommerce.cta("find_fit", best ? "hero_size" : "hero")}
        >
          {provisional
            ? "Pogledaj modele"
            : best
              ? "Pogledaj modele za mene"
              : none
                ? "Preciziraj preporuku"
                : "Pronađi svoj kroj"}{" "}
          <ArrowRight />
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
      {precise}
    </div>
  );
}
