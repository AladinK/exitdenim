// Savetnik po merama kroja (vlasnik, 15. 12. 2026). SAMO ZA SERVER.
//
// Mere kroja (šabloni) i podešavanja su vlasnikova poslovna tajna: nalaze se samo u bazi
// (private.fit_model, čita ih jedino service role preko get_fit_model) i nikad ne idu u
// repozitorijum, u kod za pregledač, u odgovor kupcu ni u logove. Ovaj fajl sadrži samo
// postupak; brojeve dobija kao argument. Kupac dobija samo broj i opisne ocene
// (struk, sedište, butina, dužina), nikad centimetre.
//
// Postupak:
// 1. Koliko struka (u merama gotovih farmerki) kupcu treba: iz obima struka kad ga zna,
//    inače iz vlasnikovog pravila za visinu i težinu (size-calc.ts), preračunatog na
//    referentni kroj tako da taj kroj daje tačno vlasnikov broj.
// 2. Za svaki kroj: najmanji broj čiji struk to pokriva, ali ne manji od broja u
//    referentnom kroju (uži krojevi ne smeju da guraju manji broj). Zatim ocena sedišta,
//    butine, kolena i dužine prema proceni tela (iz struka, stomaka, butina i visine).
// 3. Krojevi se rangiraju po udobnosti i dužini.
import { fitName } from "@/lib/fit-names";
import {
  SIZE_STEPS,
  boundsFor,
  sizeIndexFor,
  weightAtReference,
  type Preference,
} from "./size-calc";

export type Tummy = "ravan" | "prosecan" | "izrazen";
export type Thighs = "uze" | "prosecne" | "jace";

export type FitBody = {
  height: number;
  weight: number;
  waistCm?: number | null;
  tummy: Tummy;
  thighs: Thighs;
  /** „usko“ je vlasnikov osnovni broj („uže“), „komotno“ malo više mesta. */
  pref: Preference;
};

/** Mere jednog broja (polovine obima, kao u šablonu), u cm. */
export type PatternSize = {
  w: number; // pojas
  h: number; // bokovi
  t: number; // butina
  k: number; // koleno
  hem: number; // porub
  fr: number; // prednja dubina
  br: number; // zadnja dubina
  in: number; // dužina koraka
};

export type Pattern = {
  sizes: Record<string, PatternSize>;
  /** Koliko struka manje ovaj kroj sme da ima od potrebnog (uži krojevi). */
  easeOffset: number;
  /** „cropped“: nogavica je namerno iznad članka. */
  length: "full" | "cropped";
};

type Band = { tight: number; snug: number; comfy: number };

export type FitParams = {
  reference: string;
  stretch: number;
  ease: Record<Preference, number>;
  /** Koliko butina farmerki mora da bude šira od noge (vlasnikov primer za jače noge). */
  thighEase?: Record<Preference, number>;
  hipRatio: Record<Tummy, number>;
  hipThighs: Record<Thighs, number>;
  thighRatio: Record<Thighs, number>;
  kneeRatio: Record<Thighs, number>;
  legRatio: number;
  waistZone: { snug: number; loose: number };
  seatZone: Band;
  thighZone: Band;
  kneeZone: Band;
  lengthZone: { short: number; ok: number; long: number };
  croppedZone: { min: number; max: number };
  riseWeight: number;
  slimPenalty: number;
};

export type FitModel = {
  version: number;
  patterns: Record<string, Pattern>;
  params: FitParams;
};

export type Zone = "tesno" | "pripijeno" | "udobno" | "komotno";
export type WaistZone = "tesan" | "taman" | "malo-komotan" | "sirok";
export type LengthClass =
  "kratko" | "taman" | "malo-duze" | "duze" | "cropped-kratko" | "cropped-taman" | "cropped-duze";

export type FitEvaluation = {
  fit: string;
  /** Broj po meri (može da nema na stanju). */
  ideal: string;
  waist: WaistZone;
  seat: Zone;
  thigh: Zone;
  knee: Zone;
  length: LengthClass;
  /** Dubina (prednja i zadnja) u odnosu na ostale krojeve u istom broju. */
  rise: "visi" | "srednji" | "nizi";
  score: number;
};

