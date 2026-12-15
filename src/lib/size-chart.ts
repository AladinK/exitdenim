// Tabela mera farmerki po kroju (vlasnik, 15. 12. 2026). Brojevi su sa radioničkih tehničkih
// listova i prepisani su tačno kako pišu: sajt ne izmišlja i ne procenjuje mere. Kroj bez
// lista nema tabelu, a o dužini nogavice se ćuti dok je vlasnik ne upiše (`inseam.ts`).
//
// Kako se dodaje novi kroj:
// 1. Dodaj objekat tipa `FitChart` (kao `CROPPED` ispod). `fit` je isto ime kao `products.fit`.
// 2. Upiši brojeve sa lista redom kolona, onako kako stoje (obimi su polovine, vidi `half`).
// 3. Dodaj ga u `CHARTS` i pokreni `npm test`: testovi hvataju grešku u prepisu (pogrešan broj
//    kolona, vrednost koja opada kad broj raste, struk koji ne prati broj u inčima).
// Tabela, savetnik, dužina nogavice i strana kroja onda sami koriste novi list.

import { inseamFor } from "./inseam";

export type MeasureKey =
  | "belt"
  | "hip"
  | "thigh"
  | "knee"
  | "hem"
  | "inseam"
  | "frontRise"
  | "backRise"
  | "beltHeight";

export type Measure = {
  /** Slovo tačke na tehničkom listu. */
  point: string;
  /** Zaglavlje kolone u tabeli. */
  short: string;
  /** Pun naziv (čitači ekrana, savetnik). */
  label: string;
  /**
   * List daje polovinu obima, izmerenu na ravno položenim farmerkama (belt 41,7 u broju 32 je
   * obim od 83,4 cm), pa se kupcu pokazuje dvostruka mera. Provera: obim struka je svuda oko
   * 2 cm veći od broja u inčima (32 in = 81,3 cm), a korak između brojeva je 1,27 cm po inču.
   */
  half: boolean;
  /**
   * Prikazuje se kupcu. Mere čiji način merenja list ne navodi (dubina sa pojasom ili bez)
   * ostaju sakrivene dok vlasnik ne potvrdi kako se mere; tada je dovoljno staviti `true`.
   */
  show: boolean;
};

export const MEASURES: Record<MeasureKey, Measure> = {
  belt: { point: "A", short: "Struk", label: "Obim struka", half: true, show: true },
  hip: { point: "B", short: "Kukovi", label: "Obim kukova", half: true, show: true },
  thigh: { point: "C", short: "Butina", label: "Obim butine", half: true, show: true },
  knee: { point: "D", short: "Koleno", label: "Obim kolena", half: true, show: true },
  hem: { point: "E", short: "Donji obim", label: "Donji obim nogavice", half: true, show: true },
  inseam: { point: "H", short: "Dužina", label: "Dužina nogavice (unutrašnji šav)", half: false, show: true },
  frontRise: { point: "F", short: "Prednja dubina", label: "Prednja dubina", half: false, show: false },
  backRise: { point: "G", short: "Zadnja dubina", label: "Zadnja dubina", half: false, show: false },
  beltHeight: { point: "I", short: "Visina pojasa", label: "Visina pojasa", half: false, show: false },
};

/** Redosled kolona u tabeli. */
export const MEASURE_ORDER: readonly MeasureKey[] = [
  "belt",
  "hip",
  "thigh",
  "knee",
  "hem",
  "inseam",
  "frontRise",
  "backRise",
  "beltHeight",
];

export type FitChart = {
  /** Isto ime kao `products.fit`. */
  fit: string;
  /** Izvor, za evidenciju (ne prikazuje se kupcu). */
  source: string;
  /** Brojevi, redom kolona na listu; i oni koje ne prodajemo (npr. 30). */
  sizes: readonly string[];
  /** Vrednosti sa lista, istim redom kao `sizes`. */
  values: Partial<Record<MeasureKey, readonly number[]>>;
};

