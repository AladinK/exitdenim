// Birač „Pronađi svoj kroj“ (/moj-kroj; vlasnik, 15. 12. 2026): kupac upiše visinu i kilažu, ili
// broj sa etikete farmerki koje mu već stoje, i dobije EXIT broj, krojeve i modele u tom broju.
// Ovde su pravila koja ne zavise od ekrana, da se mogu proveriti testom. Broj po visini i kilaži
// je vlasnikovo javno pravilo (size-calc.ts, fit-advisor.ts); mere krojeva su poslovna tajna i
// ovde ih nema (njih koristi samo server, fit.functions.ts).
import {
  FIT_ADVISOR,
  FIT_STORAGE_KEY,
  lengthBand,
  parseStoredBody,
  type Body,
  type FitAdvice,
} from "./fit-advisor";
import { SIZE_STEPS } from "./size-calc";

export const START_BODY: Body = {
  height: FIT_ADVISOR.height.start,
  weight: FIT_ADVISOR.weight.start,
  tummy: "prosecan",
  thighs: "prosecne",
  pref: "usko",
  waistCm: null,
};

/** Mere koje je kupac već uneo (savetnik na strani modela, birač ili naslovna); samo na uređaju. */
export function readBody(): Body | null {
  try {
    return parseStoredBody(localStorage.getItem(FIT_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function saveBody(body: Body): void {
  try {
    localStorage.setItem(FIT_STORAGE_KEY, JSON.stringify(body));
  } catch {
    /* privatni režim ili pun prostor: bez pamćenja */
  }
}

/** Zašto baš taj kroj, u „ti“ obliku i bez obećanja o dužini koja važi za svakoga. */
const WHY: Record<string, string> = {
  Cropped: "kraća nogavica: ispod 185 cm najbolja dužina",
  "Regular Slim": "više mesta u butini, sužava se ka dnu",
  Relaxed: "ravna nogavica, najviše mesta u butini",
  Slim: "prati liniju noge",
  Bootcut: "uži do kolena, pa se blago širi",
  Flare: "izraženo se širi od kolena",
};

/**
 * Krojevi za birač, redom (najviše 3), od onih koje imamo na stanju. Pravilo brenda: uske
 * krojeve ne guramo, pa prvo idu krojevi sa mestom u butini; Slim je prvi samo kome su butine
 * uže i voli uže. Ispod 185 cm prvi je Cropped (vlasnikovo pravilo o dužini).
 */
export function finderFits(
  body: Pick<Body, "height" | "thighs" | "pref">,
  available: string[],
): FitAdvice[] {
  let order: string[];
  if (body.thighs === "jace") order = ["Regular Slim", "Relaxed", "Bootcut"];
  else if (body.thighs === "uze")
    order =
      body.pref === "usko"
        ? ["Slim", "Regular Slim", "Relaxed"]
        : ["Regular Slim", "Relaxed", "Slim"];
  else
    order =
      body.pref === "usko"
        ? ["Regular Slim", "Relaxed", "Slim"]
        : ["Relaxed", "Regular Slim", "Bootcut"];
  if (lengthBand(body.height) === "cropped") order.unshift("Cropped");
  const have = new Set(available);
  return order
    .filter((fit) => have.has(fit))
    .slice(0, 3)
    .map((fit) => ({ fit, why: WHY[fit] ?? "" }));
}

/** Opis kroja za karticu kroja u biraču (i kad kroj stigne sa servera bez opisa). */
export const fitWhy = (fit: string) => WHY[fit] ?? "";

// ---------------------------------------------------------------------------
// Etiketa farmerki koje kupcu već stoje
// ---------------------------------------------------------------------------

export type LabelSize = {
  /** EXIT broj koji predlažemo. */
  size: string;
  /** Drugi broj koji dolazi u obzir (između dva broja), inače null. */
  alt: string | null;
  note: string | null;
};

const MIN = Number(SIZE_STEPS[0]);
const MAX = Number(SIZE_STEPS[SIZE_STEPS.length - 1]);

/**
 * EXIT broj za broj struka sa etikete (W, u inčima; naši brojevi prate Levi's W). Između dva
 * naša broja važi pravilo iz vodiča: uzmi veći, a u komotnijem kroju može i manji.
 */
export function sizeFromWaist(waist: number): LabelSize | null {
  if (!Number.isFinite(waist) || waist < 26 || waist > 46) return null;
  const w = Math.round(waist);
  if (w < MIN) return { size: SIZE_STEPS[0], alt: null, note: `Najmanji EXIT broj je ${MIN}.` };
  if (w > MAX)
    return {
      size: SIZE_STEPS[SIZE_STEPS.length - 1],
      alt: null,
      note: `Najveći EXIT broj je ${MAX}.`,
    };
  if (SIZE_STEPS.includes(String(w))) return { size: String(w), alt: null, note: null };
  const above = SIZE_STEPS.find((s) => Number(s) > w)!;
  const below = [...SIZE_STEPS].reverse().find((s) => Number(s) < w)!;
  return {
    size: above,
    alt: below,
    note: `Broj ${w} ne šijemo. Uzmite ${above}; u komotnijem kroju može i ${below}.`,
  };
}

/** Evropski broj pantalona (46, 48, 50…) u broj struka W: EU 48 je W32, EU 50 je W34. */
export const waistFromEu = (eu: number) => eu - 16;

/** Kroj sa etikete, kako ga kupac bira u biraču kad nema fotografiju. */
export const LABEL_FIT_CHOICES: { value: string; label: string; fit: string }[] = [
  { value: "slim", label: "Slim / Skinny", fit: "Slim" },
  { value: "taper", label: "Taper", fit: "Regular Slim" },
  { value: "regular", label: "Regular / Straight", fit: "Relaxed" },
  { value: "relaxed", label: "Relaxed / Loose", fit: "Relaxed" },
  { value: "bootcut", label: "Bootcut", fit: "Bootcut" },
];

/**
 * Kroj po etiketi i „testu čučnja“: ako farmerke koje nosi stežu u butini kad čučne ili sedne,
 * sledeći kroj ima više mesta u butini (naš Regular Slim ili Relaxed).
 */
export function fitsFromLabel(
  labelFit: string | null,
  tight: boolean,
  available: string[],
): FitAdvice[] {
  const roomier: Record<string, string[]> = {
    Slim: ["Regular Slim", "Relaxed"],
    "Regular Slim": ["Relaxed", "Regular Slim"],
    Cropped: ["Regular Slim", "Relaxed"],
    Bootcut: ["Relaxed", "Regular Slim"],
    Relaxed: ["Relaxed", "Regular Slim"],
  };
  const same: Record<string, string[]> = {
    Slim: ["Slim", "Regular Slim"],
    "Regular Slim": ["Regular Slim", "Relaxed"],
    Cropped: ["Cropped", "Regular Slim"],
    Bootcut: ["Bootcut", "Regular Slim"],
    Relaxed: ["Relaxed", "Regular Slim"],
  };
  const known = labelFit && same[labelFit] ? labelFit : null;
  const order = !known
    ? tight
      ? ["Regular Slim", "Relaxed"]
      : ["Regular Slim", "Relaxed", "Slim"]
    : tight
      ? roomier[known]
      : same[known];
  const have = new Set(available);
  return order
    .filter((fit, i) => have.has(fit) && order.indexOf(fit) === i)
    .slice(0, 3)
    .map((fit) => ({ fit, why: WHY[fit] ?? "" }));
}
