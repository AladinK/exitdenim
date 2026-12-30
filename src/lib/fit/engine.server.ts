// Motor za preporuku broja, verzija 2 (vlasnikov nalog, 29. 12. 2026). SAMO ZA SERVER.
//
// Jedini račun broja na sajtu. Mere krojeva i kalibracija su vlasnikova poslovna tajna: stižu kao
// argument iz baze (data.server.ts), nikad nisu u repozitorijumu, a u odgovoru nema centimetara.
//
// Redosled:
// 1. Šta znamo o kupcu, od najjačeg dokaza: farmerke koje je izmerio, EXIT par koji mu odgovara,
//    obim struka, broj koji najčešće nosi, pa tek onda visina i težina.
// 2. Pojas bira kandidate. Butina i sedište ih samo proveravaju: broj koji fizički ne može da
//    stane, ili je u pojasu preširok, ispada. Jače noge zato vode ka kroju sa više mesta, ne ka
//    pojasu koji je dva broja širi.
// 3. Među mogućim brojevima bira se onaj čiji je pojas najbliži želji kupca; manjak mesta u butini
//    se meri zajedno sa viškom u pojasu, pa ni milimetar ne može da pomeri broj za 5 cm.
// 4. Dužina utiče samo na redosled krojeva, nikad na broj.
// Šta nije izmereno ne izmišlja se: model bez mera dobija „nema-mera“, a preporuka po merama koje
// nisu proverene na gotovom komadu je uvek procena (ESTIMATE).
import { SIZE_STEPS } from "@/lib/size-steps";
import type {
  Basis,
  Feel,
  FitAdviceResponse,
  FitProfile,
  FitState,
  LengthZone,
  NoFitReason,
  Reason,
  RoomZone,
  SizeAdvice,
  Thighs,
  Tummy,
  WaistZone,
} from "./types";

export const ENGINE_VERSION = "2.0";

/** Jedan broj gotovih farmerki, obimi u cm (dvostruka ravna širina). */
export type Garment = {
  waist: number;
  hip: number | null;
  thigh: number;
  frontRise: number | null;
  backRise: number | null;
  inseam: number | null;
  verified: boolean;
};

export type FitProduct = {
  id: string;
  /** Kroj farmerki; `null` za modele koji se ne porede sa farmerkama (chino, cargo). */
  fit: string | null;
  sizes: Record<string, Garment>;
};

type PerFeel = Record<Feel, number>;

/** Kalibracija iz baze (private.fit_model, ključ „v2“). Imena bez vrednosti. */
export type Calibration = {
  version: string;
  /**
   * Struk po težini na polaznoj visini, kroz vlasnikov primer i njegovu tabelu težina: ispod
   * primera kilogram menja struk manje (`light`), iznad više (`heavy`).
   */
  weight: {
    height: number;
    at: number;
    waist: number;
    light: number;
    heavy: number;
    tummyKg: number;
  };
  /** Koliko je pojas gotovih farmerki veći od struka: najmanje, po želji kupca i najviše. */
  waist: PerFeel & { min: number; max: number; zones: [number, number, number] };
  /** Isto za butinu. */
  thigh: PerFeel & { min: number; zones: [number, number] };
  seat: { min: number; zones: [number, number] };
  /** Uz proveren uzor (farmerke, par, uobičajen broj) želja „uže/komotnije“ znači malo. */
  referenceFeel: PerFeel;
  hipRatio: Record<Tummy, number>;
  thighRatio: Record<Thighs, number>;
  /** Cena manjka pojasa i butine u odnosu na višak pojasa, i koliko je blizu „između dva broja“. */
  cost: { under: number; thigh: number; between: number; edge: number };
  /** Kad se uobičajen broj i kilaža raziđu više od ovoga, tražimo jednu meru. */
  conflict: number;
  /** Isto za izmeren struk. */
  conflictWaist: number;
  length: {
    legRatio: number;
    habit: number;
    zones: [number, number, number, number];
    penalty: Record<Exclude<LengthZone, "nepoznato">, number>;
    perCm: number;
    wish: number;
  };
  rank: {
    waist: number;
    thigh: number;
    order: Record<string, number>;
    slim: number;
    rise: number;
    strong: number;
    unsure: number;
    raised: number;
  };
  /** Koliko je kroj namerno uži u pojasu od osnovnog. */
  offset: Record<string, number>;
  /** Kroj po kome se čita „broj koji najčešće nosim“. */
  reference: string;
};

