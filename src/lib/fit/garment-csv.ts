// Mere u Excel i nazad. Izvoz se otvara pravo u srpskom Excelu (tačka-zarez, UTF-8 sa oznakom,
// decimalni zarez), a uvoz prima i ono što Excel sačuva na svoj način (zarez ili tab, Windows-1250,
// tačka u brojevima). Ništa se ne upisuje pre pregleda: šta je novo, šta se menja, a šta ne valja.
import {
  FIELD_KEYS,
  MEASURES,
  STATUSES,
  TEXTS,
  bySize,
  changedFields,
  emptyRow,
  fieldLabel,
  formatDate,
  formatNum,
  growthProblems,
  hasMeasure,
  parseDate,
  parseNum,
  patternLabel,
  patternOf,
  patternsOf,
  rowKey,
  rowProblems,
  sizesOfPattern,
  statusLabel,
  toInput,
  todayInSerbia,
  type FieldKey,
  type GarmentInput,
  type MeasuredProduct,
  type Problem,
} from "./garment-rows";
import type { GarmentRow } from "./types";

type Column = {
  key: FieldKey | "sku" | "name" | "pattern" | "size";
  header: string;
  /** Drugi nazivi koje uvoz prepoznaje (bez kvačica, malim slovima). */
  also?: string[];
};

const ALSO: Partial<Record<FieldKey, string[]>> = {
  waist_flat: ["pojas", "obim pojasa", "sirina pojasa", "struk"],
  waist_relaxed: ["opusten pojas"],
  waist_stretched: ["rastegnut pojas", "pojas rastegnuto"],
  hip: ["obim bokova", "kukovi", "sirina u kukovima"],
  thigh: ["obim butine", "sirina butine", "butine"],
  hem: ["nogavica", "sirina nogavice"],
  front_rise: ["prednji sed"],
  back_rise: ["zadnji sed"],
  inseam: ["unutrasnja duzina", "unutrasnja duzina nogavice", "duzina nogavice", "korak"],
  outseam: ["spoljna duzina"],
  elasticity_pct: ["rastezanje"],
  recovery_pct: ["povratak materijala"],
  composition: ["materijal", "sastav materijala"],
  wash: ["pranje", "obrada"],
  batch: ["serija proizvodnje", "partija"],
  measured_at: ["datum", "izmereno"],
};

export const COLUMNS: Column[] = [
  { key: "sku", header: "SKU", also: ["sifra", "model"] },
  { key: "name", header: "Naziv" },
  { key: "pattern", header: "Kroj", also: ["sablon"] },
  { key: "size", header: "Broj", also: ["velicina"] },
  ...FIELD_KEYS.map((key) => ({ key, header: fieldLabel(key), also: ALSO[key] })),
];

// --- Izvoz ------------------------------------------------------------------

/**
 * Tekst koji počinje znakom formule Excel bi izvršio. Apostrof ispred ga ostavlja običnim tekstom,
 * a uvoz ga skida.
 */
const FORMULA = /^\s*[=+\-@\t\r＝＋－＠]/;
export const safeText = (s: string) => (FORMULA.test(s) ? `'${s}` : s);
const unsafeText = (s: string) => (s.startsWith("'") && FORMULA.test(s.slice(1)) ? s.slice(1) : s);

const cell = (s: string) => (/[;,\t"\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

function cellsOf(row: GarmentInput, sku: string, name: string): string[] {
  return COLUMNS.map(({ key }) => {
    if (key === "sku") return cell(safeText(sku));
    if (key === "name") return cell(safeText(name));
    if (key === "pattern") return cell(safeText(patternLabel(row.pattern_id)));
    if (key === "size") return cell(safeText(row.size));
    if (key === "status") return cell(statusLabel(row.status));
    if (key === "measured_at") return formatDate(row.measured_at);
    const v = row[key];
    return typeof v === "number" ? formatNum(v) : cell(safeText(v ?? ""));
  });
}

/**
 * Sve mere, a za krojeve i brojeve koji ih nemaju prazni redovi: isti fajl služi i kao obrazac za
 * merenje. Prazan red se pri uvozu preskače.
 */
export function toCsv(products: MeasuredProduct[], rows: GarmentRow[]): string {
  const byId = new Map(products.map((p) => [p.id, p]));
  const at = new Map(rows.map((r) => [rowKey(r), r]));
  const lines = [COLUMNS.map((c) => cell(c.header))];
  for (const pattern of patternsOf(products, rows)) {
    for (const size of sizesOfPattern(pattern, products, rows)) {
      const row = at.get(rowKey({ product_id: null, pattern_id: pattern, size }));
      lines.push(cellsOf(row ? toInput(row) : emptyRow({ pattern_id: pattern }, size), "", ""));
    }
  }
  const own = rows
    .filter((r) => r.product_id)
    .sort((a, b) => (a.sku ?? "").localeCompare(b.sku ?? "") || bySize(a.size, b.size));
  for (const r of own) {
    const p = byId.get(r.product_id!);
    lines.push(cellsOf(toInput(r), p?.sku ?? r.sku ?? "", p?.name ?? ""));
  }
  return `\ufeff${lines.map((l) => l.join(";")).join("\r\n")}\r\n`;
}

// --- Čitanje fajla ----------------------------------------------------------

/** Excel na našem Windowsu čuva „CSV“ kao Windows-1250, a „Unicode tekst“ kao UTF-16. */
export function decodeCsv(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1250").decode(bytes);
  }
}

/** Znak između kolona, po prvom redu; kad su izjednačeni, naš Excel piše tačku-zarez. */
function separatorOf(text: string): string {
  const count: Record<string, number> = { ";": 0, "\t": 0, ",": 0 };
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && (ch === "\n" || ch === "\r")) break;
    else if (!quoted && ch in count) count[ch]++;
  }
  return Object.entries(count).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/** Redovi i ćelije, sa navodnicima. Broj reda je onaj koji Excel prikazuje levo. */
