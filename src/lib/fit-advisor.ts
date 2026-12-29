// Savetnik za broj i kroj na strani modela (vlasnik, 4. 12. 2026): kupac metrom podesi
// visinu, težinu i građu, a savetnik preporuči broj i kroj.
//
// Pravila vlasnika:
// - farmerke su krojene duže (model na fotografijama je visok 195 cm);
// - ispod 185 cm, za savršenu dužinu, prvo se preporučuje Cropped;
// - od 185 do 189 cm odgovaraju svi krojevi, a nogavica je malo duža;
// - od 190 cm odgovaraju svi krojevi.
// Broj po visini i težini je vlasnikovo pravilo iz `size-calc.ts`. Kada vlasnik objavi tačnu
// tabelu mera, ona zamenjuje procenu; do tada savetnik ne navodi centimetre koje nemamo.

import { SIZE_STEPS, sizeAtStep, sizeIndexFor, type Preference } from "./size-calc";

export const FIT_ADVISOR = {
  /** Visina modela na fotografijama farmerki (vlasnik). */
  modelHeight: 195,
  /** Ispod ove visine prvo Cropped (vlasnik, 4. 12. 2026). */
  croppedBelow: 185,
  /** Od ove visine svi krojevi bez napomene o dužini. */
  allFrom: 190,
  height: { min: 150, max: 210, start: 180 },
  weight: { min: 50, max: 140, start: 82 },
  waist: { min: 66, max: 130, start: 86 },
} as const;

export type Tummy = "ravan" | "prosecan" | "izrazen";
export type Thighs = "uze" | "prosecne" | "jace";
export type { Preference };

export type Body = {
  height: number;
  weight: number;
  tummy: Tummy;
  thighs: Thighs;
  pref: Preference;
  /** Obim struka u cm, kad ga kupac zna; tada broj ide po struku. */
  waistCm?: number | null;
};

export const TUMMY: { value: Tummy; label: string }[] = [
  { value: "ravan", label: "Ravan" },
  { value: "prosecan", label: "Prosečan" },
  { value: "izrazen", label: "Izraženiji" },
];
export const THIGHS: { value: Thighs; label: string }[] = [
  { value: "uze", label: "Uže" },
  { value: "prosecne", label: "Prosečne" },
  { value: "jace", label: "Jače" },
];
export const PREFS: { value: Preference; label: string }[] = [
  { value: "usko", label: "Uže" },
  { value: "komotno", label: "Komotnije" },
];

/** Dužina po visini: „cropped“ ispod 185, „duze“ 185–189, „sve“ od 190. */
export type LengthBand = "cropped" | "duze" | "sve";
export function lengthBand(height: number): LengthBand {
  if (height < FIT_ADVISOR.croppedBelow) return "cropped";
  if (height < FIT_ADVISOR.allFrom) return "duze";
  return "sve";
}

/**
 * Broj po obimu struka: Levi's W je obim u inčima (naši brojevi prate Levi's). „Uže“ je najbliži
 * broj, „komotnije“ prvi koji nije uži od struka.
 */
export function stepForWaist(waistCm: number, pref: Preference = "usko") {
  const inches = waistCm / 2.54;
  if (pref === "komotno") {
    const i = SIZE_STEPS.findIndex((s) => Number(s) >= inches - 0.25);
    return i === -1 ? SIZE_STEPS.length - 1 : i;
  }
  let best = 0;
  SIZE_STEPS.forEach((s, i) => {
    const d = Math.abs(Number(s) - inches);
    const bestD = Math.abs(Number(SIZE_STEPS[best]) - inches);
    if (d < bestD || (d === bestD && i > best)) best = i;
  });
  return best;
}

export type SizeAdvice = {
  /** Broj koji preporučujemo i koji ima na stanju (ili null). */
  size: string | null;
  /** Broj po meri, bez obzira na stanje. */
  ideal: string;
  basis: "struk" | "visina";
};

/**
 * Jače noge traže veći broj, u Cropped najviše (vlasnik, 29. 12. 2026: 175 cm, 78 kg, nabijenije
 * noge → Cropped 36 komforno, 34 knap). Tačno po kroju računa server; ovo važi dok on ne odgovori.
 */
const fitKg = (thighs: Thighs, fit?: string) => {
  if (thighs === "jace") return fit === "Cropped" ? 10 : 4;
  // Slim je uži u struku, pa na granici traži broj više.
  return fit === "Slim" ? 2 : 0;
};

export function adviseSize(body: Body, available: string[] = SIZE_STEPS, fit?: string): SizeAdvice {
  const byWaist = body.waistCm != null && body.waistCm > 0;
  const i = byWaist
    ? stepForWaist(body.waistCm!, body.pref)
    : sizeIndexFor(
        body.height,
        body.weight,
        body.pref,
        body.tummy === "izrazen",
        fitKg(body.thighs, fit),
      );
  return {
    size: sizeAtStep(i, available),
    ideal: SIZE_STEPS[i],
    basis: byWaist ? "struk" : "visina",
  };
}

const FIT_WHY: Record<string, string> = {
  Cropped: "najbolja dužina za vašu visinu",
  Slim: "prati liniju noge",
  "Regular Slim": "više mesta u butini, sužava se ka dnu",
  Relaxed: "opušteniji i širi od Regular Slim, ravan do dna",
  Bootcut: "blago se širi od kolena",
  Flare: "izraženo širenje od kolena",
};