export type FitData = {
  measurements: number;
  calibration: Calibration;
  patterns: Record<string, Record<string, Garment>>;
  /** Osnovni kroj, svi brojevi: po njemu se čita „broj koji najčešće nosim“. */
  reference: Record<string, Garment>;
  products: FitProduct[];
};

/** Procena kupca u jedinicama tela (cm obima). */
export type Need = {
  basis: Basis;
  conflict: boolean;
  waist: number;
  hip: number | null;
  thigh: number;
  /** Butina je izmerena (na farmerkama koje nosi), a ne procenjena iz građe. */
  thighMeasured: boolean;
  /** Pojas je izmeren: na kupcu, na njegovim farmerkama ili na proverenom paru koji nosi. */
  sure: boolean;
  /** Želja kupca, ili polazna za ovu vrstu podatka. */
  feel: Feel;
  /** Pojas i butina gotovih farmerki kojima ciljamo, u odnosu na telo. */
  waistEase: number;
  thighEase: number;
  /** Unutrašnja dužina koja stiže do patike. */
  leg: number | null;
};

const byNumber = (a: string, b: string) => Number(a) - Number(b);

/** Struk iz visine i težine. Glatko: centimetar ili kilogram ga pomera za milimetre. */
export function waistFromWeight(c: Calibration, height: number, weight: number, tummy: Tummy) {
  const w = c.weight;
  const kg = (weight * w.height) / height + (tummy === "izrazen" ? w.tummyKg : 0);
  return w.waist + (kg - w.at) * (kg < w.at ? w.light : w.heavy);
}

function wornGarment(data: FitData, p: FitProfile): Garment | null {
  if (!p.worn) return null;
  const { productId, fit, size } = p.worn;
  return (
    data.products.find((x) => x.id === productId)?.sizes[size] ?? data.patterns[fit]?.[size] ?? null
  );
}

/** Šta kupcu treba. `null` kad nema dovoljno podataka. */
export function needOf(data: FitData, p: FitProfile): Need | null {
  const c = data.calibration;
  const tummy = p.tummy ?? "prosecan";
  const byWeight = p.height && p.weight ? waistFromWeight(c, p.height, p.weight, tummy) : null;
  const usual = p.usual ? data.reference[p.usual] : undefined;
  const worn = wornGarment(data, p);

  let basis: Basis;
  let waist: number;
  if (p.ref) {
    basis = "farmerke";
    waist = p.ref.waist * 2 - c.waist.taman;
  } else if (worn) {
    basis = "potvrdjen-par";
    waist = worn.waist - c.waist.taman;
  } else if (p.waistCm) {
    basis = "struk";
    waist = p.waistCm;
  } else if (usual) {
    basis = "uobicajen-broj";
    waist = usual.waist - c.waist.taman;
  } else if (byWeight !== null) {
    basis = "visina-tezina";
    waist = byWeight;
  } else return null;

  // Noga se procenjuje iz visine i težine, a obim struka je NE podebljava (ranija greška). Bez
  // visine i težine ostaje struk.
  const conflict =
    byWeight !== null &&
    // Izmeren struk vredi više od kilaže, pa tek velika razlika znači da je metar pogrešno pročitan.
    ((basis === "uobicajen-broj" && Math.abs(byWeight - waist) > c.conflict) ||
      (basis === "struk" && Math.abs(byWeight - waist) > c.conflictWaist));
  const hipEstimate = ((conflict ? null : byWeight) ?? waist) / c.hipRatio[tummy];
  const byBuild = hipEstimate * c.thighRatio[p.thighs ?? "prosecne"];
  const known = p.ref ? p.ref.thigh * 2 : worn ? worn.thigh : null;
  const thigh = known !== null ? known - c.thigh.taman : byBuild;
  // Uz farmerke koje mu već stoje sedište se čita sa njih. Ako ga nije izmerio, ne proverava se:
  // procena iz kilaže ne sme da pobije izmeren par.
  const seat = p.ref ? p.ref.hip && p.ref.hip * 2 : worn ? worn.hip : null;
  const hip = p.ref || worn ? seat && seat - c.seat.zones[0] : hipEstimate;

  // Bez izbora: po visini i težini malo komotnije (vlasnikovo pravilo, jer je to procena), po
  // izmerenom struku taman. Uzor koji kupcu već dobro stoji taj prostor već ima.
  const model = basis !== "struk" && basis !== "visina-tezina";
  const feel: Feel = p.feel ?? (basis === "visina-tezina" ? "komotno" : "taman");
  const waistEase = model ? c.waist.taman + c.referenceFeel[feel] : c.waist[feel];
  const thighEase = known !== null ? c.thigh.taman - 1 : c.thigh[feel];

  const shift = { predugacke: -c.length.habit, taman: 0, kratke: c.length.habit }[
    p.lengthHabit ?? "taman"
  ];
  const leg = p.ref ? p.ref.inseam + shift : p.height ? p.height * c.length.legRatio + shift : null;

  return {
    basis,
    conflict,
    feel,
    waist,
    hip,
    thigh,
    thighMeasured: known !== null,
    sure: basis === "farmerke" || basis === "struk" || (!p.ref && worn?.verified === true),
    waistEase,
    thighEase,
    leg,
  };
}