export function readCsv(source: string): { cells: string[][]; error: string | null } {
  const text = source.replace(/^\ufeff/, "").replace(/^sep=.\r?\n/i, "");
  const sep = separatorOf(text);
  const cells: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  const endCell = () => {
    row.push(value);
    value = "";
  };
  const endRow = () => {
    endCell();
    cells.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') value += ch;
      else if (text[i + 1] === '"') {
        value += '"';
        i++;
      } else quoted = false;
    } else if (ch === '"' && !value.trim()) {
      value = "";
      quoted = true;
    } else if (ch === sep) endCell();
    else if (ch === "\n") endRow();
    else if (ch === "\r") {
      if (text[i + 1] !== "\n") endRow();
    } else value += ch;
  }
  if (quoted)
    return { cells: [], error: "Fajl nije ispravan: jedan navodnik je otvoren, a nije zatvoren." };
  if (value || row.length) endRow();
  return { cells, error: null };
}

const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** „12.maj“ i „12.05.2026.“: Excel je decimalni broj pročitao kao datum. */
const LIKE_DATE = /^\d{1,2}[.\-\s]*[a-zčćžšđ]{3}|^\d{1,2}[./]\d{1,2}[./]/i;

// --- Pregled ----------------------------------------------------------------

export type PreviewKind = "novo" | "izmena" | "isto" | "greska";
export type PreviewRow = {
  /** Broj reda u Excelu. */
  line: number;
  kind: PreviewKind;
  /** Kroj ili model, kako ga vlasnik zove. */
  title: string;
  size: string;
  changes: { field: FieldKey; from: string; to: string }[];
  problems: (Problem & { column: string | null })[];
  /** Šta bi se upisalo; null kad red ima grešku. */
  row: GarmentInput | null;
};
export type CsvPreview = {
  /** Greška zbog koje fajl ne može da se pročita. */
  error: string | null;
  notes: string[];
  rows: PreviewRow[];
  counts: Record<PreviewKind, number>;
  /** Prazni redovi obrasca, preskočeni. */
  blank: number;
};

const EMPTY_COUNTS = (): CsvPreview["counts"] => ({ novo: 0, izmena: 0, isto: 0, greska: 0 });
const failed = (error: string): CsvPreview => ({
  error,
  notes: [],
  rows: [],
  counts: EMPTY_COUNTS(),
  blank: 0,
});

export const MAX_CSV_BYTES = 2_000_000;
const MAX_ROWS = 2000;

export function shown(field: FieldKey, r: GarmentInput): string {
  if (field === "status") return statusLabel(r.status);
  if (field === "measured_at") return formatDate(r.measured_at);
  const v = r[field];
  return typeof v === "number" ? formatNum(v) : (v ?? "");
}