// Cropped: list „Slim CROPED EXT“ od 27. 12. 2022 (proleće–leto), kolone „Wanted“; prva kolona
// (broj 30) na listu stoji pod „Tolerance“. Džep na listu: širina 16,2 cm, dužina 17,3 cm.
const CROPPED: FitChart = {
  fit: "Cropped",
  source: "Tehnički list „Slim CROPED EXT“, 27. 12. 2022 (proleće–leto)",
  sizes: ["30", "31", "32", "33", "34", "36", "38", "40"],
  values: {
    belt: [39.2, 40.4, 41.7, 42.9, 44.2, 46.7, 49.2, 51.7],
    hip: [48, 49.25, 50.5, 51.7, 53, 55.5, 58, 60.5],
    thigh: [28.6, 29.3, 30, 30.7, 31.4, 32.8, 34.2, 35.6],
    knee: [18, 18.5, 19, 19.5, 20, 20.8, 21.6, 22.4],
    // Kako piše na listu. Od broja 32 (14,5) do 33 (15,9) skok je 1,4 cm, a svuda drugde je 0,4
    // cm po broju (0,8 za dva): vlasnik treba da potvrdi da je 15,9 tačno.
    hem: [13.7, 14.1, 14.5, 15.9, 16.3, 17.1, 17.9, 18.7],
    // Na listu „front depth“ i „back depth“: ne piše se da li se mere sa pojasom.
    frontRise: [18.5, 19, 19.5, 20, 20.5, 21.2, 21.9, 22.6],
    backRise: [33, 33.5, 34, 34.5, 35, 35.9, 36.8, 37.7],
    // Na listu „step length“ (korak): unutrašnja dužina nogavice.
    inseam: [70, 70, 70, 70, 72, 72, 74, 74],
    beltHeight: [4, 4, 4, 4, 4, 4, 4, 4],
  },
};

const CHARTS = new Map<string, FitChart>([[CROPPED.fit, CROPPED]]);

export const chartFor = (fit?: string | null): FitChart | null => (fit ? (CHARTS.get(fit) ?? null) : null);

/** Krojevi za koje imamo tabelu mera. */
export const chartFits = () => [...CHARTS.keys()];

/** Vrednost sa lista za broj, kao što piše na listu (polovina za obime); null kad je nema. */
export function sheetValue(chart: FitChart, key: MeasureKey, size: string): number | null {
  const col = chart.sizes.indexOf(size);
  const v = col >= 0 ? chart.values[key]?.[col] : undefined;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** Mera za kupca: obimi su dvostruka mera sa lista (na jednu decimalu), dužine su kao na listu. */
export const shownValue = (key: MeasureKey, raw: number) =>
  MEASURES[key].half ? Math.round(raw * 20) / 10 : raw;

/** Mera farmerki kroja u broju, kako je vidi kupac; null kad kroj ili broj nemaju list. */
export function measureFor(fit: string | null | undefined, key: MeasureKey, size: string): number | null {
  const chart = chartFor(fit);
  const raw = chart ? sheetValue(chart, key, size) : null;
  return raw == null ? null : shownValue(key, raw);
}

/** 98.5 → „98,5“. */
export const numberCm = (cm: number) => String(cm).replace(".", ",");

export type ChartTable = {
  fit: string;
  columns: { key: MeasureKey; short: string; label: string }[];
  /** Red po broju; `cells` su istim redom kao `columns` (null kad mere nema). */
  rows: { size: string; cells: (number | null)[] }[];
};

/**
 * Tabela za kupca: samo brojevi koje model ima i samo mere koje se prikazuju. Null kad kroj
 * nema list, pa sajt ne prikazuje ništa.
 */
export function chartTable(fit: string | null | undefined, sizes: readonly string[]): ChartTable | null {
  const chart = chartFor(fit);
  if (!chart) return null;
  const columns = MEASURE_ORDER.filter((key) => MEASURES[key].show && chart.values[key]).map((key) => ({
    key,
    short: MEASURES[key].short,
    label: MEASURES[key].label,
  }));
  const rows = [...new Set(sizes)]
    .filter((size) => chart.sizes.includes(size))
    .map((size) => ({ size, cells: columns.map((c) => measureFor(chart.fit, c.key, size)) }));
  return columns.length && rows.length ? { fit: chart.fit, columns, rows } : null;
}

/**
 * Mere za savetnik: „struk 88,4 · kukovi 106 · …“ bez dužine nogavice (nju savetnik piše
 * posebno, jer je vlasnikov unos u adminu jači od liste). Null kad kroj ili broj nemaju list.
 */
export function measuresLine(fit: string | null | undefined, size: string): string | null {
  const table = chartTable(fit, [size]);
  if (!table) return null;
  const parts = table.columns.flatMap((c, i) => {
    const v = table.rows[0].cells[i];
    return c.key === "inseam" || v == null ? [] : [`${c.short.toLowerCase()} ${numberCm(v)}`];
  });
  return parts.length ? parts.join(" · ") : null;
}

/**
 * Dužina nogavice modela po broju (cm). Unos vlasnika u adminu (`products.inseam_cm`) ima
 * prednost; gde ga nema, važi tabela mera kroja. Bez ijednog od ta dva izvora null, pa sajt o
 * dužini ćuti.
 */
export function inseamsFor(product: {
  fit?: string | null;
  sizes: readonly string[];
  inseam_cm?: unknown;
}): Record<string, number> | null {
  const out: Record<string, number> = {};
  for (const size of product.sizes) {
    const cm = inseamFor(product.inseam_cm, size) ?? measureFor(product.fit, "inseam", size);
    if (cm != null) out[size] = cm;
  }
  return Object.keys(out).length ? out : null;
}
