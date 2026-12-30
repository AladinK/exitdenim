// Pravila za mere gotovih komada: koja polja postoje, šta je greška u unosu i gde mere nedostaju.
// Čista logika bez ijedne mere: koriste je administracija („Mere“), CSV i server. Granice su iste
// kao u bazi (20261230090000_mere_komada.sql) i namerno su široke: hvataju grešku u kucanju i
// upisan obim umesto ravne širine, ne opisuju naše krojeve.
import { fitName } from "@/lib/fit-names";
import { SIZE_STEPS } from "@/lib/size-steps";
import type { GarmentRow, MeasureStatus } from "./types";

export type MeasureKey =
  | "waist_flat"
  | "waist_relaxed"
  | "waist_stretched"
  | "hip"
  | "thigh"
  | "knee"
  | "hem"
  | "front_rise"
  | "back_rise"
  | "inseam"
  | "outseam"
  | "elasticity_pct"
  | "recovery_pct"
  | "tolerance_cm";
export type TextKey = "composition" | "wash" | "batch";

export type Measure = {
  key: MeasureKey;
  /** Isti nazivi kao na našem tehničkom listu. */
  label: string;
  unit: "cm" | "%";
  min: number;
  max: number;
  /** Mora da raste iz broja u broj („strogo“), ili bar da ne pada („ne-pada“). */
  grows?: "strogo" | "ne-pada";
  /** Širina: ko upiše obim, upisao je duplo. */
  flat?: true;
  hint?: string;
};

export const MEASURES: Measure[] = [
  {
    key: "waist_flat",
    label: "Pojas ravno",
    unit: "cm",
    min: 25,
    max: 70,
    grows: "strogo",
    flat: true,
    hint: "zakopčano, bez rastezanja",
  },
  {
    key: "waist_relaxed",
    label: "Pojas opušten",
    unit: "cm",
    min: 25,
    max: 75,
    grows: "ne-pada",
    flat: true,
    hint: "pošto se rastegne pa pusti",
  },
  {
    key: "waist_stretched",
    label: "Pojas rastegnut",
    unit: "cm",
    min: 25,
    max: 90,
    grows: "ne-pada",
    flat: true,
    hint: "rastegnut do kraja na probi",
  },
  {
    key: "hip",
    label: "Bokovi",
    unit: "cm",
    min: 30,
    max: 80,
    grows: "strogo",
    flat: true,
    hint: "najšire mesto sedala",
  },
  {
    key: "thigh",
    label: "Butina",
    unit: "cm",
    min: 15,
    max: 50,
    grows: "strogo",
    flat: true,
    hint: "2 cm ispod prepona",
  },
  { key: "knee", label: "Koleno", unit: "cm", min: 10, max: 40, grows: "ne-pada", flat: true },
  { key: "hem", label: "Porub", unit: "cm", min: 8, max: 40, grows: "ne-pada", flat: true },
  {
    key: "front_rise",
    label: "Prednja dubina",
    unit: "cm",
    min: 12,
    max: 50,
    grows: "ne-pada",
  },
  { key: "back_rise", label: "Zadnja dubina", unit: "cm", min: 18, max: 65, grows: "ne-pada" },
  {
    key: "inseam",
    label: "Dužina korak",
    unit: "cm",
    min: 50,
    max: 120,
    hint: "unutrašnji šav",
  },
  { key: "outseam", label: "Dužina spolja", unit: "cm", min: 60, max: 150, hint: "spoljni šav" },
  { key: "elasticity_pct", label: "Elastičnost", unit: "%", min: 0, max: 100, hint: "izmerena" },
  {
    key: "recovery_pct",
    label: "Povratak",
    unit: "%",
    min: 0,
    max: 100,
    hint: "koliko se vrati posle rastezanja",
  },
  { key: "tolerance_cm", label: "Tolerancija", unit: "cm", min: 0, max: 5, hint: "plus ili minus" },
];

export const TEXTS: { key: TextKey; label: string; max: number }[] = [
  { key: "composition", label: "Sastav", max: 200 },
  { key: "wash", label: "Pranje i obrada", max: 120 },
  { key: "batch", label: "Serija", max: 60 },
];

export const STATUSES: { value: MeasureStatus; label: string; hint: string }[] = [
  { value: "provereno", label: "Provereno", hint: "izmereno na gotovom, opranom komadu" },
  { value: "tehnicki-list", label: "Tehnički list", hint: "tražena mera, komad nije izmeren" },
  { value: "procena", label: "Procena", hint: "nije izmereno" },
];
export const statusLabel = (s: MeasureStatus) =>
  STATUSES.find((x) => x.value === s)?.label ?? "Procena";

