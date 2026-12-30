// Mere modela i kalibracija za motor. SAMO ZA SERVER: vlasnikova poslovna tajna, čita ih jedino
// service role, ne loguju se i ne šalju kupcu. Pamte se u memoriji servera (5 minuta).
//
// Izvor mera je tabela koju vlasnik uređuje u adminu (get_garment_measurements). Dok ona ne
// postoji, koriste se isti tehnički listovi iz private.fit_model; oni su „tražena mera“, a ne
// proverena na gotovom komadu, pa su sve preporuke po njima procena.
import { z } from "zod";
import { inseamFor } from "@/lib/inseam";
import { SIZE_STEPS } from "@/lib/size-steps";
import type { Calibration, FitData, FitProduct, Garment } from "./engine.server";
import { patternOf } from "./garment-rows";

const n = z.number().finite();
const perFeel = { uze: n, taman: n, komotno: n };
const calibration: z.ZodType<Calibration> = z.object({
  version: z.string(),
  weight: z.object({ height: n, at: n, waist: n, light: n, heavy: n, tummyKg: n }),
  waist: z.object({ ...perFeel, min: n, max: n, zones: z.tuple([n, n, n]) }),
  thigh: z.object({ ...perFeel, min: n, zones: z.tuple([n, n]) }),
  seat: z.object({ min: n, zones: z.tuple([n, n]) }),
  referenceFeel: z.object(perFeel),
  hipRatio: z.object({ ravan: n, prosecan: n, izrazen: n }),
  thighRatio: z.object({ uze: n, prosecne: n, jace: n }),
  cost: z.object({ under: n, thigh: n, between: n, edge: n }),
  conflict: n,
  conflictWaist: n,
  length: z.object({
    legRatio: n,
    habit: n,
    zones: z.tuple([n, n, n, n]),
    penalty: z.object({
      "iznad-clanka": n,
      "do-clanka": n,
      "do-patike": n,
      "preko-patike": n,
      "nabira-se": n,
    }),
    perCm: n,
    wish: n,
  }),
  rank: z.object({
    waist: n,
    thigh: n,
    order: z.record(z.string(), n),
    slim: n,
    rise: n,
    strong: n,
    unsure: n,
    raised: n,
  }),
  offset: z.record(z.string(), n),
  reference: z.string(),
});

const sheet = z.object({ w: n, h: n, t: n, fr: n, br: n, in: n });
const model = z.object({
  v2: calibration,
  patterns: z.record(z.string(), z.object({ sizes: z.record(z.string(), sheet) })),
});

const maybe = z.coerce.number().finite().nullable().catch(null);
/** Red iz tabele mera: sve ravno, u cm. */
const row = z.object({
  product_id: z.string().nullable(),
  pattern_id: z.string(),
  size: z.string(),
  waist_flat: maybe,
  hip: maybe,
  thigh: maybe,
  front_rise: maybe,
  back_rise: maybe,
  inseam: maybe,
  status: z.string(),
});
type Row = z.infer<typeof row>;
const table = z.object({ version: z.coerce.number(), rows: z.array(row) });

type CatalogRow = {
  id: string;
  fit: string | null;
  category: string;
  sizes: string[] | null;
  inseam_cm: unknown;
};

const fromSheet = (pattern_id: string, size: string, s: z.infer<typeof sheet>): Row => ({
  product_id: null,
  pattern_id,
  size,
  waist_flat: s.w,
  hip: s.h,
  thigh: s.t,
  front_rise: s.fr,
  back_rise: s.br,
  inseam: s.in,
  status: "tehnicki-list",
});

/** Izuzetak za model dopunjuje red kroja samo onim što je u njemu upisano. */
function garment(base: Row | undefined, own: Row | undefined): Garment | null {
  const pick = (k: keyof Row) => (own?.[k] ?? base?.[k] ?? null) as number | null;
  const waist = pick("waist_flat");
  const thigh = pick("thigh");
  // Bez pojasa ili butine nema računa; ne dopunjujemo izmišljenim.
  if (waist === null || thigh === null) return null;
  const hip = pick("hip");
  return {
    waist: waist * 2,
    thigh: thigh * 2,
    hip: hip === null ? null : hip * 2,
    frontRise: pick("front_rise"),
    backRise: pick("back_rise"),
    inseam: pick("inseam"),
    // Provereno je samo ako su provereni pojas i butina koji su upotrebljeni.
    verified: [own?.waist_flat != null ? own : base, own?.thigh != null ? own : base].every(
      (r) => r?.status === "provereno",
    ),
  };
}

