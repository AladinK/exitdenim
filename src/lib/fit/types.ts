// Preporuka broja, verzija 2 (vlasnikov nalog, 29. 12. 2026): jedan ugovor za ceo sajt.
// Ovde su samo tipovi i spiskovi izbora, bez ijedne mere. Mere krojeva i kalibracija su poslovna
// tajna: čita ih samo server (engine.server.ts), a kupcu stižu broj i opisne ocene.
import { SIZE_STEPS } from "@/lib/size-steps";

export type Thighs = "uze" | "prosecne" | "jace";
export type Tummy = "ravan" | "prosecan" | "izrazen";
export type Feel = "uze" | "taman" | "komotno";
export type LengthHabit = "predugacke" | "taman" | "kratke";
export type LengthWish = "clanak" | "patika" | "preko";

/** Farmerke koje kupcu dobro stoje, izmerene RAVNO na stolu (cm). Nikad obim tela. */
export type RefJeans = {
  waist: number;
  thigh: number;
  inseam: number;
  hip: number | null;
};

/** EXIT par za koji je kupac potvrdio „Savršeno“. */
export type WornPair = { productId: string; fit: string; size: string };

/**
 * Šta je kupac SAM rekao. `null` znači „nije rekao“: polazna vrednost na metru nije njegova mera i
 * nikad se ne šalje kao potvrđena.
 */
export type FitProfile = {
  height: number | null;
  weight: number | null;
  thighs: Thighs | null;
  tummy: Tummy | null;
  feel: Feel | null;
  /** Broj koji najčešće nosi, iz naših brojeva; „drugi“ kad nosi broj koji nemamo. */
  usual: string | null;
  /** Obim struka (tela) u cm. */
  waistCm: number | null;
  ref: RefJeans | null;
  worn: WornPair | null;
  lengthHabit: LengthHabit | null;
  lengthWish: LengthWish | null;
};

export const EMPTY_PROFILE: FitProfile = {
  height: null,
  weight: null,
  thighs: null,
  tummy: null,
  feel: null,
  usual: null,
  waistCm: null,
  ref: null,
  worn: null,
  lengthHabit: null,
  lengthWish: null,
};

/** Granice unosa i mesto na kom metar stoji dok ga kupac ne pomeri (nije mera kupca). */
export const FIT_INPUT = {
  height: { min: 150, max: 210, start: 180 },
  weight: { min: 50, max: 140, start: 82 },
  waistCm: { min: 66, max: 130, start: 88 },
  /** Ravno izmerene farmerke, korak 0,5 cm. */
  refWaist: { min: 34, max: 62, start: 44 },
  refThigh: { min: 22, max: 44, start: 32 },
  refInseam: { min: 60, max: 98, start: 82 },
  refHip: { min: 40, max: 72, start: 53 },
} as const;

export const THIGHS: { value: Thighs; label: string }[] = [
  { value: "uze", label: "Uže" },
  { value: "prosecne", label: "Prosečne" },
  { value: "jace", label: "Jače" },
];
export const TUMMY: { value: Tummy; label: string }[] = [
  { value: "ravan", label: "Ravan stomak" },
  { value: "prosecan", label: "Prosečan" },
  { value: "izrazen", label: "Izraženiji" },
];
export const FEEL: { value: Feel; label: string }[] = [
  { value: "uze", label: "Uže" },
  { value: "taman", label: "Taman" },
  { value: "komotno", label: "Komotnije" },
];
export const LENGTH_HABIT: { value: LengthHabit; label: string }[] = [
  { value: "predugacke", label: "Uglavnom su mi predugačke" },
  { value: "taman", label: "Uglavnom su mi taman" },
  { value: "kratke", label: "Uglavnom su mi kratke" },
];
export const LENGTH_WISH: { value: LengthWish; label: string }[] = [
  { value: "clanak", label: "Do članka" },
  { value: "patika", label: "Do patike" },
  { value: "preko", label: "Preko patike" },
];
export const USUAL_SIZES: { value: string; label: string }[] = [
  ...SIZE_STEPS.map((s) => ({ value: s, label: s })),
  { value: "drugi", label: "Drugi broj" },
];

// --- Odgovor motora -------------------------------------------------------

/**
 * MATCH: broj potvrđen proverenim merama modela i merama kupca.
 * ESTIMATE: procena (nepotpune mere kupca ili neproverene mere modela).
 * NEEDS_MEASUREMENT: između dva broja, podaci govore različito, ili noge traže broj dva koraka iznad
 * pojasa; treba jedna mera.
 * NO_FIT: nijedan broj ovog modela fizički ne odgovara.
 */
export type FitState = "MATCH" | "ESTIMATE" | "NEEDS_MEASUREMENT" | "NO_FIT";
/** OUT_OF_STOCK dodaje tek strana, iz zaliha; stanje nikad ne menja broj po meri. */
export type ShownState = FitState | "OUT_OF_STOCK";

