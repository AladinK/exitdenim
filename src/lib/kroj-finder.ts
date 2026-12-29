// Birač „Pronađi svoj kroj“ (/moj-kroj; vlasnik, 15. 12. 2026): kupac upiše visinu i težinu i
// dobije EXIT broj, krojeve i modele u tom broju (put preko etikete je izbačen 16. 12.).
// Ovde su pravila koja ne zavise od ekrana, da se mogu proveriti testom. Broj po visini i kilaži
// je vlasnikovo javno pravilo (size-calc.ts, fit-advisor.ts); mere krojeva su poslovna tajna i
// ovde ih nema (njih koristi samo server, fit.functions.ts).
import {
  FIT_ADVISOR,
  FIT_STORAGE_KEY,
  lengthBand,
  parseStoredBody,
  storeBody,
  type Body,
  type FitAdvice,
} from "./fit-advisor";

export const START_BODY: Body = {
  height: FIT_ADVISOR.height.start,
  weight: FIT_ADVISOR.weight.start,
  tummy: "prosecan",
  thighs: "prosecne",
  pref: "komotno",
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
    localStorage.setItem(FIT_STORAGE_KEY, storeBody(body));
  } catch {
    /* privatni režim ili pun prostor: bez pamćenja */
  }
}

/** Zašto baš taj kroj, u „ti“ obliku i bez obećanja o dužini koja važi za svakoga. */
const WHY: Record<string, string> = {
  Cropped: "do članka: ispod 185 cm najbolja dužina",
  "Regular Slim": "više mesta u butini, sužava se ka dnu",
  Relaxed: "opušteniji i širi od Regular Slim, ravan do dna",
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
        : ["Regular Slim", "Relaxed", "Bootcut"];
  if (lengthBand(body.height) === "cropped") order.unshift("Cropped");
  const have = new Set(available);
  return order
    .filter((fit) => have.has(fit))
    .slice(0, 3)
    .map((fit) => ({ fit, why: WHY[fit] ?? "" }));
}

/** Opis kroja za karticu kroja u biraču (i kad kroj stigne sa servera bez opisa). */
export const fitWhy = (fit: string) => WHY[fit] ?? "";

/** Krojevi farmerki koje sada imamo na stanju. */
export function fitsInStock(
  products: {
    category?: string | null;
    active?: boolean | null;
    fit?: string | null;
    stock?: Record<string, number> | null;
  }[],
): string[] {
  const jeans = products.filter(
    (p) =>
      p.category === "jeans" &&
      p.active !== false &&
      Object.values(p.stock ?? {}).some((n) => n > 0),
  );
  return [...new Set(jeans.map((p) => p.fit).filter((fit): fit is string => Boolean(fit)))];
}