/** Upisane dužine nogavice po kroju i broju (iz kataloga; javni podaci). */
export type InseamsByFit = Record<string, Record<string, number>>;

const num = (s: string) => Number(s);
const sortedSizes = (p: Pattern) => Object.keys(p.sizes).sort((a, b) => num(a) - num(b));
const circ = (half: number) => half * 2;

/** Položaj težine unutar koraka vlasnikovog pravila (0 na početku koraka, do 1 na kraju). */
function weightFraction(weight: number, steps: readonly number[]): number {
  const first = steps[0];
  const last = steps[steps.length - 1];
  const bounds = [Math.min(first - 12, weight), ...steps, Math.max(last + 16, weight + 1)];
  for (let i = 0; i < bounds.length - 1; i++) {
    if (weight < bounds[i + 1]) {
      const f = (weight - bounds[i]) / (bounds[i + 1] - bounds[i]);
      return Math.min(0.999, Math.max(0, f));
    }
  }
  return 0.999;
}

/** Struk referentnog kroja za korak (pre prvog koraka: jedan korak manje, procenjeno). */
function referenceWaist(model: FitModel, step: number): number {
  const ref = model.patterns[model.params.reference];
  const at = (i: number) => circ(ref.sizes[SIZE_STEPS[i]].w);
  if (step < 0) return at(0) - (at(1) - at(0));
  return at(Math.min(step, SIZE_STEPS.length - 1));
}

/**
 * Koliko struka gotovih farmerki kupcu treba (cm, obim), merano referentnim krojem.
 * `withPref` false: bez želje „komotnije“ (za procenu tela).
 */
export function waistNeeded(model: FitModel, body: FitBody, withPref = true): number {
  const p = model.params;
  const pref: Preference = withPref ? body.pref : "usko";
  if (body.waistCm && body.waistCm > 0) return body.waistCm + p.ease[pref] - p.stretch;
  const bigTummy = body.tummy === "izrazen";
  const step = sizeIndexFor(body.height, body.weight, pref, bigTummy);
  const kg = weightAtReference(body.height, body.weight, bigTummy);
  const lo = referenceWaist(model, step - 1);
  const hi = referenceWaist(model, step);
  // Između struka prethodnog i ovog broja: referentni kroj daje tačno vlasnikov broj.
  return lo + Math.max(0.01, weightFraction(kg, boundsFor(pref)) * (hi - lo));
}

/** Broj u referentnom kroju; null kad je i najmanji broj dovoljan (tada nema donje granice). */
function referenceSize(model: FitModel, needed: number): string | null {
  const ref = model.patterns[model.params.reference];
  const sizes = sortedSizes(ref);
  if (circ(ref.sizes[sizes[0]].w) >= needed) return null;
  return sizes.find((s) => circ(ref.sizes[s].w) >= needed) ?? sizes[sizes.length - 1];
}

/** Najmanji broj kroja čiji struk pokriva potrebu, ali ne manji od broja u referentnom kroju. */
function sizeFor(model: FitModel, pattern: Pattern, needed: number): string {
  const sizes = sortedSizes(pattern);
  const last = sizes[sizes.length - 1];
  const own = sizes.find((s) => circ(pattern.sizes[s].w) >= needed + pattern.easeOffset) ?? last;
  const floor = referenceSize(model, needed);
  if (!floor || num(own) >= num(floor)) return own;
  return sizes.find((s) => num(s) >= num(floor)) ?? last;
}

/** Procena bokova iz struka, stomaka i butina. */
function bodyHip(model: FitModel, body: FitBody): number {
  const p = model.params;
  const bodyWaist =
    body.waistCm && body.waistCm > 0
      ? body.waistCm
      : waistNeeded(model, body, false) - (p.ease.usko - p.stretch);
  return bodyWaist / p.hipRatio[body.tummy] + p.hipThighs[body.thighs];
}

/** Po čemu je broj određen: „butina“ kad bi broj po struku stezao u nozi. */
export type SizeBy = "struk" | "butina";