/** Spaja mere, kalibraciju i katalog; `null` kad zapis nije potpun. */
export function buildFitData(
  rawModel: unknown,
  rawTable: unknown,
  catalog: CatalogRow[],
): FitData | null {
  const m = model.safeParse(rawModel);
  if (!m.success) return null;
  const t = table.safeParse(rawTable);
  const rows: Row[] =
    t.success && t.data.rows.length
      ? t.data.rows
      : Object.entries(m.data.patterns).flatMap(([pattern_id, p]) =>
          Object.entries(p.sizes).map(([size, s]) => fromSheet(pattern_id, size, s)),
        );
  const patternRow = new Map<string, Row>();
  const productRow = new Map<string, Row>();
  for (const r of rows) {
    if (r.product_id) productRow.set(`${r.product_id}|${r.size}`, r);
    else patternRow.set(`${r.pattern_id}|${r.size}`, r);
  }
  const patterns: FitData["patterns"] = {};
  for (const r of patternRow.values()) {
    const g = garment(r, undefined);
    if (g) (patterns[r.pattern_id] ??= {})[r.size] = g;
  }
  // „Broj koji najčešće nosim“ čita se sa osnovnog kroja. Ako mu u adminu nedostaje red, važi
  // tehnički list, da jedno prazno polje ne ugasi preporuku na celom sajtu.
  const reference: Record<string, Garment> = {};
  for (const size of SIZE_STEPS) {
    const s = m.data.patterns[m.data.v2.reference]?.sizes[size];
    const g =
      patterns[m.data.v2.reference]?.[size] ??
      (s ? garment(fromSheet(m.data.v2.reference, size, s), undefined) : null);
    if (!g) return null;
    reference[size] = g;
  }

  const products = catalog.map((p): FitProduct => {
    // Chino i cargo imaju svoje krojeve: ne nasleđuju mere farmerki, i kad se kroj isto zove.
    const jeans = p.category === "jeans";
    const pattern = p.fit ? patternOf({ category: p.category, fit: p.fit }) : null;
    const sizes: Record<string, Garment> = {};
    // Samo brojevi u kojima se model zaista šije.
    for (const size of p.sizes ?? []) {
      const own = productRow.get(`${p.id}|${size}`);
      const base = pattern ? patternRow.get(`${pattern}|${size}`) : undefined;
      const g = garment(base, own);
      if (!g) continue;
      const inseam = inseamFor(p.inseam_cm, size);
      sizes[size] = own?.inseam == null && inseam != null ? { ...g, inseam } : g;
    }
    return { id: p.id, fit: jeans ? p.fit : null, sizes };
  });
  return {
    measurements: t.success ? t.data.version : 0,
    calibration: m.data.v2,
    patterns,
    reference,
    products,
  };
}

let cache: { data: FitData | null; at: number } | null = null;
let loading: Promise<FitData | null> | null = null;
const KEEP_MS = 5 * 60_000;
const RETRY_MS = 30_000;

async function read(): Promise<FitData | null> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const rpc = supabaseAdmin.rpc as unknown as (
      name: string,
    ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
    const [fitModel, measures, products] = await Promise.all([
      rpc.call(supabaseAdmin, "get_fit_model"),
      rpc.call(supabaseAdmin, "get_garment_measurements"),
      supabaseAdmin
        .from("products")
        .select("id, fit, category, sizes, inseam_cm")
        .eq("active", true),
    ]);
    if (fitModel.error) throw new Error(fitModel.error.message);
    if (products.error) throw new Error(products.error.message);
    // Tabela mera ne postoji dok vlasnik ne odobri izmenu baze: tada važe tehnički listovi.
    const data = buildFitData(
      fitModel.data,
      measures.error ? null : measures.data,
      (products.data ?? []) as CatalogRow[],
    );
    if (!data) console.warn("[preporuka] mere ili kalibracija nisu potpune");
    return data;
  } catch (e) {
    console.warn(
      "[preporuka] mere nisu učitane:",
      e instanceof Error ? e.message.slice(0, 120) : "",
    );
    return null;
  }
}

export async function loadFitData(): Promise<FitData | null> {
  const now = Date.now();
  if (cache && now - cache.at < (cache.data ? KEEP_MS : RETRY_MS)) return cache.data;
  loading ??= read().finally(() => {
    loading = null;
  });
  const fresh = await loading;
  // Kad baza na trenutak ne odgovara, bolje je pola sata stara mera nego nikakva preporuka.
  const data = fresh ?? (cache?.data && now - cache.at < 30 * 60_000 ? cache.data : null);
  cache = fresh ? { data: fresh, at: now } : { data, at: now - KEEP_MS + RETRY_MS };
  return data;
}