/** Bez ovih mera broj ne može da se proveri. */
export const KEY_MEASURES: MeasureKey[] = ["waist_flat", "hip", "thigh", "front_rise", "inseam"];

/** Red za upis: `id` i datum izmene vodi baza, a šifru modela čita iz kataloga. */
export type GarmentInput = Omit<GarmentRow, "id" | "sku" | "updated_at">;

export type MeasuredProduct = {
  id: string;
  sku: string;
  name: string;
  category: string;
  fit: string;
  sizes: string[];
  active?: boolean;
  fabric?: string | null;
};

// --- Kroj modela ------------------------------------------------------------

/**
 * Kojem kroju (šablonu) model pripada. Farmerke idu po nazivu kroja, kao u private.fit_model. Chino
 * i cargo imaju svoje krojeve: isti naziv („Slim“) nije isti šablon, pa mere farmerki ne nasleđuju.
 */
export function patternOf(p: { category: string; fit: string }): string {
  if (p.category === "jeans") return p.fit;
  const name = p.category === "cargo" ? "Cargo" : p.category === "chino" ? "Chino" : p.category;
  return p.fit === name ? name : `${name} ${p.fit}`;
}

/** Naziv kroja za prikaz: „Relaxed“ se svuda piše „Regular“. */
export function patternLabel(pattern: string): string {
  const m = /^(Chino|Cargo) (.+)$/.exec(pattern);
  return m ? `${m[1]} ${fitName(m[2])}` : fitName(pattern);
}

export const bySize = (a: string, b: string) =>
  Number(a) - Number(b) || a.localeCompare(b, "sr-Latn");

export const rowKey = (r: { product_id: string | null; pattern_id: string; size: string }) =>
  `${r.product_id ? `m:${r.product_id}` : `k:${r.pattern_id}`}|${r.size}`;

/** Svi krojevi: iz kataloga i iz već upisanih mera. */
export function patternsOf(products: MeasuredProduct[], rows: GarmentRow[]): string[] {
  const all = new Set<string>();
  for (const p of products) if (p.active !== false) all.add(patternOf(p));
  for (const r of rows) if (!r.product_id) all.add(r.pattern_id);
  return [...all].sort((a, b) => patternLabel(a).localeCompare(patternLabel(b), "sr-Latn"));
}

/** Brojevi kroja: oni koje njegovi modeli stvarno imaju i oni koji već imaju mere. */
export function sizesOfPattern(
  pattern: string,
  products: MeasuredProduct[],
  rows: GarmentRow[],
): string[] {
  const all = new Set<string>();
  for (const p of products)
    if (p.active !== false && patternOf(p) === pattern) p.sizes.forEach((s) => all.add(s));
  for (const r of rows) if (!r.product_id && r.pattern_id === pattern) all.add(r.size);
  return (all.size ? [...all] : [...SIZE_STEPS]).sort(bySize);
}

export function emptyRow(
  target: { pattern_id: string; product?: MeasuredProduct | null },
  size: string,
): GarmentInput {
  return {
    product_id: target.product?.id ?? null,
    pattern_id: target.pattern_id,
    fit: target.product?.fit ?? target.pattern_id,
    size,
    waist_flat: null,
    waist_relaxed: null,
    waist_stretched: null,
    hip: null,
    thigh: null,
    knee: null,
    hem: null,
    front_rise: null,
    back_rise: null,
    inseam: null,
    outseam: null,
    composition: target.product?.fabric?.trim() || null,
    elasticity_pct: null,
    recovery_pct: null,
    wash: null,
    tolerance_cm: null,
    batch: null,
    status: "procena",
    measured_at: null,
  };
}

/**
 * Izuzetak za jedan model: polazi od mera kroja, ali one na ovom modelu nisu izmerene. Zato nikad ne
 * nasleđuje „provereno“, datum ni seriju.
 */
export function overrideFrom(
  pattern: GarmentRow | null,
  product: MeasuredProduct,
  size: string,
): GarmentInput {
  const blank = emptyRow({ pattern_id: patternOf(product), product }, size);
  if (!pattern) return blank;
  const copy = { ...blank };
  for (const m of MEASURES) copy[m.key] = pattern[m.key];
  copy.composition = blank.composition ?? pattern.composition;
  copy.wash = pattern.wash;
  return copy;
}

