import { useRouter } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

const MARK = "exitProzor";

/**
 * Dugme (ili potez) „nazad“ na telefonu dok je prozor otvoren: vraća korak ili zatvara prozor, a ne
 * odvodi kupca sa strane. Radi i kad je ovo prva strana posete (dolazak iz oglasa).
 *
 * Prozor doda svoj zapis u istoriju mimo rutera (adresa je ista), a „nazad“ sa tog zapisa presreće
 * pre njega, pa se strana ne učitava ponovo. Kad se prozor zatvori dugmetom, zapis se ukloni.
 * `onBack` vraća `true` ako prozor ostaje otvoren (vraćen je samo korak).
 */
export function useBackButton(open: boolean, onBack: () => boolean) {
  const router = useRouter();
  const latest = useRef(onBack);
  latest.current = onBack;

  useEffect(() => {
    if (!open) return;
    let ours = true;
    const add = () =>
      History.prototype.pushState.call(history, { ...history.state, [MARK]: true }, "");
    const take = (event: Event) => {
      event.stopImmediatePropagation();
      // model-morph.ts beleži svaki „nazad“ za sledeći prelaz strane; ovaj nije bio prelaz.
      void router.startViewTransition(async () => {});
    };
    const onPop = (event: Event) => {
      take(event);
      if (latest.current()) add();
      else ours = false;
    };
    add();
    window.addEventListener("popstate", onPop, true);
    return () => {
      window.removeEventListener("popstate", onPop, true);
      if (!ours || !history.state?.[MARK]) return;
      window.addEventListener("popstate", take, { capture: true, once: true });
      history.back();
    };
  }, [open, router]);
}
