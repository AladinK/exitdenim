import { useLocation, useNavigate } from "@tanstack/react-router";
import { Suspense, lazy, useCallback, useMemo, useState } from "react";
import { useFitAdvice } from "@/hooks/useFit";
import { resolveProduct } from "@/lib/fit/resolve";
import { fitsForHim, noneFits, type AdviceFor } from "@/lib/kroj-finder";

const JeansCompare = lazy(() =>
  import("@/components/fit/JeansCompare").then((m) => ({ default: m.JeansCompare })),
);

/**
 * Preporuka za strane sa spiskovima. Dok se nova računa (`pending`), sve ostaje iz POSLEDNJEG
 * završenog odgovora (zatamnjeno i bez dugmadi koja ga prihvataju), pa spiskovi ne trepere, a broj,
 * objašnjenje i kartice nikad nisu iz dva različita računa. Kad računanje ne uspe, starog broja nema.
 */
export function useSteadyFit(available: readonly string[]) {
  const { profile, update, known, data, failed, retry } = useFitAdvice();
  const [held, setHeld] = useState(data);
  if (data && data !== held) setHeld(data);
  const pending = known && !data && !failed;
  const shown = data ?? (pending ? held : null);

  const fits = useMemo(() => fitsForHim(shown, available), [shown, available]);
  const none = useMemo(() => noneFits(shown), [shown]);
  const adviceFor = useCallback<AdviceFor>(
    (product) => (shown ? resolveProduct(shown, product) : null),
    [shown],
  );
  return { profile, update, known, pending, failed, retry, shown, fits, none, adviceFor };
}
export type SteadyFit = ReturnType<typeof useSteadyFit>;

/** Kroj koji kupac gleda, zapisan uz stavku istorije pregledača (`state`). */
export type KeptFit = { kroj?: string };

/**
 * Izabrani kroj ostaje i kad se mere ili želja promene, i posle „nazad“ sa modela ili osvežavanja.
 * Čim kupac ode na stranu iznova, opet prvi ide kroj koji mu najbolje odgovara.
 */
export function useKeptFit() {
  const navigate = useNavigate();
  const kept = useLocation({ select: (l) => (l.state as KeptFit).kroj ?? null });
  const keep = (kroj: string) => {
    if (kroj === kept) return;
    navigate({
      to: ".",
      search: true,
      hash: true,
      state: (prev) => ({ ...prev, kroj }) as never,
      replace: true,
      resetScroll: false,
      hashScrollIntoView: false,
    });
  };
  return [kept, keep] as const;
}

/** „Preciziraj preporuku“: poređenje sa farmerkama se učita tek kad ga kupac otvori. */
export function usePrecise() {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  return {
    openPrecise: () => {
      setAsked(true);
      setOpen(true);
    },
    precise: asked && (
      <Suspense fallback={null}>
        <JeansCompare open={open} onClose={() => setOpen(false)} />
      </Suspense>
    ),
  };
}
