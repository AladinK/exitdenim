// Pravila za prozore koji se sami otvaraju (vlasnik, 1. 1. 2027: „Ubrzaj popape i dodaj još“,
// 2. 1. 2027: „na skoro svaku stranu“). Svi dele ista pravila, da kupca nikad ne dočekaju dva
// odjednom: nijedan dok je nešto otvoreno ili dok kupac kuca, razmak između dva, najviše četiri u
// poseti i odmor pošto ga kupac zatvori. Pamti se samo na uređaju kupca. Nijedan se ne otvara dok
// posetilac ne dodirne stranu, pa ih Google i drugi čitači ne vide preko sadržaja, a njihov kod ne
// usporava otvaranje strane.

export type PromptKind =
  | "popust"
  | "nalog"
  | "podseti"
  | "korpa"
  | "broj"
  | "izbor"
  | "kasa"
  | "partner"
  | "strani";

/** Najmanji razmak između dva prozora, od zatvaranja prethodnog. */
export const GAP_MS = 20_000;
export const MAX_PER_VISIT = 4;
/** Posle ovolike pauze dolazak je nova poseta, i kad je kartica na telefonu ostala otvorena. */
export const VISIT_MS = 30 * 60_000;
const HOUR = 3600_000;
/** Koliko se isti prozor ne ponavlja na istom uređaju. Odbijen popust ima svoj odmor (promo.ts). */
const REST_MS: Record<PromptKind, number> = {
  popust: 0,
  nalog: 24 * HOUR,
  podseti: 4 * HOUR,
  korpa: 4 * HOUR,
  broj: 24 * HOUR,
  izbor: 24 * HOUR,
  kasa: 4 * HOUR,
  partner: 24 * HOUR,
  strani: 24 * HOUR,
};

export type Visit = { last: number; kinds: PromptKind[] };
export type Seen = Partial<Record<PromptKind, number>>;

export function promptAllowed(kind: PromptKind, visit: Visit, seen: Seen, now: number): boolean {
  const kinds = now - visit.last > VISIT_MS ? [] : visit.kinds;
  // Pomoć na kasi se ne broji u najviše četiri: tu je kupac korak od porudžbine.
  if (kinds.includes(kind) || (kind !== "kasa" && kinds.length >= MAX_PER_VISIT)) return false;
  if (now - visit.last < GAP_MS) return false;
  return now - (seen[kind] ?? 0) >= REST_MS[kind];
}

const LISTS =
  /^\/(katalog|jeans|chino|cargo|moj-kroj|wide-flare|(?!muske-farmerke-|vodic-)[a-z-]*farmerke[a-z-]*)?\/?$/;
const TEXTS =
  /^\/(muske-farmerke-[^/]+|vodic-za-farmerke(\/[^/]+)?|exit-ili-levis|kontakt|proizvodnja)\/?$/;
const FOREIGN =
  /^\/(en|de)(\/(shop|sizes-and-ordering|groessen-und-bestellung|(product|produkt)\/[^/]+))?\/?$/;
/**
 * Gde je kupac. null = bez prozora: kasa i potvrda imaju svoje, a nalog, izbor korak po korak,
 * pravne strane i strane butika (tamo bi popust sa sajta išao protiv partnera) ih nemaju.
 */
export type Place = "model" | "spisak" | "tekst" | "radnje" | "korpa" | "partner" | "strani" | null;
export function placeOf(path: string): Place {
  if (/^\/proizvod\/[^/]+\/?$/.test(path)) return "model";
  if (/^\/korpa\/?$/.test(path)) return "korpa";
  if (/^\/prodajna-mesta\/?$/.test(path)) return "radnje";
  if (/^\/(postani-partner|private-label)\/?$/.test(path)) return "partner";
  if (FOREIGN.test(path)) return "strani";
  if (TEXTS.test(path)) return "tekst";
  return LISTS.test(path) ? "spisak" : null;
}

export type Shopper = {
  place: Place;
  inCart: number;
  /** Popust je već uključen na ovom uređaju, ili prijavljenom kupcu važi 20% uz nalog. */
  hasPromo: boolean;
  /** Niko nije prijavljen, pa se može ponuditi 20% uz nalog. */
  guest: boolean;
  /** Popust se sme ponuditi: nije nedavno odbijen i korpa nema povoljniji paket. */
  canOffer: boolean;
  knowsSize: boolean;
  sawModel: boolean;
};
/** Prozor i posle koliko sekundi gledanja se otvara. */
export type Candidate = [kind: PromptKind, after: number];

/** Prozori koji kupcu imaju smisla tu gde je sada, po redu. */
export function candidates(s: Shopper): Candidate[] {
  const { place } = s;
  if (!place) return [];
  if (place === "partner") return [["partner", 15]];
  if (place === "strani") return [["strani", 15]];
  if (place === "radnje") return [["izbor", 15]];
  const offer: Candidate[] =
    !s.hasPromo && s.canOffer ? [["popust", place === "model" || place === "korpa" ? 6 : 8]] : [];
  const account: Candidate[] = s.guest ? [["nalog", 25]] : [];
  // U korpi se prvo vidi koliko manje plaća uz nalog, a na ostalim stranama da korpa čeka.
  if (s.inCart > 0) {
    if (place === "korpa") return [...offer, ...account, ["korpa", 40]];
    return [...offer, ["korpa", 40], ...(s.guest ? ([["nalog", 60]] as Candidate[]) : [])];
  }
  const more: Candidate[] = [];
  if (place === "model" && !s.knowsSize) more.push(["broj", 20]);
  if (place !== "model" && place !== "korpa" && !s.sawModel) more.push(["izbor", 20]);
  more.push(...account);
  if (s.hasPromo) more.push(["podseti", 30]);
  return [...offer, ...more];
}

/** Cena modela na otvorenoj strani, da popust kaže tačno koliko se štedi. 0 = nije strana modela. */
let modelPrice = 0;
export const setModelPrice = (price: number) => {
  modelPrice = price > 0 ? price : 0;
};
export const currentModelPrice = () => modelPrice;

const VISIT_KEY = "exit_prozori_v2";
const SEEN_KEY = "exit_prozori_vidjeni_v2";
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
  const visit = readVisit();
  const kinds = now - visit.last > VISIT_MS ? [] : visit.kinds;
  write(session, VISIT_KEY, { last: now, kinds: [...kinds, kind] });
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
/** Javi kad posetilac prvi put dodirne, pomeri miša, skroluje ili pritisne taster. */
export function onEngaged(run: () => void): () => void {
  if (engaged) {
    run();
    return () => {};
  }
  const events = ["pointerdown", "pointermove", "scroll", "keydown"] as const;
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