/** Broj za kupca u ovom kroju: mora da odgovara i u struku i u butini. */
function sizeAndReason(
  model: FitModel,
  pattern: Pattern,
  body: FitBody,
): { size: string; by: SizeBy } {
  const p = model.params;
  const byWaist = sizeFor(model, pattern, waistNeeded(model, body));
  if (!p.thighEase) return { size: byWaist, by: "struk" };
  const thigh = bodyHip(model, body) * p.thighRatio[body.thighs] + p.thighEase[body.pref];
  const sizes = sortedSizes(pattern);
  const byThigh = sizes.find((s) => circ(pattern.sizes[s].t) >= thigh) ?? sizes[sizes.length - 1];
  return num(byThigh) > num(byWaist)
    ? { size: byThigh, by: "butina" }
    : { size: byWaist, by: "struk" };
}

const sizeForBody = (model: FitModel, pattern: Pattern, body: FitBody): string =>
  sizeAndReason(model, pattern, body).size;

/** Oba broja za kroj: „komotno“ (preporuka) i „usko“ (ko voli uže), i po čemu je preporuka. */
export type SizePair = { komotno: string; usko: string; by: SizeBy };

export function sizePair(model: FitModel, body: FitBody, fit: string): SizePair | null {
  const pattern = model.patterns[fit];
  if (!pattern) return null;
  const roomy = sizeAndReason(model, pattern, { ...body, pref: "komotno" });
  const snug = sizeForBody(model, pattern, { ...body, pref: "usko" });
  return { komotno: roomy.size, usko: snug, by: roomy.by };
}

function zone(ease: number, z: Band): Zone {
  if (ease < z.tight) return "tesno";
  if (ease < z.snug) return "pripijeno";
  if (ease < z.comfy) return "udobno";
  return "komotno";
}

export type EvaluateOptions = {
  /** Ocena u ovom broju umesto u broju po meri (npr. sledeći veći na stanju). */
  size?: string;
  /** Izmerena dužina nogavice ovog modela po broju (vlasnik je upisuje; javan podatak). */
  inseam?: Record<string, number>;
};

/** Ocena jednog kroja za kupca. */
export function evaluate(
  model: FitModel,
  body: FitBody,
  fit: string,
  opts: EvaluateOptions = {},
): FitEvaluation | null {
  const pattern = model.patterns[fit];
  if (!pattern) return null;
  const p = model.params;
  const needed = waistNeeded(model, body);
  const target = needed + pattern.easeOffset;

  const ideal = opts.size ?? sizeForBody(model, pattern, body);
  const m = pattern.sizes[ideal];
  if (!m) return null;

  const waistDiff = circ(m.w) - target;
  const waist: WaistZone =
    waistDiff < 0
      ? "tesan"
      : waistDiff <= p.waistZone.snug
        ? "taman"
        : waistDiff <= p.waistZone.loose
          ? "malo-komotan"
          : "sirok";

  // Procena tela: struk bez želje „komotnije“, pa bokovi, butina i koleno iz građe.
  const hip = bodyHip(model, body);
  const seat = zone(circ(m.h) - hip, p.seatZone);
  const thigh = zone(circ(m.t) - hip * p.thighRatio[body.thighs], p.thighZone);
  const knee = zone(circ(m.k) - hip * p.kneeRatio[body.thighs], p.kneeZone);

  const inseam = opts.inseam?.[ideal] ?? m.in;
  const legDiff = inseam - body.height * p.legRatio;
  let length: LengthClass;
  if (pattern.length === "cropped") {
    length =
      legDiff < p.croppedZone.min
        ? "cropped-kratko"
        : legDiff <= p.croppedZone.max
          ? "cropped-taman"
          : "cropped-duze";
  } else {
    length =
      legDiff < -p.lengthZone.short
        ? "kratko"
        : legDiff <= p.lengthZone.ok
          ? "taman"
          : legDiff <= p.lengthZone.long
            ? "malo-duze"
            : "duze";
  }

  // Ocena: udobnost (sedište, butina, koleno), dužina i struk. Kupcu koji želi komotnije ili
  // ima izraženiji stomak više mesta ne smeta.
  const komotno = body.pref === "komotno";
  const roomOk = komotno || body.tummy === "izrazen";
  const zoneScore = (z: Zone, tight: number, snug: number) =>
    z === "tesno"
      ? tight
      : z === "pripijeno"
        ? komotno
          ? snug * 2
          : snug
        : z === "udobno"
          ? 1.5
          : roomOk
            ? 1
            : 0.5;
  let score = zoneScore(seat, -3, -0.5) + zoneScore(thigh, -4, -1) + zoneScore(knee, -2, -0.5);
  score += {
    kratko: -2,
    taman: 2,
    "malo-duze": 0.5,
    duze: -1.5,
    "cropped-kratko": -1,
    "cropped-taman": 1.5,
    "cropped-duze": 0,
  }[length];
  if (waist === "tesan") score -= 5;
  if (waist === "sirok") score -= 1;
  // Viši struk (dubina) prija uz izraženiji stomak, manje i kad kupac želi komotnije.
  const rises = Object.values(model.patterns)
    .map((pt) => pt.sizes[ideal])
    .filter(Boolean)
    .map((s) => s.fr + s.br);
  const riseDiff = m.fr + m.br - rises.reduce((a, b) => a + b, 0) / Math.max(1, rises.length);
  const rise = riseDiff >= 1.5 ? "visi" : riseDiff <= -1.5 ? "nizi" : "srednji";
  const riseWeight = body.tummy === "izrazen" ? p.riseWeight : komotno ? p.riseWeight / 2 : 0;
  score += riseDiff * riseWeight;
  // Uske krojeve ne guramo (vlasnik): blaga prednost ostalima, osim kupcima užih butina.
  if (fit === "Slim" && body.thighs !== "uze") score -= p.slimPenalty;
  return { fit, ideal, waist, seat, thigh, knee, length, rise, score };
}

