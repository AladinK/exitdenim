// Store kredit (vlasnik, 11.12.2026): 10% od plaćenog iznosa vraća se kupcu kao dinari na
// njegovom računu, važe 30 dana od preuzimanja paketa, a kupac dobija podsetnik pred istek.
// Isto pravilo koriste kasa (prikaz), server (naplata i upis) i e-mailovi.
//
// Kupci nemaju naloge: kredit stoji na "novčaniku" vezanom za broj telefona, a koristi se
// tajnim kodom novčanika (EXIT-XXXX-XXXX). Uređaj sa kog je poručeno pamti kod sam; na
// drugom uređaju kod stiže e-mailom kao link /kredit/<kod>. Samo upisan broj telefona
// nikad ne otkriva stanje (inače bi bilo ko video tuđi kredit).

export const STORE_CREDIT = {
  /** Koliko procenata plaćenog iznosa za robu se vraća kao kredit. */
  pct: 10,
  /** Koliko dana važi kredit, od trenutka kada je paket preuzet. */
  validDays: 30,
  /** Koliko dana pre isteka stiže podsetnik. */
  remindDaysBefore: 3,
} as const;

/** Ključ u localStorage pod kojim uređaj pamti kod novčanika. */
export const CREDIT_STORAGE_KEY = "exit_kredit_v1";

/** Bez slova i cifara koje se lako pobrkaju (0/O, 1/I/L). */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = /^EXIT-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

/** Kod koji je kupac otkucao ili nalepio: velika slova, crtice na mestu, bez razmaka. */
export function normalizeCreditCode(value: string): string | null {
  const raw = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = raw.startsWith("EXIT") ? raw.slice(4) : raw;
  if (body.length !== 8) return null;
  const code = `EXIT-${body.slice(0, 4)}-${body.slice(4)}`;
  return CODE_RE.test(code) ? code : null;
}

/** Novi slučajan kod; `randomInt(n)` vraća ceo broj 0..n-1 (crypto na serveru). */
export function makeCreditCode(randomInt: (n: number) => number): string {
  const pick = () =>
    Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  return `EXIT-${pick()}-${pick()}`;
}

/**
 * Kredit koji kupac zarađuje porudžbinom: procenat od onoga što zaista plaća za robu
 * (posle popusta i posle iskorišćenog kredita; dostava se ne računa), na cele dinare naniže.
 */
export function creditEarned(subtotal: number, discount: number, creditUsed: number): number {
  const paidForGoods = Math.max(0, subtotal - discount - creditUsed);
  return Math.floor((paidForGoods * STORE_CREDIT.pct) / 100);
}

/** Koliko kredita ide na porudžbinu: ceo raspoloživ, ali ne više od iznosa za plaćanje. */
export function creditToApply(balance: number, payable: number): number {
  return Math.max(0, Math.min(Math.floor(balance), Math.floor(payable)));
}

/** "1.078 din" */
export const dinars = (n: number) => `${Math.round(n).toLocaleString("sr-RS")} din`;

const MONTHS_GENITIVE = [
  "januara",
  "februara",
  "marta",
  "aprila",
  "maja",
  "juna",
  "jula",
  "avgusta",
  "septembra",
  "oktobra",
  "novembra",
  "decembra",
];

/** Datum isteka za kupca, po beogradskom vremenu, u obliku za "do …": "10. januara". */
export function creditDate(iso: string | Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "numeric",
    timeZone: "Europe/Belgrade",
  }).formatToParts(new Date(iso));
  const day = Number(parts.find((p) => p.type === "day")?.value ?? 1);
  const month = Number(parts.find((p) => p.type === "month")?.value ?? 1);
  return `${day}. ${MONTHS_GENITIVE[month - 1]}`;
}

/** Adresa stranice novčanika (link iz e-maila). */
export function creditUrl(code: string, base = "https://www.exit.fashion"): string {
  return `${base}/kredit/${encodeURIComponent(code)}`;
}

export type CreditState = {
  code: string;
  balance: number;
  pending: number;
  nextExpiry: string | null;
  nextExpiryAmount: number;
};