export const toInput = (r: GarmentRow): GarmentInput => {
  const { id: _id, sku: _sku, updated_at: _at, ...input } = r;
  return input;
};

export const hasMeasure = (r: Pick<GarmentRow, MeasureKey>) =>
  MEASURES.some((m) => m.key !== "tolerance_cm" && r[m.key] != null);

/** Polja koja su drugačija (`fit` prati katalog, pa se ne poredi). */
export function changedFields(a: GarmentInput, b: GarmentInput): FieldKey[] {
  return FIELD_KEYS.filter((k) => (a[k] ?? null) !== (b[k] ?? null));
}

export type FieldKey = MeasureKey | TextKey | "status" | "measured_at";
export const FIELD_KEYS: FieldKey[] = [
  ...MEASURES.map((m) => m.key),
  ...TEXTS.map((t) => t.key),
  "status",
  "measured_at",
];
export const fieldLabel = (key: FieldKey | "size" | "pattern_id" | "product_id"): string => {
  const m = MEASURES.find((x) => x.key === key);
  if (m) return `${m.label} (${m.unit})`;
  const t = TEXTS.find((x) => x.key === key);
  if (t) return t.label;
  return {
    status: "Status",
    measured_at: "Datum merenja",
    size: "Broj",
    pattern_id: "Kroj",
    product_id: "SKU",
  }[key as "status" | "measured_at" | "size" | "pattern_id" | "product_id"];
};

// --- Brojevi i datumi -------------------------------------------------------

export const formatNum = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));

/** „43,5“, „43.5“ i „43,5 cm“ su 43.5; prazno je null; ostalo je greška (undefined). */
export function parseNum(raw: string): number | null | undefined {
  const s = raw
    .replace(/[\u00a0\u202f]/g, " ")
    .trim()
    .replace(/\s*(cm|%)$/i, "");
  if (!s || s === "-" || s === "—") return null;
  if (!/^\d{1,4}([.,]\d+)?$/.test(s)) return undefined;
  return Math.round(Number(s.replace(",", ".")) * 100) / 100;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** „29.12.2026.“, „29/12/2026“ i „2026-12-29“ → „2026-12-29“; prazno je null; ostalo undefined. */
export function parseDate(raw: string): string | null | undefined {
  const s = raw.trim().replace(/\s+/g, "");
  if (!s) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
  const local = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})\.?$/.exec(s);
  if (!iso && !local) return undefined;
  const [y, m, d] = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3])]
    : [Number(local![3]), Number(local![2]), Number(local![1])];
  const year = y < 100 ? 2000 + y : y;
  const date = new Date(Date.UTC(year, m - 1, d));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d)
    return undefined;
  return `${year}-${pad(m)}-${pad(d)}`;
}
export const formatDate = (iso: string | null) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? `${m[3]}.${m[2]}.${m[1]}.` : "";
};

/** Današnji datum kod nas; server radi po UTC. */
export const todayInSerbia = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade" }).format(now);

// --- Provere ----------------------------------------------------------------

export type Problem = {
  field: FieldKey | "size" | "pattern_id" | "product_id" | null;
  text: string;
  /** Upozorenje se prikaže, ali ne sprečava čuvanje. */
  level: "greska" | "upozorenje";
};

const error = (field: Problem["field"], text: string): Problem => ({
  field,
  text,
  level: "greska",
});
const warning = (field: Problem["field"], text: string): Problem => ({
  field,
  text,
  level: "upozorenje",
});