/** Najmanji broj na stanju koji nije manji od `size` (null kad nema nijednog). */
export function inStockFrom(
  model: FitModel,
  fit: string,
  size: string,
  available: string[],
): string | null {
  const pattern = model.patterns[fit];
  const sizes = pattern ? sortedSizes(pattern) : [...SIZE_STEPS];
  return sizes.filter((s) => num(s) >= num(size)).find((s) => available.includes(s)) ?? null;
}

/** Pri istoj oceni prednost imaju udobniji krojevi (vlasnik: uske krojeve ne guramo). */
const TIE_ORDER = ["Regular Slim", "Relaxed", "Cropped", "Slim"];
const tieRank = (fit: string) => {
  const i = TIE_ORDER.indexOf(fit);
  return i === -1 ? TIE_ORDER.length : i;
};

/** Krojevi po oceni; za kroj ovog modela koristi već izračunatu ocenu (sa njegovom dužinom). */
export function rankFits(
  model: FitModel,
  body: FitBody,
  fits: string[],
  own?: FitEvaluation,
  inseams: InseamsByFit = {},
): FitEvaluation[] {
  return [...new Set(fits)]
    .map((fit) =>
      own && fit === own.fit ? own : evaluate(model, body, fit, { inseam: inseams[fit] }),
    )
    .filter((e): e is FitEvaluation => Boolean(e))
    .sort((a, b) => b.score - a.score || tieRank(a.fit) - tieRank(b.fit));
}

// ---------------------------------------------------------------------------
// Tekst za kupca (bez centimetara)
// ---------------------------------------------------------------------------
export const ZONE_TEXT = {
  waist: {
    tesan: "tesan",
    taman: "taman",
    "malo-komotan": "malo komotan",
    sirok: "širok, uz kaiš",
  },
  seat: { tesno: "tesno", pripijeno: "pripijeno", udobno: "udobno", komotno: "komotno" },
  thigh: { tesno: "uzano", pripijeno: "pripijeno", udobno: "udobno", komotno: "komotno" },
  length: {
    kratko: "kraća",
    taman: "taman",
    "malo-duze": "malo duža, blago se nabira",
    duze: "duža, nabira se na cipeli",
    "cropped-kratko": "dosta iznad članka",
    "cropped-taman": "do članka, kako je zamišljeno",
    "cropped-duze": "skoro do cipele",
  },
} as const;

/**
 * Kratko zašto, za listu krojeva: butina, ispod kolena (kad se razlikuje), struk i dužina.
 * `onlyGood`: samo ono što kroj preporučuje (za „bolje vam stoji“).
 */
