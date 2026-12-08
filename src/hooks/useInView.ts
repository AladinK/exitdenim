import { useEffect, useState, type RefObject } from "react";

/**
 * true dok je element bar delom na ekranu. Koristi se da se lepljivo dugme na dnu telefona
 * pokaže tek kad pravo dugme ode sa ekrana, pa kupac nikad ne vidi dva ista dugmeta.
 * Bez IntersectionObserver-a (ili dok element ne postoji) vraća true.
 */
export function useInView(ref: RefObject<Element | null>, enabled = true): boolean {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, enabled]);
  return inView;
}
