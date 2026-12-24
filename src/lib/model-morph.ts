import type { AnyRouter } from "@tanstack/react-router";

/**
 * Prelaz između strana (vlasnik, 24. 12. 2026: „kartica postaje strana, a nazad vraća nazad“).
 * Fotografija sa kartice raste u fotografiju na strani modela; „nazad“ je vraća u istu karticu,
 * na istom mestu u listi. Ostale strane se samo kratko pretope.
 *
 * Kartica nosi data-model-card="slug" na okviru fotografije, a galerija data-model-photo="slug".
 * Pregledač bez View Transitions i kupac sa isključenim animacijama dobijaju običnu promenu strane.
 */
const NAME = "exit-model";
const PRODUCT = /^\/(?:proizvod|en\/product|de\/produkt)\/([^/]+)\/?$/;

export const slugFromPath = (path: string | undefined) => {
  const slug = path?.match(PRODUCT)?.[1];
  return slug ? decodeURIComponent(slug) : null;
};

type ViewTransition = {
  updateCallbackDone: Promise<void>;
  ready: Promise<void>;
  finished: Promise<void>;
  skipTransition: () => void;
};
type VTDocument = Document & { startViewTransition?: (update: () => Promise<void>) => ViewTransition };

let opened: { slug: string; frame: HTMLElement; image: string | null } | null = null;
let previousPath: string | null = null;
let browserAnimated = false;
let popped = false;
let tapped = false;
const EASE = "cubic-bezier(.32,.72,0,1)";
const MS = 280;
let run = 0;

/** Poziva kartica na klik: pamti baš onu karticu koju je kupac dodirnuo. */
export function rememberCard(slug: string, link: HTMLElement) {
  const frame = link.matches("[data-model-card]") ? link : link.querySelector<HTMLElement>("[data-model-card]");
  if (!frame) return;
  opened = { slug, frame, image: frame.querySelector("img")?.currentSrc || null };
}

/** Fotografija koju je kartica već učitala: stoji u galeriji dok velika ne stigne. */
export const cardImage = (slug: string) => (opened?.slug === slug ? opened.image : null);

/** Da li je ova strana otvorena dodirom na sajtu (ne učitavanjem i ne dugmetom „nazad“). */
export const openedByTap = () => tapped;

/** Strana sa koje je kupac kliknuo na ovu; null posle „nazad“, jer tada nije poslednja u istoriji. */
export const cameFrom = () => previousPath;

const onScreen = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.bottom > 80 && r.top < innerHeight - 40 && r.right > 0 && r.left < innerWidth;
};
const find = (attribute: "card" | "photo", slug: string) =>
  [...document.querySelectorAll<HTMLElement>(`[data-model-${attribute}]`)].find(
    (el) => el.getAttribute(`data-model-${attribute}`) === slug && onScreen(el),
  ) ?? null;

export function installModelMorph(router: AnyRouter) {
  if (typeof window === "undefined") return;
  // Kod strane modela stiže unapred, pa prvi dodir ne čeka preuzimanje.
  const early = () => {
    const route = router.routesByPath["/proizvod/$slug"];
    if (route) void router.loadRouteChunk(route)?.catch(() => {});
  };
  addEventListener("load", () => setTimeout(early, 1200), { once: true });
  // Safari sam animira povlačenje sa ivice ekrana; dva prelaza jedan preko drugog bi treperila.
  addEventListener(
    "popstate",
    (e) => {
      popped = true;
      browserAnimated = Boolean((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition);
    },
    true,
  );

  router.startViewTransition = (update: () => Promise<void>) => {
    const from: string | undefined = router.stores.resolvedLocation.get()?.pathname;
    const to: string = router.latestLocation.pathname;
    const skip = browserAnimated;
    browserAnimated = false;
    const pop = popped;
    popped = false;
    if (!from || from === to) return update();
    previousPath = pop ? null : from;
    tapped = !pop;

    const start = (document as VTDocument).startViewTransition;
    if (!start || skip || matchMedia("(prefers-reduced-motion: reduce)").matches) return update();

    const toSlug = slugFromPath(to);
    const fromSlug = slugFromPath(from);
    const forward = toSlug && opened?.slug === toSlug && opened.frame.isConnected && onScreen(opened.frame);
    const source = forward ? opened!.frame : fromSlug ? find("photo", fromSlug) : null;
    const root = document.documentElement;
    const before = source?.getBoundingClientRect();
    let after: DOMRect | undefined;
    const id = ++run;
    const marked: HTMLElement[] = [];
    const mark = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.setProperty("view-transition-name", NAME);
      marked.push(el);
    };
    const clear = () => marked.splice(0).forEach((el) => el.style.removeProperty("view-transition-name"));

    root.dataset.vt = forward ? "open" : source ? "back" : "";
    mark(source);
    const transition = start.call(document, async () => {
      await update();
      clear();
      // Mesto na strani je u ovom trenutku već vraćeno, pa se traži kartica koja se zaista vidi.
      if (!source) return;
      const target = forward ? find("photo", toSlug) : fromSlug ? find("card", fromSlug) : null;
      mark(target);
      after = target?.getBoundingClientRect();
    });
    transition.ready
      .then(() => {
        // Osigurač: prelaz ne sme da drži stranu duže nego što traje.
        setTimeout(() => id === run && root.dataset.vt !== undefined && transition.skipTransition(), MS + 500);
        if (!before || !after) return;
        // Pomera se samo već nacrtana slika (translate i scale), bez računanja rasporeda u svakom
        // kadru, pa ostaje glatko i dok se strana ispod dovršava.
        const group = "::view-transition-group(exit-model)";
        const at = getComputedStyle(root, group).transform;
        const dx = before.left + before.width / 2 - after.left - after.width / 2;
        const dy = before.top + before.height / 2 - after.top - after.height / 2;
        const scale = before.height / after.height;
        const end = at === "none" ? "" : at;
        root.animate(
          { transform: [`translate(${dx}px, ${dy}px) ${end} scale(${scale})`, `${end} scale(1)`] },
          { duration: MS, easing: EASE, pseudoElement: group },
        );
      })
      .catch(() => {});
    transition.finished
      .catch(() => {})
      .then(() => {
        clear();
        if (id === run) delete root.dataset.vt;
      });
    return transition.updateCallbackDone;
  };
}