export function whyText(e: FitEvaluation, onlyGood = false): string {
  const thigh = {
    tesno: "uzan u butini",
    pripijeno: "pripijen u butini",
    udobno: "udoban u butini",
    komotno: "komotan u butini",
  }[e.thigh];
  const knee = {
    tesno: "uzak od kolena naniže",
    pripijeno: "uži od kolena naniže",
    udobno: "",
    komotno: "širi od kolena naniže",
  }[e.knee];
  const rise = e.rise === "visi" ? "viši struk" : "";
  const length = {
    kratko: "kraća nogavica",
    taman: "taman dužina",
    "malo-duze": "malo duža nogavica",
    duze: "duža nogavica",
    "cropped-kratko": "dosta iznad članka",
    "cropped-taman": "do članka",
    "cropped-duze": "skoro do cipele",
  }[e.length];
  if (onlyGood) {
    const goodThigh = e.thigh === "udobno" || e.thigh === "komotno" ? thigh : "";
    const goodLength = e.length === "taman" || e.length === "cropped-taman" ? length : "";
    return [goodThigh, knee, rise, goodLength].filter(Boolean).join(", ");
  }
  return [thigh, knee, rise, length].filter(Boolean).join(", ");
}

export type VerdictOut = { tone: "ok" | "note" | "other"; text: string; suggest?: string };

/** Kroj u kome kupcu nigde nije tesno. */
const comfy = (e: FitEvaluation) =>
  e.waist !== "tesan" && e.seat !== "tesno" && e.thigh !== "tesno" && e.knee !== "tesno";

/** Kako ovaj kroj stoji kupcu, uz predlog boljeg kroja kad postoji. */
export function verdictText(own: FitEvaluation, ranked: FitEvaluation[]): VerdictOut {
  const others = ranked.filter((e) => e.fit !== own.fit);
  if (own.waist === "tesan") {
    const roomy = others.find((e) => e.waist !== "tesan");
    return roomy
      ? {
          tone: "other",
          text: `U struku će vam i najveći broj ovog kroja biti tesan. Probajte ${fitName(roomy.fit)}.`,
          suggest: roomy.fit,
        }
      : { tone: "other", text: "U struku će vam i najveći broj ovog kroja biti tesan." };
  }
  const tight =
    own.seat === "tesno"
      ? "u sedištu"
      : own.thigh === "tesno"
        ? "u butini"
        : own.knee === "tesno"
          ? "od kolena naniže"
          : null;
  if (tight) {
    const roomy = others.find(comfy);
    return roomy
      ? {
          tone: "other",
          text: `U ovom kroju biće vam tesno ${tight}. Udobniji je ${fitName(roomy.fit)}.`,
          suggest: roomy.fit,
        }
      : { tone: "note", text: `U ovom kroju biće vam tesno ${tight}; broj veći daje više mesta.` };
  }
  const lengthIssue = {
    duze: "Nogavica će biti duža i nabiraće se na cipeli.",
    kratko: "Nogavica će vam biti kraća.",
    "cropped-kratko": "Na vašoj visini nogavica će biti dosta iznad članka.",
  }[own.length as "duze" | "kratko" | "cropped-kratko"];
  // Cropped u pravoj dužini je naša prva preporuka ispod 185 cm (vlasnik), pa ne šaljemo dalje.
  const best = own.length === "cropped-taman";
  const much = best ? undefined : others.find((e) => comfy(e) && e.score > own.score + 2);
  const why = (e: FitEvaluation) => {
    const text = whyText(e, true);
    return text ? ` (${text})` : "";
  };
  if (much) {
    return lengthIssue
      ? {
          tone: "other",
          text: `${lengthIssue} Bolje vam stoji ${fitName(much.fit)}${why(much)}.`,
          suggest: much.fit,
        }
      : {
          tone: "note",
          text: `Odgovara vam, ali vam ${fitName(much.fit)} bolje stoji${why(much)}.`,
          suggest: much.fit,
        };
  }
  if (own.length === "duze") {
    const shorter = others.find(
      (e) =>
        (e.length === "taman" || e.length === "cropped-taman") &&
        comfy(e) &&
        e.score >= own.score - 0.5,
    );
    if (shorter) {
      return {
        tone: "other",
        text: `${lengthIssue} Ako želite bolju dužinu, izaberite ${fitName(shorter.fit)}.`,
        suggest: shorter.fit,
      };
    }
  }
  const notes: string[] = [];
  if (own.length === "malo-duze") notes.push("nogavica je malo duža i blago se nabira");
  if (own.length === "duze") notes.push("nogavica je duža i nabira se na cipeli");
  if (own.length === "kratko") notes.push("nogavica je kraća");
  if (own.length === "cropped-kratko") notes.push("nogavica je dosta iznad članka");
  if (own.length === "cropped-duze") notes.push("nogavica ide skoro do cipele");
  if (own.waist === "sirok") notes.push("u struku je širi, uz kaiš");
  return notes.length
    ? { tone: "note", text: `Odgovara vam; ${notes.join(", ")}.` }
    : { tone: "ok", text: "Odgovara vam po merama ovog kroja." };
}