/** Krojevi po građi i želji, pre pravila o dužini. */
function fitsByBuild(thighs: Thighs, pref: Preference): string[] {
  if (thighs === "jace") return ["Regular Slim", "Relaxed", "Bootcut"];
  if (thighs === "uze")
    return pref === "usko" ? ["Slim", "Regular Slim"] : ["Regular Slim", "Slim", "Relaxed"];
  return pref === "usko"
    ? ["Slim", "Regular Slim", "Bootcut"]
    : ["Regular Slim", "Relaxed", "Bootcut"];
}

export type FitAdvice = { fit: string; why: string };

/**
 * Krojevi za kupca, redom (najviše 3), samo oni koje imamo (`available`: krojevi farmerki
 * na stanju). Ispod 185 cm Cropped je prvi zbog dužine.
 */
export function adviseFits(
  body: Pick<Body, "height" | "thighs" | "pref">,
  available: string[],
): FitAdvice[] {
  const order = fitsByBuild(body.thighs, body.pref);
  if (lengthBand(body.height) === "cropped") order.unshift("Cropped");
  const have = new Set(available);
  return order
    .filter((f, i) => have.has(f) && order.indexOf(f) === i)
    .slice(0, 3)
    .map((fit) => ({ fit, why: FIT_WHY[fit] ?? "" }));
}

export type Verdict = {
  /** „ok“: model odgovara; „note“: odgovara uz napomenu; „other“: bolji je drugi kroj. */
  tone: "ok" | "note" | "other";
  text: string;
  /** Kroj koji predlažemo umesto ovog (link na stranu kroja). */
  suggest?: string;
};

/** Kako ovaj model stoji kupcu: dužina (pravilo vlasnika) i građa. Samo za farmerke. */
export function verdictFor(
  body: Pick<Body, "height" | "thighs">,
  product: { category?: string | null; fit?: string | null },
  croppedAvailable: boolean,
): Verdict | null {
  if (product.category !== "jeans" || !product.fit) return null;
  const band = lengthBand(body.height);
  if (product.fit === "Cropped") {
    return band === "cropped"
      ? { tone: "ok", text: "Cropped ima najbolju dužinu za vašu visinu." }
      : {
          tone: "note",
          text: "Cropped je namerno kraći: na vašoj visini nogavica će biti iznad članka.",
        };
  }
  if (band === "cropped" && croppedAvailable) {
    return {
      tone: "other",
      text: "Na vašoj visini nogavica ovog kroja biće duža i nabiraće se na cipeli. Ako želite savršenu dužinu, izaberite Cropped.",
      suggest: "Cropped",
    };
  }
  if (body.thighs === "jace" && product.fit === "Slim") {
    return {
      tone: "other",
      text: "Slim je uzak u butini. Za jače butine udobniji je Regular Slim.",
      suggest: "Regular Slim",
    };
  }
  if (band === "cropped") {
    return {
      tone: "note",
      text: "Na vašoj visini nogavica ovog kroja biće duža i nabiraće se na cipeli.",
    };
  }
  if (band === "duze") {
    return {
      tone: "note",
      text: "Odgovara vam. Nogavica je malo duža i blago se nabira na cipeli.",
    };
  }
  return { tone: "ok", text: "Odgovara vam: dužina je krojena za vašu visinu." };
}

/**
 * Za crtež: koliko je nogavica duža (+) ili kraća (−) od noge kupca, u cm, približno.
 * Samo za ilustraciju (nikad se ne ispisuje): pune dužine su krojene za ~192 cm (vlasnik:
 * od 190 cm sve odgovara, model je 195), Cropped za ~176 cm (savršen ispod 185).
 * Unutrašnja dužina noge je oko 45 % visine.
 */
export function hemOffsetForDrawing(height: number, fit?: string | null) {
  const fitsHeight = fit === "Cropped" ? 176 : 192;
  return (fitsHeight - height) * 0.45;
}

/** Sačuvan unos kupca (na uređaju), da savetnik pamti mere sa modela na model. */
export const FIT_STORAGE_KEY = "exit_fit_v1";

/**
 * Zapis za uređaj. `v: 2`: od 29. 12. 2026. polazi se od komotnijeg broja (vlasnik: „uvek preporuči
 * malo komotniji“). U starijim zapisima „uže“ je bilo podrazumevano, ne izbor kupca, pa se ne čita.
 */
export const storeBody = (body: Body) => JSON.stringify({ ...body, v: 2 });

export function parseStoredBody(raw: string | null): Body | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<Body> & { v?: number };
    const h = Number(v.height),
      w = Number(v.weight);
    const { height: H, weight: W, waist: WA } = FIT_ADVISOR;
    if (!(h >= H.min && h <= H.max && w >= W.min && w <= W.max)) return null;
    const waist = v.waistCm == null ? null : Number(v.waistCm);
    return {
      height: Math.round(h),
      weight: Math.round(w),
      tummy: TUMMY.some((t) => t.value === v.tummy) ? (v.tummy as Tummy) : "prosecan",
      thighs: THIGHS.some((t) => t.value === v.thighs) ? (v.thighs as Thighs) : "prosecne",
      pref: v.v === 2 && v.pref === "usko" ? "usko" : "komotno",
      waistCm: waist != null && waist >= WA.min && waist <= WA.max ? Math.round(waist) : null,
    };
  } catch {
    return null;
  }
}