export type WaistZone = "pripijen" | "taman" | "malo-komotan" | "komotan";
export type RoomZone = "pripijeno" | "dovoljno" | "komotno";
export type LengthZone =
  | "iznad-clanka"
  | "do-clanka"
  | "do-patike"
  | "preko-patike"
  | "nabira-se"
  /** Bez visine i bez izmerene nogavice dužina se ne procenjuje. */
  | "nepoznato";

export type Zones = {
  struk: WaistZone;
  butine: RoomZone;
  /** null: kupac nije dao podatak iz kog bi se sedište ocenilo. */
  sediste: RoomZone | null;
  duzina: LengthZone;
};

/** Zašto baš taj broj; tekst pravi text.ts, iz ovih oznaka i ocena. */
export type Reason =
  | "struk" // broj je određen pojasom
  | "butina" // broj po pojasu bi bio tesan u butini ovog kroja
  | "sediste" // isto, ali steže u sedištu, a ne u butini
  | "mesto-u-butini" // manji broj bi mogao, ali ovaj daje mesta u butinama
  | "kao-tvoje" // isto kao farmerke koje je izmerio
  | "kao-potvrdjen-par" // isti kroj i broj koji mu je već odgovarao
  | "kao-uobicajen-broj";

export type NoFitReason =
  | "pojas-tesan"
  | "pojas-sirok"
  | "butina-tesna"
  | "sediste-tesno"
  /** Manji broj je tesan, sledeći koji šijemo je preširok (model bez brojeva u sredini). */
  | "broj-ne-postoji"
  /** Za ovaj model nemamo mere (chino, cargo, bootcut dok se ne unesu). */
  | "nema-mera";

/** Na čemu počiva preporuka, od najjačeg ka najslabijem. */
export type Basis = "farmerke" | "potvrdjen-par" | "struk" | "uobicajen-broj" | "visina-tezina";

export type SizeAdvice = {
  state: FitState;
  /** Broj po meri; `null` kad nijedan ne odgovara ili model nema mere. */
  size: string | null;
  /** Drugi broj, SAMO ako je i on fizički moguć: „uze“ je manji, „komotnije“ je veći. */
  other: { size: string; feel: "uze" | "komotnije" } | null;
  /** Dva broja između kojih je kupac (uz NEEDS_MEASUREMENT). */
  between: [string, string] | null;
  zones: Zones | null;
  reasons: Reason[];
  noFit: NoFitReason | null;
  /** Mere ovog modela su proverene na gotovom, opranom komadu. */
  verified: boolean;
};

export type FitAdviceResponse =
  /** `missing`: ništa nije pokvareno, nego ono što je kupac rekao nije dovoljno za račun. */
  | { ok: false; missing?: true }
  | {
      ok: true;
      engine: string;
      /** Verzija mera (raste sa svakom izmenom u adminu). */
      measurements: number;
      basis: Basis;
      /** Podaci kupca se ne slažu (npr. uobičajen broj i kilaža): tražimo jednu meru. */
      conflict: boolean;
      results: SizeAdvice[];
      /** Model → mesto u `results`. */
      byProduct: Record<string, number>;
      /** Krojevi farmerki koji kupcu fizički odgovaraju, najbolji prvi. */
      fits: { fit: string; result: number }[];
    };

/** Preporuka za jedan model, sa stanjem zaliha. Broj, tekst i dugme uvek idu iz ovog zapisa. */
export type ProductAdvice = Omit<SizeAdvice, "state"> & {
  state: ShownState;
  basis: Basis;
  conflict: boolean;
  engine: string;
  measurements: number;
  /** Broj po meri postoji u modelu i ima ga na stanju. */
  inStock: boolean;
};

/** Trag preporuke uz stavku u korpi i porudžbini: bez mera tela, samo brojevi i verzije. */
export type FitTrace = {
  recommended: string | null;
  state: ShownState;
  basis: Basis;
  engine: string;
  measurements: number;
};

export const traceOf = (a: ProductAdvice): FitTrace => ({
  recommended: a.size,
  state: a.state,
  basis: a.basis,
  engine: a.engine,
  measurements: a.measurements,
});

// --- Mere gotovih komada (samo server i admin) ------------------------------

export type MeasureStatus =
  /** Izmereno na gotovom, opranom komadu. */
  | "provereno"
  /** Tražena mera iz tehničkog lista; nije potvrđena na gotovom komadu. */
  | "tehnicki-list"
  | "procena";

/** Jedan red mera: kroj (product_id null) ili izuzetak za jedan model. Sve ravno, u cm. */
export type GarmentRow = {
  id: string;
  product_id: string | null;
  sku: string | null;
  pattern_id: string;
  fit: string | null;
  size: string;
  waist_flat: number | null;
  waist_relaxed: number | null;
  waist_stretched: number | null;
  hip: number | null;
  thigh: number | null;
  knee: number | null;
  hem: number | null;
  front_rise: number | null;
  back_rise: number | null;
  inseam: number | null;
  outseam: number | null;
  composition: string | null;
  elasticity_pct: number | null;
  recovery_pct: number | null;
  wash: string | null;
  tolerance_cm: number | null;
  batch: string | null;
  status: MeasureStatus;
  measured_at: string | null;
  updated_at: string | null;
};
