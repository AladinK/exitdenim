// Pravila za prozore koji se sami otvaraju (vlasnik, 1. 1. 2027: „Ubrzaj popape i dodaj još“).
// Svi dele ista pravila, da kupca nikad ne dočekaju dva odjednom: nijedan dok je nešto otvoreno ili
// dok kupac kuca, razmak između dva, najviše tri u poseti i dug odmor pošto ga kupac zatvori.
// Pamti se samo na uređaju kupca. Nijedan se ne otvara dok posetilac ne dodirne stranu, pa ih
// Google i drugi čitači ne vide preko sadržaja, a njihov kod ne usporava otvaranje strane.

export type PromptKind = "popust" | "korpa" | "broj" | "izbor" | "kasa";

/** Najmanji razmak između dva prozora, od zatvaranja prethodnog. */
export const GAP_MS = 30_000;
export const MAX_PER_VISIT = 3;
/** Posle ovolike pauze dolazak je nova poseta. */
export const VISIT_MS = 30 * 60_000;
const HOUR = 3600_000;
/** Koliko se isti prozor ne ponavlja na istom uređaju. Popust ima svoje pravilo (promo.ts). */
const REST_MS: Record<PromptKind, number> = {
  popust: 0,
  korpa: 12 * HOUR,
  broj: 72 * HOUR,
  izbor: 72 * HOUR,
  kasa: 12 * HOUR,
};

export type Visit = { last: number; kinds: PromptKind[] };
export type Seen = Partial<Record<PromptKind, number>>;

export function promptAllowed(kind: PromptKind, visit: Visit, seen: Seen, now: number): boolean {
  if (visit.kinds.includes(kind) || visit.kinds.length >= MAX_PER_VISIT) return false;
  if (now - visit.last < GAP_MS) return false;
  return now - (seen[kind] ?? 0) >= REST_MS[kind];
}

/** Strane na kojima kupac bira i gleda. Korpa, kasa, nalog, partneri i strani jezici nisu tu. */
const LISTS =
  /^\/(katalog|jeans|chino|cargo|moj-kroj|wide-flare|(?!muske-farmerke-|vodic-)[a-z-]*farmerke[a-z-]*)?\/?$/;
export type Place = "model" | "spisak" | null;
export function placeOf(path: string): Place {
  if (/^\/proizvod\/[^/]+\/?$/.test(path)) return "model";
  return LISTS.test(path) ? "spisak" : null;
}

/** Koji prozor pomaže kupcu tamo gde je sada (kad hoće da ode ili se vrati na karticu). */
export function promptFor(s: {
  place: Place;
  inCart: number;
  knowsSize: boolean;
  sawModel: boolean;
}): PromptKind | null {
  if (!s.place) return null;
  if (s.inCart > 0) return "korpa";
  if (s.place === "model") return s.knowsSize ? null : "broj";
  return s.sawModel ? null : "izbor";
}

const VISIT_KEY = "exit_prozori_v1";
const SEEN_KEY = "exit_prozori_vidjeni_v1";
const ACTIVE_KEY = "exit_poslednja_aktivnost_v1";

function read<T>(store: () => Storage, key: string, empty: T): T {
  try {
    return (JSON.parse(store().getItem(key) || "null") as T) ?? empty;
  } catch {
    return empty;
  }
}
function write(store: () => Storage, key: string, value: unknown) {
  try {
    store().setItem(key, JSON.stringify(value));
  } catch {
    /* privatni režim: bez pamćenja */
  }
}
const session = () => window.sessionStorage;
const local = () => window.localStorage;
const readVisit = () => read<Visit>(session, VISIT_KEY, { last: 0, kinds: [] });

export function mayPrompt(kind: PromptKind): boolean {
  return promptAllowed(kind, readVisit(), read<Seen>(local, SEEN_KEY, {}), Date.now());
}
export function markPrompt(kind: PromptKind) {
  const now = Date.now();
  write(session, VISIT_KEY, { last: now, kinds: [...readVisit().kinds, kind] });
  write(local, SEEN_KEY, { ...read<Seen>(local, SEEN_KEY, {}), [kind]: now });
}
/** Zatvoren: razmak do sledećeg teče od ovog trenutka. */
export const closePrompt = () => write(session, VISIT_KEY, { ...readVisit(), last: Date.now() });

/** Da li je kupac bio ovde ranije, a ne u poslednjih pola sata. */
export const isReturnVisit = () => Date.now() - read<number>(local, ACTIVE_KEY, 0) > VISIT_MS;
export const markActive = () => write(local, ACTIVE_KEY, Date.now());

/** Nešto je već otvoreno preko strane, kupac kuca ili je strana u pozadini. */
export function screenBusy(): boolean {
  if (document.visibilityState !== "visible") return true;
  const at = document.activeElement;
  if (at instanceof HTMLInputElement && !/^(checkbox|radio|range|button)$/.test(at.type)) return true;
  if (at instanceof HTMLTextAreaElement || at instanceof HTMLSelectElement) return true;
  return !!document.querySelector(
    '.exit-window, [role="dialog"][data-state="open"], .exit-cart-drawer[aria-hidden="false"]',
  );
}

let engaged = false;
/** Javi kad posetilac prvi put dodirne, skroluje ili pritisne taster. */
export function onEngaged(run: () => void): () => void {
  if (engaged) {
    run();
    return () => {};
  }
  const events = ["pointerdown", "scroll", "keydown"] as const;
  const off = () => events.forEach((e) => window.removeEventListener(e, go));
  const go = () => {
    engaged = true;
    off();
    run();
  };
  events.forEach((e) => window.addEventListener(e, go, { passive: true }));
  return off;
}

/** Računar: pokazivač je izašao kroz vrh prozora, ka kartici ili dugmetu za zatvaranje. */
export function onLeaving(run: () => void): () => void {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return () => {};
  const out = (e: MouseEvent) => {
    if (!e.relatedTarget && e.clientY <= 0) run();
  };
  document.addEventListener("mouseout", out);
  return () => document.removeEventListener("mouseout", out);
}
