import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useEffect, useState } from "react";
import { BodyForm, OtherSize, SizeWhy } from "@/components/finder/measures";
import { Button } from "@/components/ui/button";
import { useFitSizes } from "@/hooks/useFitSizes";
import { ecommerce } from "@/lib/analytics";
import { SIZE_EXCHANGE } from "@/lib/brand";
import type { Body } from "@/lib/fit-advisor";
import { fitName } from "@/lib/fit-names";
import { START_BODY, finderFits, readBody, saveBody } from "@/lib/kroj-finder";

// Birač broja na naslovnoj: visina, težina i butine → broj u kroju koji kupcu prvi preporučujemo.
// Isti račun i isti kroj otvara i /moj-kroj, pa broj na sledećoj strani ostaje isti. Za kupce koji
// retko koriste telefon: krupna dugmad − i +, metar koji se prevlači, i samo jedno dugme dalje.
// Mere ostaju na uređaju.
export function HeroFinder({ from, fits }: { from: number | null; fits: string[] }) {
  const [body, setBody] = useState<Body>(START_BODY);
  /** Kupac je već podesio mere (ovde, u biraču ili u savetniku): tek tada pokazujemo broj. */
  const [known, setKnown] = useState(false);

  useEffect(() => {
    const saved = readBody();
    if (saved) {
      setBody(saved);
      setKnown(true);
    }
  }, []);

  const update = (patch: Partial<Body>) => {
    // Na naslovnoj broj ide po visini i kilaži; ranije upisan obim struka ovde ne važi.
    setBody((prev) => {
      const next = { ...prev, ...patch, waistCm: null };
      saveBody(next);
      return next;
    });
    setKnown(true);
  };

  const fit = finderFits(body, fits)[0]?.fit ?? "Regular Slim";
  const { byFit, pending } = useFitSizes(body, [fit], known);
  const { size, komotno, usko, by } = byFit[fit];
  const price = from ? Math.round(from).toLocaleString("sr-RS") : null;

  return (
    <div className="exit-hero-box">
      <div className="exit-hero-form">
        <BodyForm body={body} update={update} ti tummy={false} />
      </div>
      <div className="exit-hero-answer" data-known={known} aria-live="polite" aria-busy={pending}>
        <p className="exit-hero-result" data-known={known} data-pending={pending || undefined}>
          <span>
            {known ? "Tvoj broj" : "Tvoj broj vidiš ovde"}
            {known && <small>{fitName(fit)} kroj</small>}
          </span>
          <strong key={known ? size : "?"}>{known ? size : "?"}</strong>
        </p>
        {known && (
          <>
            <OtherSize
              komotno={komotno}
              usko={usko}
              pref={body.pref}
              onPref={(pref) => update({ pref })}
              ti
            />
            <SizeWhy body={body} by={by} ti />
          </>
        )}
      </div>
      <Button asChild size="lg" className="exit-hero-go">
        <Link
          to="/moj-kroj"
          hash={known ? "modeli" : undefined}
          onClick={() => ecommerce.cta("find_fit", known ? "hero_size" : "hero")}
        >
          {known ? `Pogledaj farmerke u broju ${size}` : "Pronađi svoj kroj"} <ArrowRight />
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
    </div>
  );
}
