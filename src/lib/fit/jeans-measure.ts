// Merenje farmerki koje kupac već ima: koraci, uputstva i provere unosa. Sve mere su RAVNO, na
// stolu. Nikad se ne udvostručuju i ne prikazuju kao obim tela (vlasnikov nalog, 29. 12. 2026).
import { showNumber } from "@/lib/tape";
import { FIT_INPUT, type RefJeans } from "./types";

export type JeansPart = keyof RefJeans;
export type JeansDraft = Record<JeansPart, number | null>;
export const EMPTY_JEANS: JeansDraft = { waist: null, thigh: null, inseam: null, hip: null };

export type JeansStep = {
  part: JeansPart;
  label: string;
  /** Vlasnikove rečenice, od reči do reči (kukove on nije napisao). */
  how: string;
  /** Uz naziv mere, uvek na vidiku: ravno na stolu, nikad oko tela. */
  note: string;
  /** Opis crteža za čitač ekrana. */
  drawing: string;
  limits: { min: number; max: number; start: number };
};

export const JEANS_STEPS: readonly JeansStep[] = [
  {
    part: "waist",
    label: "Širina pojasa",
    how: "Zakopčaj farmerke, položi ih na ravnu površinu i izmeri pojas od jednog do drugog kraja bez rastezanja.",
    note: "na stolu, ne obim tela",
    drawing:
      "Crtež: zakopčane farmerke na stolu, metar ide preko pojasa od jednog do drugog kraja.",
    limits: FIT_INPUT.refWaist,
  },
  {
    part: "thigh",
    label: "Širina butine",
    how: "Izmeri širinu nogavice 2 cm ispod prepona.",
    note: "na stolu, ne obim noge",
    drawing:
      "Crtež: metar ide preko jedne nogavice, od unutrašnjeg do spoljnog šava, 2 cm ispod prepona.",
    limits: FIT_INPUT.refThigh,
  },
  {
    part: "inseam",
    label: "Dužina nogavice",
    how: "Izmeri unutrašnji šav od prepona do kraja nogavice.",
    note: "po unutrašnjem šavu",
    drawing: "Crtež: metar ide unutrašnjim šavom, od prepona do kraja nogavice.",
    limits: FIT_INPUT.refInseam,
  },
  {
    part: "hip",
    label: "Širina u kukovima",
    how: "Izmeri širinu od jednog do drugog bočnog šava, na najširem delu sedišta.",
    note: "na stolu, ne obim tela",
    drawing:
      "Crtež: metar ide preko farmerki od jednog do drugog bočnog šava, na najširem delu sedišta.",
    limits: FIT_INPUT.refHip,
  },
];

/** Koraci bez kojih poređenje nije potpuno; kukovi su dodatak. */
export const REQUIRED: readonly JeansPart[] = ["waist", "thigh", "inseam"];

export function complete(d: JeansDraft): RefJeans | null {
  const { waist, thigh, inseam, hip } = d;
  return waist === null || thigh === null || inseam === null ? null : { waist, thigh, inseam, hip };
}

/** Ukucan broj van granica: kaži šta je verovatno pomešano, ne samo da ne može. */
export function outOfRange(part: JeansPart, typed: number): string {
  const { limits } = JEANS_STEPS.find((s) => s.part === part)!;
  const range = `Može od ${limits.min} do ${limits.max} cm.`;
  if (typed > limits.max) {
    if (part === "inseam") return `${range} Meri samo unutrašnji šav, od prepona, ne od pojasa.`;
    return part === "thigh"
      ? `${range} Ovo je širina jedne nogavice na stolu, ne obim oko noge.`
      : `${range} Ovo je širina na stolu, ne obim oko tela.`;
  }
  if (part === "inseam") return `${range} Meri do samog kraja nogavice.`;
  return `${range} Upiši centimetre sa metra, ne broj sa etikete.`;
}

/**
 * Mera je u granicama, ali se ne slaže sa ostalima. Samo upozorenje: kupac može da nastavi, jer
 * nekome su farmerke zaista neobične. Odnosi su opšti za muške pantalone, ne mere naših krojeva.
 */
export function doubt(part: JeansPart, d: JeansDraft): string | null {
  const { waist, thigh, hip } = d;
  if (part === "waist" && waist !== null && waist <= 36)
    return `${showNumber(waist)} cm je malo za pojas. Upiši centimetre sa metra, ne broj sa etikete.`;
  if (part === "thigh" && thigh !== null && waist !== null) {
    if (thigh >= waist)
      return "Jedna nogavica je retko široka kao ceo pojas. Izmeri samo jednu, 2 cm ispod prepona.";
    if (thigh < waist * 0.52)
      return "Ovo je malo u odnosu na pojas. Meri odmah ispod prepona, ne kod kolena.";
  }
  if (part === "hip" && hip !== null && waist !== null && hip <= waist)
    return "Kukovi su obično širi od pojasa. Izmeri na najširem delu sedišta.";
  return null;
}

/** Potvrda jednim dodirom, kad je mera baš tamo gde metar stoji. */
export const confirmJeans = (cm: number) => `Izmerio sam tačno ${showNumber(cm)} cm`;
