// Tačnost preporuke broja za admin: čitanje zbirova iz baze (fit_accuracy), udeli sa uzorkom i modeli
// bez dovoljno mera. Rezultat gleda vlasnik; ništa odavde samo ne menja pravila broja.
import { patternOf } from "./garment-rows";
import type { GarmentRow } from "./types";

/** Ispod ovoliko potvrđenih ishoda procenat ne znači ništa, pa se ne prikazuje. */
export const MIN_SAMPLE = 20;

/** Udeo sa uzorkom: „72% (18 od 25)“, a na malom uzorku „premalo podataka (3 od 7)“. */
export function share(k: number, n: number): { enough: boolean; pct: number | null; text: string } {
  if (n <= 0) return { enough: false, pct: null, text: "nema podataka (n = 0)" };
  const enough = n >= MIN_SAMPLE;
  const pct = Math.round((100 * k) / n);
  return enough
    ? { enough, pct, text: `${pct}% (${k} od ${n})` }
    : { enough, pct: null, text: `premalo podataka (${k} od ${n})` };
}

export type AccuracyGroup = {
  dim: "all" | "product" | "pattern" | "basis" | "state" | "version";
  key: string;
  label: string;
  /** Parovi u preporučenom broju za koje postoji potvrda. */
  n: number;
  hit: number;
  /** Preporučen broj je bio mali, odnosno veliki. */
  small: number;
  large: number;
  /** Zamerka na dužinu ili kroj: broj nije ni mali ni veliki, ali nije ni „Savršeno“. */
  other: number;
};
export type Accuracy = {
  logged: number;
  answers: number;
  verified: number;
  groups: AccuracyGroup[];
  otherSize: { recommended: number; n: number; larger: number; answers: number; perfect: number };
  orders: { n: number; notAsked: number; noSize: number };
  exchanges: { delivered: number; n: number; size: number };
  verdicts: { key: string; n: number }[];
  problems: { key: string; n: number }[];
};

const DIMS = ["all", "product", "pattern", "basis", "state", "version"] as const;
const count = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
};
const list = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];
const object = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

export function parseAccuracy(v: unknown): Accuracy | null {
  if (!v || typeof v !== "object" || !Array.isArray((v as { groups?: unknown }).groups))
    return null;
  const a = v as Record<string, unknown>;
  const o = object(a.other_size);
  const orders = object(a.orders);
  const x = object(a.exchanges);
  const tally = (rows: unknown) =>
    list(rows)
      .map((r) => ({ key: String(r.key), n: count(r.n) }))
      .sort((p, q) => q.n - p.n);
  return {
    logged: count(a.logged),
    answers: count(a.answers),
    verified: count(a.verified),
    groups: list(a.groups).flatMap((g) => {
      const dim = DIMS.find((d) => d === g.dim);
      return dim
        ? {
            dim,
            key: String(g.key),
            label: String(g.label ?? g.key),
            n: count(g.n),
            hit: count(g.hit),
            small: count(g.small),
            large: count(g.large),
            other: count(g.other),
          }
        : [];
    }),
    otherSize: {
      recommended: count(o.recommended),
      n: count(o.n),
      larger: count(o.larger),
      answers: count(o.answers),
      perfect: count(o.perfect),
    },
    orders: {
      n: count(orders.n),
      notAsked: count(orders.not_asked),
      noSize: count(orders.no_size),
    },
    exchanges: { delivered: count(x.delivered), n: count(x.n), size: count(x.size) },
    verdicts: tally(a.verdicts),
    problems: tally(a.problems),
  };
}

// --- Modeli bez dovoljno mera -------------------------------------------------

type MeasuredProduct = {
  id: string;
  sku: string;
  name: string;
  category: string;
  fit: string | null;
  sizes: string[] | null;
};
type MeasuredRow = Pick<
  GarmentRow,
  "product_id" | "pattern_id" | "fit" | "size" | "waist_flat" | "thigh" | "inseam" | "status"
>;
export type MeasureGap = {
  id: string;
  sku: string;
  name: string;
  fit: string | null;
  /** Koliko brojeva model ima. */
  sizes: number;
  /** Brojevi modela za koje nema mera, odnosno mere nisu potpune, odnosno nisu proverene. */
  missing: string[];
  incomplete: string[];
  unverified: string[];
};

/**
 * Mere po modelu: prvo red samog modela, pa red njegovog kroja. Za broj su potrebni pojas, butina i
 * dužina nogavice. Vraća samo oznake brojeva, nikad same mere.
 */
export function measureGaps(products: MeasuredProduct[], rows: MeasuredRow[]): MeasureGap[] {
  return products.flatMap((p) => {
    const gap: MeasureGap = {
      id: p.id,
      sku: p.sku,
      name: p.name,
      fit: p.fit,
      sizes: p.sizes?.length ?? 0,
      missing: [],
      incomplete: [],
      unverified: [],
    };
    const pattern = p.fit ? patternOf({ category: p.category, fit: p.fit }) : null;
    for (const size of p.sizes ?? []) {
      const own = rows.find((r) => r.product_id === p.id && r.size === size);
      const base = rows.find(
        (r) => r.product_id == null && r.size === size && r.pattern_id === pattern,
      );
      // Kao i motor: izuzetak dopunjuje red kroja samo onim što je u njemu upisano.
      const from = (["waist_flat", "thigh", "inseam"] as const).map((k) =>
        own?.[k] != null ? own : base?.[k] != null ? base : null,
      );
      if (!own && !base) gap.missing.push(size);
      else if (from.some((r) => !r)) gap.incomplete.push(size);
      else if (from.some((r) => r?.status !== "provereno")) gap.unverified.push(size);
    }
    return gap.missing.length || gap.incomplete.length || gap.unverified.length ? gap : [];
  });
}

/** Odgovor funkcije get_garment_measurements: `{ version, rows }`, ili sam spisak redova. */
export function parseMeasureRows(v: unknown): MeasuredRow[] | null {
  const rows = Array.isArray(v) ? v : object(v).rows;
  return Array.isArray(rows) ? (rows as MeasuredRow[]) : null;
}