export function previewCsv(
  source: string,
  products: MeasuredProduct[],
  existing: GarmentRow[],
  today = todayInSerbia(),
): CsvPreview {
  const { cells, error } = readCsv(source);
  if (error) return failed(error);
  const head = cells.findIndex((r) => r.some((c) => c.trim()));
  if (head < 0) return failed("Fajl je prazan.");
  if (cells.length - head - 1 > MAX_ROWS)
    return failed(`Fajl ima više od ${MAX_ROWS} redova. Podeli ga na delove.`);

  // Zaglavlje
  const notes: string[] = [];
  const names = new Map<string, Column>();
  for (const c of COLUMNS) [c.header, ...(c.also ?? [])].forEach((n) => names.set(plain(n), c));
  const place = new Map<Column["key"], number>();
  const headers = cells[head].map((h) => h.trim());
  for (const [i, h] of headers.entries()) {
    if (!h) continue;
    const c = names.get(plain(h));
    if (!c) notes.push(`Kolona „${h}“ nije prepoznata i preskočena je.`);
    else if (place.has(c.key)) return failed(`Kolona „${c.header}“ postoji dva puta u fajlu.`);
    else place.set(c.key, i);
  }
  if (!place.has("size") || !(place.has("sku") || place.has("pattern")))
    return failed(
      "Prvi red mora da sadrži nazive kolona, bar „Broj“ i „Kroj“ ili „SKU“. Najlakše je da kreneš od fajla koji preuzmeš ovde.",
    );
  const columnOf = (field: Problem["field"]): string | null => {
    const key = field === "product_id" ? "sku" : field === "pattern_id" ? "pattern" : field;
    const i = key == null ? undefined : place.get(key);
    return i == null ? null : headers[i];
  };

  const bySku = new Map(products.map((p) => [p.sku.trim().toLowerCase(), p]));
  const patterns = patternsOf(products, existing);
  const byPattern = new Map(
    patterns.flatMap((p) => [p, patternLabel(p)].map((n) => [plain(n), p])),
  );
  const saved = new Map(existing.map((r) => [rowKey(r), toInput(r)]));

  const now = new Map(saved);
  const patternKey = (pattern_id: string, size: string) =>
    rowKey({ product_id: null, pattern_id, size });

  const rows: PreviewRow[] = [];
  const keys: (string | null)[] = [];
  let blank = 0;

  for (let i = head + 1; i < cells.length; i++) {
    const raw = cells[i];
    if (!raw.some((c) => c.trim())) continue;
    const text = (key: Column["key"]) => unsafeText((raw[place.get(key) ?? -1] ?? "").trim());
    const problems: Problem[] = [];
    const wrong = (field: Problem["field"], message: string) =>
      problems.push({ field, text: message, level: "greska" });

    const sku = text("sku");
    const product = sku ? bySku.get(sku.toLowerCase()) : undefined;
    const patternText = text("pattern");
    let pattern = patternText ? byPattern.get(plain(patternText)) : undefined;
    if (sku && !product) wrong("product_id", `Model „${sku}“ ne postoji u katalogu.`);
    if (patternText && !pattern)
      wrong(
        "pattern_id",
        `Kroj „${patternText}“ ne postoji. Krojevi su: ${patterns.map(patternLabel).join(", ")}.`,
      );
    if (!sku && !patternText)
      wrong("pattern_id", "Upiši kroj, ili SKU kad je mera samo za jedan model.");
    if (product) {
      const own = patternOf(product);
      if (pattern && pattern !== own)
        wrong(
          "pattern_id",
          `Model ${product.sku} je kroj ${patternLabel(own)}, a u fajlu piše ${patternLabel(pattern)}.`,
        );
      pattern = own;
    }

    const size = text("size");
    const known = product
      ? product.sizes
      : pattern
        ? sizesOfPattern(pattern, products, existing)
        : null;
    if (!size) wrong("size", "Nedostaje broj.");
    else if (known && !known.includes(size))
      wrong(
        "size",
        `Broj ${size} ne postoji za ${product ? `model ${product.sku}` : "ovaj kroj"} (ima ${known.join(", ")}).`,
      );

    const title = product
      ? `${product.sku} ${product.name === product.sku ? "" : product.name}`.trim()
      : pattern
        ? patternLabel(pattern)
        : sku || patternText || "Nepoznato";
    const key =
      pattern && size && !(sku && !product)
        ? rowKey({ product_id: product?.id ?? null, pattern_id: pattern, size })
        : null;
    const before = key ? (saved.get(key) ?? null) : null;
    // Kolona koje nema u fajlu ne dira postojeću vrednost; prazna ćelija je briše.
    const row: GarmentInput = {
      ...(before ?? emptyRow({ pattern_id: pattern ?? "", product }, size)),
      pattern_id: pattern ?? "",
    };
    const filled = FIELD_KEYS.some((k) => k !== "status" && text(k));

    if (raw.slice(headers.length).some((c) => c.trim()))
      wrong(
        null,
        "Red ima više kolona nego prvi red. Ako su kolone odvojene zarezom, broj sa decimalnim zarezom mora biti u navodnicima.",
      );
    for (const m of MEASURES) {
      if (!place.has(m.key)) continue;
      const v = parseNum(text(m.key));
      if (v === undefined)
        wrong(
          m.key,
          `„${text(m.key)}“ nije broj.${LIKE_DATE.test(text(m.key)) ? " Excel ga je verovatno pretvorio u datum." : ""}`,
        );
      else row[m.key] = v;
    }
    for (const t of TEXTS) if (place.has(t.key)) row[t.key] = text(t.key) || null;
    if (place.has("measured_at")) {
      const d = parseDate(text("measured_at"));
      if (d === undefined)
        wrong("measured_at", `„${text("measured_at")}“ nije datum. Upiši ga kao 29.12.2026.`);
      else row.measured_at = d;
    }
    if (place.has("status")) {
      const s = plain(text("status"));
      const found = STATUSES.find((x) => plain(x.label) === s || plain(x.value) === s);
      if (found) row.status = found.value;
      else if (s)
        wrong(
          "status",
          `Status „${text("status")}“ ne postoji. Može: ${STATUSES.map((x) => x.label).join(", ")}.`,
        );
      else row.status = before?.status ?? "procena";
    }

    // Red obrasca u koji ništa nije upisano.
    if (!filled && !problems.length) {
      if (!before || !hasMeasure(before)) {
        blank++;
        continue;
      }
      wrong(
        null,
        "Red je prazan, a mere već postoje. Za brisanje koristi dugme „Obriši“ u tabeli.",
      );
    }
    // Krojevi su u izvozu pre modela, pa izuzetak vidi i mere kroja iz istog fajla.
    const base = product && pattern ? (now.get(patternKey(pattern, size)) ?? null) : null;
    problems.push(...rowProblems(row, today, base));
    if (key) now.set(key, row);

    const changes = before
      ? changedFields(before, row).map((field) => ({
          field,
          from: shown(field, before),
          to: shown(field, row),
        }))
      : [];
    if (before?.status === "provereno" && row.status !== "provereno")
      problems.push({
        field: "status",
        text: "Ovaj red je sada proveren, a posle upisa više ne bi bio.",
        level: "upozorenje",
      });
    rows.push({
      line: i + 1,
      kind: !before ? "novo" : changes.length ? "izmena" : "isto",
      title,
      size: size || "?",
      changes,
      problems: problems.map((p) => ({ ...p, column: columnOf(p.field) })),
      row,
    });
    keys.push(key);
  }

  // Isti kroj ili model i broj dva puta: ne znamo koji je tačan, pa ne upisujemo nijedan.
  const lines = new Map<string, number[]>();
  keys.forEach((k, i) => k && lines.set(k, [...(lines.get(k) ?? []), i]));
  for (const same of lines.values()) {
    if (same.length < 2) continue;
    for (const i of same) {
      const others = same.filter((x) => x !== i).map((x) => rows[x].line);
      rows[i].problems.push({
        field: "size",
        column: columnOf("size"),
        level: "greska",
        text: `Isti ${rows[i].row?.product_id ? "model" : "kroj"} i broj su i u redu ${others.join(", ")}. Ostavi samo jedan.`,
      });
    }
  }
  for (const r of rows) {
    if (!r.problems.some((p) => p.level === "greska")) continue;
    r.kind = "greska";
    r.row = null;
  }

  // Brojevi moraju da rastu; gleda se stanje kakvo bi bilo posle upisa.
  const after = new Map(saved);
  rows.forEach((r, i) => r.row && keys[i] && after.set(keys[i], r.row));
  const groupOf = (r: GarmentInput) => r.product_id ?? `k:${r.pattern_id}`;
  const groups = new Map<string, GarmentInput[]>();
  for (const r of after.values()) groups.set(groupOf(r), [...(groups.get(groupOf(r)) ?? []), r]);
  // Upozorenje ide uz red koji se menja (nepromenjeni se u pregledu ne vide).
  const changing = rows.flatMap((r) =>
    r.row && r.kind !== "isto" ? [{ preview: r, group: groupOf(r.row) }] : [],
  );
  for (const group of new Set(changing.map((c) => c.group))) {
    const inGroup = changing.filter((c) => c.group === group).map((c) => c.preview);
    for (const { size, problem } of growthProblems(groups.get(group) ?? [])) {
      const target = inGroup.find((r) => r.size === size) ?? inGroup[0];
      target.problems.push({ ...problem, column: columnOf(problem.field) });
    }
  }

  const counts = EMPTY_COUNTS();
  rows.forEach((r) => counts[r.kind]++);
  return { error: null, notes, rows, counts, blank };
}

/** Redovi za upis: novi i izmenjeni. */
export const rowsToSave = (p: CsvPreview): GarmentInput[] =>
  p.rows.flatMap((r) => (r.row && (r.kind === "novo" || r.kind === "izmena") ? [r.row] : []));