export type Candidate = {
  size: string;
  garment: Garment;
  /** Višak pojasa, butine i sedišta nad telom. */
  waist: number;
  thigh: number;
  seat: number | null;
  /** Zašto fizički ne može; `null` kad može. */
  blocked: Exclude<NoFitReason, "nema-mera"> | null;
  cost: number;
  /** Cena samo po pojasu: koji bi broj bio da butine nisu razlog. */
  waistCost: number;
};

/** Svi brojevi jednog modela: šta fizički može i koliko je daleko od želje kupca. */
export function candidates(c: Calibration, need: Need, product: FitProduct): Candidate[] {
  const offset = (product.fit && c.offset[product.fit]) || 0;
  return Object.keys(product.sizes)
    .sort(byNumber)
    .map((size) => {
      const garment = product.sizes[size];
      const waist = garment.waist - need.waist;
      const thigh = garment.thigh - need.thigh;
      const seat = garment.hip === null || need.hip === null ? null : garment.hip - need.hip;
      const blocked =
        waist < c.waist.min + Math.min(0, offset)
          ? ("pojas-tesan" as const)
          : waist > c.waist.max
            ? ("pojas-sirok" as const)
            : thigh < c.thigh.min
              ? ("butina-tesna" as const)
              : seat !== null && seat < c.seat.min
                ? ("sediste-tesno" as const)
                : null;
      const over = waist - (need.waistEase + offset);
      // Uzak pojas i uska butina su ista nevolja (premali broj), pa se ne sabiraju; višak pojasa je
      // druga cena, plaća se da bi noga stala.
      const short = Math.max(0, need.thighEase - thigh) * c.cost.thigh;
      const cost = over < 0 ? Math.max(-over * c.cost.under, short) : over + short;
      const waistCost = over < 0 ? -over * c.cost.under : over;
      return { size, garment, waist, thigh, seat, blocked, cost, waistCost };
    });
}

const zone3 = (v: number, [a, b]: [number, number]): RoomZone =>
  v < a ? "pripijeno" : v < b ? "dovoljno" : "komotno";

function waistZone(v: number, [a, b, d]: [number, number, number]): WaistZone {
  return v < a ? "pripijen" : v < b ? "taman" : v < d ? "malo-komotan" : "komotan";
}