// ---------------------------------------------------------------------------
// Odgovor kupcu: samo broj, opisne ocene i krojevi (nikad mere)
// ---------------------------------------------------------------------------
export type AdviceInput = FitBody & {
  /** Kroj ovog modela. */
  fit: string;
  /** Brojevi ovog modela na stanju. */
  sizes: string[];
  /** Krojevi farmerki koje imamo na stanju. */
  fits: string[];
  /** Upisana dužina nogavice ovog modela po broju (javan podatak sa strane modela). */
  inseam?: Record<string, number>;
};

export type AdviceOut =
  | { ok: false }
  | {
      ok: true;
      /** Broj po meri u ovom kroju, broj na stanju i uobičajeni broj (referentni kroj). */
      size: { ideal: string; pick: string | null; usual: string } & SizePair;
      zones: { struk: string; sediste: string; butina: string; duzina: string };
      lengthClass: LengthClass;
      verdict: VerdictOut;
      /** Najviše 3 kroja u kojima kupcu nije tesno, redom; dužina samo kao opis (za crtež). */
      fits: { fit: string; why: string; length: LengthClass }[];
    };

/**
 * Savet za kupca. Dužina nogavice: upisana za ovaj model, pa upisana za druge modele istog
 * kroja (`inseams`, iz kataloga), pa mera iz šablona.
 */
export function advise(model: FitModel, input: AdviceInput, inseams: InseamsByFit = {}): AdviceOut {
  if (!model.patterns[input.fit]) return { ok: false };
  const body: FitBody = {
    height: input.height,
    weight: input.weight,
    waistCm: input.waistCm ?? null,
    tummy: input.tummy,
    thighs: input.thighs,
    pref: input.pref,
  };
  const ownInseam = { ...inseams[input.fit], ...input.inseam };
  const own = evaluate(model, body, input.fit, { inseam: ownInseam });
  if (!own) return { ok: false };
  const pick = inStockFrom(model, input.fit, own.ideal, input.sizes);
  const usual = sizeForBody(model, model.patterns[model.params.reference], body);
  // Opisne ocene važe za broj koji kupac zaista može da uzme.
  const atPick =
    (pick &&
      pick !== own.ideal &&
      evaluate(model, body, input.fit, { size: pick, inseam: ownInseam })) ||
    own;
  const fits = [input.fit, ...input.fits].filter((f) => model.patterns[f]);
  const ranked = rankFits(model, body, fits, own, inseams);
  return {
    ok: true,
    size: { ideal: own.ideal, pick, usual, ...sizePair(model, body, input.fit)! },
    zones: {
      struk: ZONE_TEXT.waist[atPick.waist],
      sediste: ZONE_TEXT.seat[atPick.seat],
      butina: ZONE_TEXT.thigh[atPick.thigh],
      duzina: ZONE_TEXT.length[atPick.length],
    },
    lengthClass: atPick.length,
    verdict: verdictText(own, ranked),
    fits: ranked
      .filter(comfy)
      .slice(0, 3)
      .map((e) => ({ fit: e.fit, why: whyText(e), length: e.length })),
  };
}