/** `base` je red kroja kad je `r` izuzetak: šta u izuzetku nije upisano, uzima se od kroja. */
export function rowProblems(
  r: GarmentInput,
  today = todayInSerbia(),
  base: GarmentInput | null = null,
): Problem[] {
  const out: Problem[] = [];
  const bad = new Set<MeasureKey>();
  for (const m of MEASURES) {
    const v = r[m.key];
    if (v == null) continue;
    if (Number.isFinite(v) && v >= m.min && v <= m.max) continue;
    bad.add(m.key);
    const double = m.flat && v > m.max && v / 2 >= m.min && v / 2 <= m.max;
    out.push(
      error(
        m.key,
        double
          ? `${m.label}: ${formatNum(v)} liči na obim. Upiši širinu, izmerenu ravno na stolu.`
          : `${m.label}: ${formatNum(v)} nije moguće (${m.min} do ${m.max} ${m.unit}).`,
      ),
    );
  }
  const get = (k: MeasureKey) => (bad.has(k) ? null : r[k]);
  const flat = get("waist_flat");
  const relaxed = get("waist_relaxed");
  const stretched = get("waist_stretched");
  if (relaxed != null && flat != null && relaxed < flat)
    out.push(error("waist_relaxed", "Pojas opušten ne može biti uži od pojasa ravno."));
  if (stretched != null && relaxed != null && stretched < relaxed)
    out.push(error("waist_stretched", "Pojas rastegnut ne može biti uži od opuštenog."));
  else if (stretched != null && flat != null && stretched < flat)
    out.push(error("waist_stretched", "Pojas rastegnut ne može biti uži od pojasa ravno."));

  const [hip, thigh, knee] = [get("hip"), get("thigh"), get("knee")];
  const [inseam, outseam] = [get("inseam"), get("outseam")];
  if (inseam != null && outseam != null && outseam <= inseam)
    out.push(error("outseam", "Dužina spolja mora biti veća od dužine korak."));
  if (hip != null && flat != null && hip <= flat)
    out.push(warning("hip", "Bokovi nisu širi od pojasa. Proveri obe mere."));
  if (knee != null && thigh != null && knee >= thigh)
    out.push(warning("knee", "Koleno nije uže od butine. Proveri obe mere."));

  if (!hasMeasure(r)) out.push(error(null, "Nijedna mera nije upisana."));

  for (const t of TEXTS)
    if ((r[t.key]?.length ?? 0) > t.max)
      out.push(error(t.key, `${t.label}: najviše ${t.max} znakova.`));

  if (r.measured_at != null && parseDate(r.measured_at) !== r.measured_at)
    out.push(error("measured_at", "Datum merenja nije ispravan."));
  else if (r.measured_at != null && r.measured_at > today)
    out.push(error("measured_at", "Datum merenja je u budućnosti."));
  if (!STATUSES.some((s) => s.value === r.status)) out.push(error("status", "Nepoznat status."));
  if (r.status === "provereno" && !r.measured_at)
    out.push(error("measured_at", "Proveren red mora da ima datum merenja gotovog komada."));
  const missing = missingKeys(r, base);
  if (missing.length && missing.length < KEY_MEASURES.length)
    out.push(warning(null, `Nepotpuno, nedostaje: ${missing.map(measureName).join(", ")}.`));
  return out;
}

/** Glavne mere kojih nema ni u redu ni, za izuzetak, u redu kroja. */
const missingKeys = (r: GarmentInput | GarmentRow, base: GarmentInput | GarmentRow | null = null) =>
  KEY_MEASURES.filter((k) => r[k] == null && base?.[k] == null);

const measureName = (k: MeasureKey) =>
  MEASURES.find((m) => m.key === k)!.label.toLocaleLowerCase("sr-Latn");

/** Veći broj koji ima manju meru: upozorenje na većem broju. Redovi su jedan kroj ili jedan model. */
export function growthProblems(rows: GarmentInput[]): { size: string; problem: Problem }[] {
  const sorted = [...rows].sort((a, b) => bySize(a.size, b.size));
  const out: { size: string; problem: Problem }[] = [];
  for (const m of MEASURES) {
    if (!m.grows) continue;
    let prev: { size: string; v: number } | null = null;
    for (const r of sorted) {
      const v = r[m.key];
      if (v == null) continue;
      if (prev && (v < prev.v || (m.grows === "strogo" && v === prev.v)))
        out.push({
          size: r.size,
          problem: warning(
            m.key,
            `${m.label}: broj ${r.size} ${v < prev.v ? "je uži ili kraći od" : "ima istu meru kao"} broja ${prev.size}.`,
          ),
        });
      prev = { size: r.size, v };
    }
  }
  return out;
}

// --- Šta nedostaje ----------------------------------------------------------

export type Gap = {
  pattern: string;
  /** Aktivni modeli ovog kroja. */
  models: number;
  /** Brojevi za koje bar jedan model nema ni svoju ni meru kroja. */
  missing: string[];
  /** Mera postoji, ali bez neke od glavnih. */
  incomplete: { size: string; fields: MeasureKey[] }[];
  /** Mera postoji, ali nije proverena na gotovom komadu. */
  unverified: string[];
  /** Izuzeci koji nisu provereni ili su nepotpuni, po modelu. */
  products: { product: MeasuredProduct; sizes: string[] }[];
  /** Modeli bez ijedne svoje mere: broj im ide po kroju. */
  onPattern: number;
};