/** Koliko je nogavica duža od dužine do patike; `null` kad ne znamo. */
const legDiff = (need: Need, g: Garment) =>
  need.leg === null || g.inseam === null ? null : g.inseam - need.leg;

function lengthZone(c: Calibration, d: number | null): LengthZone {
  if (d === null) return "nepoznato";
  const [a, b, e, f] = c.length.zones;
  return d < a
    ? "iznad-clanka"
    : d < b
      ? "do-clanka"
      : d <= e
        ? "do-patike"
        : d <= f
          ? "preko-patike"
          : "nabira-se";
}

const NONE: Pick<SizeAdvice, "size" | "other" | "between" | "zones" | "reasons"> = {
  size: null,
  other: null,
  between: null,
  zones: null,
  reasons: [],
};

/**
 * Bira broj: najniža cena među mogućima. `rival` je drugi broj kad je kupac toliko blizu granice
 * da bi ga centimetar ili kilogram prebacio na njega. `beyond`: jedini mogući broj je iznad granice
 * koju pojas dozvoljava, zbog PROCENJENIH nogu; kaže se samo kao privremen, uz traženu meru.
 */
function pick(c: Calibration, need: Need, product: FitProduct) {
  const all = candidates(c, need, product);
  if (!all.length) return { all, chosen: null, rival: null, beyond: false };
  // Procenjena butina („jače“) sme da pomeri broj najviše za jedan u odnosu na pojas. Ako ni to
  // nije dovoljno, rešenje je kroj sa više mesta, a ne još širi pojas.
  const free = all.filter((x) => !x.blocked);
  const byWaist = all.reduce((best, x) => (x.waistCost < best.waistCost ? x : best));
  const base = all.indexOf(byWaist);
  const nearBase = (i: number) =>
    all[i] !== undefined && all[i].waistCost - byWaist.waistCost < c.cost.edge;
  let edge: Candidate | null = null;
  if (!need.thighMeasured) {
    const next = all[base + 2];
    if (next && !next.blocked && nearBase(base + 1)) edge = next;
    for (const x of all.slice(base + 2)) x.blocked ??= "pojas-sirok";
  }
  const possible = free.filter((x) => !x.blocked);
  if (!possible.length) {
    // Prvi broj koji zaista može, makar i preko granice za butine: „nema broja“ se kaže samo kad ga
    // stvarno nema (inače kupac za kilogram više dobije broj, a za sadašnju težinu ništa).
    const next = free[0] ?? null;
    return { all, chosen: next, rival: null, beyond: next !== null };
  }
  const chosen = possible.reduce((best, x) => (x.cost < best.cost ? x : best));
  const at = all.indexOf(chosen);
  const close = possible
    .filter((x) => Math.abs(all.indexOf(x) - at) === 1)
    .sort((a, b) => a.cost - b.cost)[0];
  let rival: Candidate | null = close && close.cost - chosen.cost < c.cost.between ? close : null;
  // Broj po pojasu je i sam na granici: gornja granica za butine bi se pomerila zajedno sa njim.
  if (!rival && edge && at === base + 1 && edge.cost < chosen.cost) rival = edge;
  if (!rival && !need.thighMeasured && at === base + 1 && nearBase(base - 1)) {
    const lower = all[at - 1];
    if (lower && !lower.blocked) rival = lower;
  }
  return { all, chosen, rival, beyond: false };
}

