import { Check } from "lucide-react";
import { useEffect } from "react";
import { useCart } from "@/hooks/useCart";
import { setModelPrice } from "@/lib/prompts";

/** Uključen popust na strani modela i cena modela za ponudu (PromptsWindow). */
export function ViewOffer({ price }: { price: number }) {
  const { promo, member } = useCart();
  const pct = member?.pct || promo?.pct;
  useEffect(() => {
    setModelPrice(price);
    return () => setModelPrice(0);
  }, [price]);
  if (!pct) return null;
  return (
    <p className="exit-offer-on" role="status">
      <Check aria-hidden="true" /> Tvoj popust od {pct}% je uključen i računa se u korpi.
    </p>
  );
}