/** Spisak rupa po kroju, prvo krojevi bez mera. Kroj kojem ništa ne nedostaje se ne vraća. */
export function findGaps(products: MeasuredProduct[], rows: GarmentRow[]): Gap[] {
  const at = new Map(rows.map((r) => [rowKey(r), r]));
  const active = products.filter((p) => p.active !== false);
  const gaps: Gap[] = [];
  for (const pattern of patternsOf(products, rows)) {
    const models = active.filter((p) => patternOf(p) === pattern);
    const gap: Gap = {
      pattern,
      models: models.length,
      missing: [],
      incomplete: [],
      unverified: [],
      products: [],
      onPattern: 0,
    };
    for (const size of sizesOfPattern(pattern, products, rows)) {
      const row = at.get(rowKey({ product_id: null, pattern_id: pattern, size }));
      if (row && hasMeasure(row)) {
        const fields = missingKeys(row);
        if (fields.length) gap.incomplete.push({ size, fields });
        if (row.status !== "provereno") gap.unverified.push(size);
        continue;
      }
      const uncovered = models.some((p) => {
        const own = at.get(rowKey({ product_id: p.id, pattern_id: pattern, size }));
        return p.sizes.includes(size) && !(own && hasMeasure(own));
      });
      if (uncovered) gap.missing.push(size);
    }
    for (const product of models) {
      const own = product.sizes
        .map((size) => at.get(rowKey({ product_id: product.id, pattern_id: pattern, size })))
        .filter((r): r is GarmentRow => Boolean(r));
      if (!own.length) gap.onPattern++;
      const weak = own.filter((r) => {
        const base = at.get(rowKey({ product_id: null, pattern_id: pattern, size: r.size }));
        return r.status !== "provereno" || missingKeys(r, base).length > 0;
      });
      if (weak.length) gap.products.push({ product, sizes: weak.map((r) => r.size).sort(bySize) });
    }
    if (gap.missing.length || gap.incomplete.length || gap.unverified.length || gap.products.length)
      gaps.push(gap);
  }
  return gaps.sort((a, b) => b.missing.length - a.missing.length);
}

// --- Unos u tabeli ----------------------------------------------------------

/** Red dok se kuca: sve je tekst, kako ga je vlasnik upisao. */
export type Draft = {
  base: GarmentInput;
  fresh: boolean;
  values: Partial<Record<FieldKey, string>>;
};

/** `fresh`: red još ne postoji u bazi. */
export const draftOf = (base: GarmentInput, fresh: boolean): Draft => ({ base, fresh, values: {} });

export function draftValue(d: Draft, field: FieldKey): string {
  const typed = d.values[field];
  if (typed !== undefined) return typed;
  const v = d.base[field];
  return typeof v === "number" ? formatNum(v) : (v ?? "");
}

export function readDraft(
  d: Draft,
  today?: string,
  base: GarmentInput | null = null,
): { row: GarmentInput; problems: Problem[] } {
  const row = { ...d.base };
  const problems: Problem[] = [];
  for (const m of MEASURES) {
    const typed = d.values[m.key];
    if (typed === undefined) continue;
    const v = parseNum(typed);
    if (v === undefined) problems.push(error(m.key, `${m.label}: „${typed.trim()}“ nije broj.`));
    else row[m.key] = v;
  }
  for (const t of TEXTS) {
    const typed = d.values[t.key];
    if (typed !== undefined) row[t.key] = typed.trim() || null;
  }
  if (d.values.status !== undefined) row.status = d.values.status as MeasureStatus;
  if (d.values.measured_at !== undefined) row.measured_at = d.values.measured_at || null;
  // Dok broj nije čitljiv, „nijedna mera nije upisana“ bi samo zbunila.
  const rest = rowProblems(row, today, base);
  return { row, problems: problems.length ? [...problems, ...rest.filter((p) => p.field)] : rest };
}

/** Ima li šta da se sačuva. Nov izuzetak se čuva i kad je samo prepisan sa kroja. */
export function isDirty(d: Draft): boolean {
  if (d.fresh && d.base.product_id) return true;
  const unreadable = MEASURES.some((m) => {
    const typed = d.values[m.key];
    return typed !== undefined && parseNum(typed) === undefined;
  });
  return unreadable || changedFields(d.base, readDraft(d).row).length > 0;
}