/** Preporuka za jedan model, i izabrani kandidat za redosled krojeva. */
export function adviseProduct(
  data: FitData,
  profile: FitProfile,
  need: Need,
  product: FitProduct,
): { advice: SizeAdvice; chosen: Candidate | null } {
  const c = data.calibration;
  const { all, chosen, rival, beyond } = pick(c, need, product);
  if (!all.length)
    return {
      advice: { ...NONE, state: "ESTIMATE", noFit: "nema-mera", verified: false },
      chosen: null,
    };
  if (!chosen) {
    const why = new Set(all.map((x) => x.blocked));
    const noFit: NoFitReason = why.has("butina-tesna")
      ? "butina-tesna"
      : why.has("sediste-tesno")
        ? "sediste-tesno"
        : !why.has("pojas-sirok")
          ? "pojas-tesan"
          : !why.has("pojas-tesan")
            ? "pojas-sirok"
            : "broj-ne-postoji";
    return {
      advice: {
        ...NONE,
        state: "NO_FIT",
        noFit,
        verified: all.every((x) => x.garment.verified),
      },
      chosen: null,
    };
  }
  const at = all.indexOf(chosen);
  const smaller = all[at - 1];
  const bigger = all[at + 1];
  const { feel } = need;

  // Drugi broj nudimo samo kad bi ga motor i sam izabrao za želju „uže“ ili „komotnije“: dugme
  // tako uvek vodi baš na broj koji na njemu piše, i taj broj fizički odgovara.
  const wished = (want: Feel, x: Candidate | undefined) => {
    if (!x || x.blocked || feel === want) return null;
    const other = needOf(data, { ...profile, feel: want });
    return other && pick(c, other, product).chosen?.size === x.size ? x : null;
  };
  const less = wished("uze", smaller);
  const more =
    bigger && waistZone(bigger.waist, c.waist.zones) !== "komotan"
      ? wished("komotno", bigger)
      : null;
  const second = less && more ? (less.cost <= more.cost ? less : more) : (less ?? more);

  // „Između dva broja“: procena je toliko blizu granice da je jedna mera odlučuje. Kod mera
  // kupca (farmerke, struk, potvrđen par) broj je odlučen.
  const guess = need.basis === "visina-tezina" || need.basis === "uobicajen-broj";
  const between: [string, string] | null =
    guess && rival && !need.conflict
      ? ([chosen.size, rival.size].sort(byNumber) as [string, string])
      : null;

  const verified = chosen.garment.verified;
  const state: FitState =
    need.conflict || between || beyond
      ? "NEEDS_MEASUREMENT"
      : verified && need.sure
        ? "MATCH"
        : "ESTIMATE";

  const reasons: Reason[] = [];
  // Samo kad bi manji broj zaista bio pretesan u nozi; inače manji broj nudimo kao „uže“.
  if (smaller?.blocked === "butina-tesna") reasons.push("butina");
  else if (smaller?.blocked === "sediste-tesno") reasons.push("sediste");
  else if (smaller && !smaller.blocked && smaller.waistCost < chosen.waistCost)
    reasons.push("mesto-u-butini");
  else reasons.push("struk");
  if (need.basis === "farmerke") reasons.push("kao-tvoje");
  if (need.basis === "potvrdjen-par") reasons.push("kao-potvrdjen-par");
  if (need.basis === "uobicajen-broj") reasons.push("kao-uobicajen-broj");

  return {
    advice: {
      state,
      size: chosen.size,
      other: second
        ? {
            size: second.size,
            feel: Number(second.size) < Number(chosen.size) ? "uze" : "komotnije",
          }
        : null,
      between,
      // Kad se podaci ne slažu, ne znamo na čije mere da ocenimo, pa ocena nema.
      zones: need.conflict
        ? null
        : {
            struk: waistZone(chosen.waist, c.waist.zones),
            butine: zone3(chosen.thigh, c.thigh.zones),
            sediste: chosen.seat === null ? null : zone3(chosen.seat, c.seat.zones),
            duzina: lengthZone(c, legDiff(need, chosen.garment)),
          },
      reasons,
      noFit: null,
      verified,
    },
    chosen,
  };
}

const LENGTHS: LengthZone[] = [
  "iznad-clanka",
  "do-clanka",
  "do-patike",
  "preko-patike",
  "nabira-se",
];
const WISH: Record<NonNullable<FitProfile["lengthWish"]>, number> = {
  clanak: 1,
  patika: 2,
  preko: 3,
};

/**
 * Koliko kroj odgovara kupcu; manje je bolje. Dužina, želja i navika utiču samo ovde, na redosled
 * krojeva. Nema granice u visini: Cropped izlazi napred kad su mu pune dužine zaista predugačke,
 * kad kaže da su mu farmerke obično duge ili kad želi nogavicu do članka.
 */
