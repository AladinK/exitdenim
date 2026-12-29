// Poslednji uspešno učitan katalog, čuvan u memoriji servera.
//
// U normalnom radu se NE koristi: svaki zahtev čita stanje uživo iz baze. Služi samo
// kao rezerva kada baza ne odgovori, da kupci i dalje vide modele umesto prazne
// stranice. Zapamćene adrese slika su potpisane na 7 dana, pa je rok trajanja kraći.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

type Entry<T> = { at: number; value: T };
const store = new Map<string, Entry<unknown>>();

export function rememberSnapshot<T>(key: string, value: T): void {
  store.set(key, { at: Date.now(), value });
}

export function recallSnapshot<T>(key: string): T | undefined {
  const entry = store.get(key) as Entry<T> | undefined;
  if (!entry) return undefined;
  if (Date.now() - entry.at > MAX_AGE_MS) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

// Kopija na CDN-u. Memorija servera je prazna posle svakog hladnog starta, pa je kupac tada, ako
// baza baš u tom trenutku ćuti, video obaveštenje umesto modela (44 puta za 7 dana, 29. 12. 2026).
const SHARED_URL = "https://www.exit.fashion/api/katalog-snimak";
const WARM_EVERY_MS = 10 * 60 * 1000;
let warmedAt = 0;

/** Poslednji katalog sa CDN-a, ili undefined. Nikad ne baca grešku i ne čeka duže od 2 s. */
export async function recallShared<T>(): Promise<T | undefined> {
  try {
    const response = await fetch(SHARED_URL, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) return undefined;
    const { products } = (await response.json()) as { products?: T };
    return Array.isArray(products) && products.length ? products : undefined;
  } catch {
    return undefined;
  }
}

/** Povremeno osveži kopiju na CDN-u, posle odgovora kupcu (waitUntil na Vercel-u). */
export function warmShared(): void {
  if (process.env.VERCEL_ENV !== "production" || Date.now() - warmedAt < WARM_EVERY_MS) return;
  warmedAt = Date.now();
  const holder = (globalThis as Record<symbol, { get?: () => { waitUntil?: (p: Promise<unknown>) => void } }>)[
    Symbol.for("@vercel/request-context")
  ];
  const work = fetch(SHARED_URL, { signal: AbortSignal.timeout(8_000) }).then((r) => r.arrayBuffer()).catch(() => {});
  holder?.get?.()?.waitUntil?.(work);
}

// Osigurač: posle neuspelog čitanja baza se preskače kratko vreme, da svaki sledeći
// posetilac ne čeka na isti istek roka. Posle pauze sledeći zahtev proba ponovo.
// Svaka vrsta podataka ima svoj osigurač, a greška u podešavanju ga ne aktivira.
const COOL_DOWN_MS = 15_000;
const retryAfter = new Map<string, number>();

export class BackendCoolingDownError extends Error {
  constructor() {
    super("baza se preskače dok traje pauza posle ispada");
    this.name = "BackendCoolingDownError";
  }
}

/** Izvršava čitanje iz baze uz osigurač za dati ključ. */
export async function guarded<T>(key: string, read: () => Promise<T>): Promise<T> {
  if (Date.now() < (retryAfter.get(key) ?? 0)) throw new BackendCoolingDownError();
  try {
    const value = await read();
    retryAfter.delete(key);
    return value;
  } catch (error) {
    const misconfigured = error instanceof Error && error.name === "SupabaseConfigError";
    if (!misconfigured) retryAfter.set(key, Date.now() + COOL_DOWN_MS);
    throw error;
  }
}