export function rankScore(
  c: Calibration,
  profile: FitProfile,
  need: Need,
  fit: string,
  chosen: Candidate,
): number {
  const over = chosen.waist - need.waistEase;
  let score =
    c.rank.waist * Math.max(0, Math.abs(over) - 1) +
    // Jače noge: prednost ima kroj sa više mesta u butini, a ne veći pojas.
    c.rank.thigh *
      Math.max(0, need.thighEase + (profile.thighs === "jace" ? c.rank.strong : 0) - chosen.thigh) +
    (c.rank.order[fit] ?? 0);
  const d = legDiff(need, chosen.garment);
  const zone = lengthZone(c, d);
  if (d !== null && zone !== "nepoznato") {
    if (profile.lengthWish)
      score += c.length.wish * Math.abs(LENGTHS.indexOf(zone) - WISH[profile.lengthWish]);
    else {
      const beyond = Math.max(0, d - c.length.zones[2]);
      const isShort = zone === "do-clanka" || zone === "iznad-clanka";
      score +=
        isShort && profile.lengthHabit === "predugacke"
          ? c.length.penalty[zone] / 4
          : isShort
            ? c.length.penalty[zone]
            : beyond * c.length.perCm;
    }
  }
  // Uske krojeve ne guramo (vlasnik): napred ide samo kupcu užih butina koji i sam traži uže.
  if (fit === "Slim") {
    if (profile.thighs !== "uze") score += c.rank.slim;
    else score += (profile.feel === "uze" ? -c.rank.slim : c.rank.slim) / 3;
  }
  if (profile.tummy === "izrazen" && chosen.garment.frontRise && chosen.garment.backRise) {
    const rise = chosen.garment.frontRise + chosen.garment.backRise;
    score -= c.rank.rise * rise;
  }
  return score;
}

/** Odgovor za sve modele odjednom. Isti račun čitaju sve strane, pa ne mogu da se raziđu. */
export function adviseAll(data: FitData, profile: FitProfile): FitAdviceResponse {
  const need = needOf(data, profile);
  // Npr. jedini podatak je potvrđen par modela kome još nemamo mere.
  if (!need) return { ok: false, missing: true };
  const results: SizeAdvice[] = [];
  const index = new Map<string, number>();
  const byProduct: Record<string, number> = {};
  const best = new Map<string, { result: number; score: number }>();
  for (const product of data.products) {
    const { advice, chosen } = adviseProduct(data, profile, need, product);
    const key = JSON.stringify(advice);
    let at = index.get(key);
    if (at === undefined) {
      at = results.push(advice) - 1;
      index.set(key, at);
    }
    byProduct[product.id] = at;
    if (!product.fit || !chosen) continue;
    // Kad je u jednom kroju broj jasan, a u drugom čeka meru, napred ide jasan. Kroj u kom noge
    // stanu bez većeg pojasa ide ispred onog u kom broj mora da raste zbog butina.
    const { unsure, raised } = data.calibration.rank;
    const forThighs = advice.reasons.some(
      (r) => r === "butina" || r === "sediste" || r === "mesto-u-butini",
    );
    const score =
      rankScore(data.calibration, profile, need, product.fit, chosen) +
      (advice.state === "NEEDS_MEASUREMENT" ? unsure : 0) +
      (forThighs ? raised : 0);
    const now = best.get(product.fit);
    if (!now || score < now.score) best.set(product.fit, { result: at, score });
  }
  return {
    ok: true,
    engine: `${ENGINE_VERSION}/${data.calibration.version}`,
    measurements: data.measurements,
    basis: need.basis,
    conflict: need.conflict,
    results,
    byProduct,
    fits: [...best.entries()]
      .sort((a, b) => a[1].score - b[1].score || a[0].localeCompare(b[0]))
      .map(([fit, { result }]) => ({ fit, result })),
  };
}

export const KNOWN_SIZES: readonly string[] = SIZE_STEPS;
