// Administracija, „Mere“: prave mere gotovih komada po kroju i broju, sa izuzetkom za pojedini model.
// Sve provere su u garment-rows.ts i garment-csv.ts; ovde je samo prikaz. Mere su poslovna tajna i
// stižu isključivo prijavljenom adminu.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Download, Trash2, Upload } from "lucide-react";
import { adminListProducts } from "@/lib/admin.functions";
import {
  deleteGarmentMeasurement,
  listGarmentMeasurements,
  saveGarmentMeasurements,
  type GarmentList,
} from "@/lib/fit/garment-admin.functions";
import {
  MAX_CSV_BYTES,
  decodeCsv,
  previewCsv,
  rowsToSave,
  toCsv,
  type CsvPreview,
  type PreviewRow,
} from "@/lib/fit/garment-csv";
import {
  MEASURES,
  STATUSES,
  TEXTS,
  bySize,
  draftOf,
  draftValue,
  emptyRow,
  fieldLabel,
  findGaps,
  formatDate,
  growthProblems,
  isDirty,
  overrideFrom,
  patternLabel,
  patternOf,
  patternsOf,
  readDraft,
  rowKey,
  sizesOfPattern,
  statusLabel,
  toInput,
  todayInSerbia,
  type Draft,
  type FieldKey,
  type GarmentInput,
  type Gap,
  type MeasuredProduct,
  type Problem,
} from "@/lib/fit/garment-rows";
import type { GarmentRow } from "@/lib/fit/types";

/** Isto uputstvo koje dobija kupac: proizvodnja i kupac moraju da mere na isti način. */
const GUIDE = [
  [
    "Pojas",
    "Zakopčaj farmerke, položi ih na ravnu površinu i izmeri pojas od jednog do drugog kraja bez rastezanja.",
  ],
  ["Bokovi", "Izmeri širinu na najširem mestu sedala, od jednog do drugog kraja, ravno na stolu."],
  ["Butina", "Izmeri širinu nogavice 2 cm ispod prepona."],
  ["Dužina", "Izmeri unutrašnji šav od prepona do kraja nogavice."],
];

const FIELDS: { key: FieldKey; label: string; hint?: string }[] = [
  ...MEASURES.map((m) => ({ key: m.key, label: `${m.label} (${m.unit})`, hint: m.hint })),
  ...TEXTS.map((t) => ({ key: t.key, label: t.label })),
  { key: "status", label: "Status" },
  { key: "measured_at", label: "Datum merenja" },
];
/** Isto za sve brojeve najčešće: tolerancija, sastav, pranje, serija, status i datum. */
const SAME_FOR_ALL: FieldKey[] = [
  "tolerance_cm",
  "composition",
  "wash",
  "batch",
  "status",
  "measured_at",
];

const small = "btn-outline text-xs px-3 py-2 disabled:opacity-40";
const eyebrow = "text-xs uppercase tracking-wider text-muted-foreground";
const errorText = (e: unknown) => (e instanceof Error ? e.message : "Greška. Pokušaj ponovo.");
const count = (n: number, one: string, few: string, many: string) => {
  const [d, h] = [n % 10, n % 100];
  return `${n} ${d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many}`;
};
const rowsWord = (n: number) => count(n, "red", "reda", "redova");

export function MeasurementsTab() {
  const fetchList = useServerFn(listGarmentMeasurements);
  const fetchProducts = useServerFn(adminListProducts);
  const save = useServerFn(saveGarmentMeasurements);
  const remove = useServerFn(deleteGarmentMeasurement);

  const [list, setList] = useState<GarmentList | null>(null);
  const [products, setProducts] = useState<MeasuredProduct[]>([]);
  const [target, setTarget] = useState("");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [csv, setCsv] = useState<{ name: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const load = useCallback(async () => setList(await fetchList({})), [fetchList]);
  useEffect(() => {
    Promise.all([load(), fetchProducts({}).then((p) => setProducts(p as MeasuredProduct[]))]).catch(
      (e) => setMessage({ text: errorText(e), bad: true }),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = useMemo(() => (list?.available ? list.rows : []), [list]);
  const patterns = useMemo(() => patternsOf(products, rows), [products, rows]);
  const gaps = useMemo(() => findGaps(products, rows), [products, rows]);
  const preview = useMemo(
    () => (csv ? previewCsv(csv.text, products, rows) : null),
    [csv, products, rows],
  );
  const dirty = Object.values(drafts).filter(isDirty);
  const chosen = target || (patterns.length ? `k:${patterns[0]}` : "");

  const run = async (job: () => Promise<string | null>) => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await job();
      if (text) setMessage({ text });
    } catch (e) {
      setMessage({ text: errorText(e), bad: true });
    } finally {
      setBusy(false);
    }
  };
  /** Vraća true kad je upisano. */
  const write = async (input: GarmentInput[]): Promise<number | null> => {
    if (!list?.available) return null;
    const r = await save({ data: { version: list.version, rows: input } });
    await load();
    if (!r.available) throw new Error("Baza za mere još nije uključena.");
    if (r.stale)
      throw new Error(
        "Mere su u međuvremenu promenjene na drugom mestu. Učitano je novo stanje: proveri svoje izmene i sačuvaj ponovo.",
      );
    return r.changed;
  };

  const saveDrafts = () =>
    run(async () => {
      const read = dirty.map((d) => readDraft(d));
      const wrong = read.find((r) => r.problems.some((p) => p.level === "greska"));
      if (wrong) {
        const name = wrong.row.product_id
          ? (products.find((p) => p.id === wrong.row.product_id)?.sku ?? "model")
          : patternLabel(wrong.row.pattern_id);
        throw new Error(
          `Nije sačuvano. ${name}, broj ${wrong.row.size}: ${wrong.problems.find((p) => p.level === "greska")!.text}`,
        );
      }
      const changed = await write(read.map((r) => r.row));
      setDrafts({});
      return changed == null ? null : `Sačuvano: ${rowsWord(changed)}.`;
    });

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([toCsv(products, rows)], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `exit-mere-${todayInSerbia()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!list)
    return (
      <div className="text-muted-foreground" role="status">
        {message?.text ?? "Učitavam mere…"}
      </div>
    );

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <div className={eyebrow}>Mere gotovih komada</div>
          <div className="text-lg font-semibold">
            {list.available
              ? `${rowsWord(rows.length)}, provereno ${rows.filter((r) => r.status === "provereno").length}`
              : "Čeka bazu"}
          </div>
          {list.available && (
            <div className="text-xs text-muted-foreground mt-1">
              Verzija mera {list.version}. Izmena stiže u preporuku na sajtu za nekoliko minuta.
            </div>
          )}
        </div>
        <div className="flex gap-2 flex-wrap">
          <button type="button" onClick={download} disabled={!products.length} className={small}>
            <Download className="w-3 h-3" /> {list.available ? "Preuzmi CSV" : "Prazan obrazac"}
          </button>
          {list.available && (
            <label
              className={`btn-outline text-xs px-3 py-2 cursor-pointer focus-within:outline-2 ${dirty.length ? "opacity-40" : ""}`}
            >
              <Upload className="w-3 h-3" /> Učitaj CSV
              <input
                type="file"
                accept=".csv,.txt,.tsv,text/csv"
                className="sr-only"
                disabled={busy || dirty.length > 0}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setMessage(null);
                  if (file.size > MAX_CSV_BYTES)
                    return setMessage({ text: "Fajl je prevelik za spisak mera.", bad: true });
                  setCsv({
                    name: file.name,
                    text: decodeCsv(new Uint8Array(await file.arrayBuffer())),
                  });
                }}
              />
            </label>
          )}
        </div>
      </div>

      {message && (
        <p
          role={message.bad ? "alert" : "status"}
          className={`text-sm border-l-2 pl-3 ${message.bad ? "border-destructive text-destructive" : "border-foreground"}`}
        >
          {message.text}
        </p>
      )}

      {!list.available && (
        <p className="border border-border bg-card p-5 text-sm leading-relaxed">
          Deo baze za mere još nije uključen. Uključiće se sam sa sledećim objavljivanjem sajta, a
          postojeći tehnički listovi će tada već biti upisani. Do tada možeš da preuzmeš prazan
          obrazac i kreneš sa merenjem.
        </p>
      )}

      {preview && csv && (
        <Preview
          name={csv.name}
          preview={preview}
          busy={busy}
          onCancel={() => setCsv(null)}
          onSave={() =>
            run(async () => {
              const changed = await write(rowsToSave(preview));
              setCsv(null);
              return changed == null ? null : `Upisano iz fajla: ${rowsWord(changed)}.`;
            })
          }
        />
      )}

      {list.available && chosen && !preview && (
        <Editor
          key={chosen}
          target={chosen}
          onTarget={setTarget}
          products={products}
          patterns={patterns}
          rows={rows}
          drafts={drafts}
          setDrafts={(next) => {
            setMessage(null);
            setDrafts(next);
          }}
          busy={busy}
          onDelete={(row, name) => {
            const after = row.product_id
              ? "Za ovaj model će opet važiti mere kroja."
              : "Bez mera kroja sajt za taj broj ne može da da preporuku.";
            if (!confirm(`Obrisati mere: ${name}, broj ${row.size}? ${after}`)) return;
            void run(async () => {
              await remove({ data: { id: row.id } });
              setDrafts(({ [rowKey(row)]: _gone, ...rest }) => rest);
              await load();
              return `Obrisano: ${name}, broj ${row.size}.`;
            });
          }}
        />
      )}

      {dirty.length > 0 && !preview && (
        <div className="sticky bottom-0 z-10 border border-foreground bg-background p-4 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-sm font-semibold">Nesačuvano: {rowsWord(dirty.length)}</span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              className={small}
              onClick={() => confirm("Odbaciti sve nesačuvane izmene?") && setDrafts({})}
            >
              Odbaci
            </button>
            <button
              type="button"
              disabled={busy}
              className="btn-primary text-xs px-4 py-2 disabled:opacity-40"
              onClick={saveDrafts}
            >
              {busy ? "Čuvam…" : "Sačuvaj"}
            </button>
          </div>
        </div>
      )}

      {list.available && !preview && (
        <Gaps
          gaps={gaps}
          onOpen={(t) => {
            setTarget(t);
            document.getElementById("mere-tabela")?.scrollIntoView({ block: "start" });
          }}
        />
      )}

      <section className="border border-border p-5" aria-labelledby="mere-kako">
        <h2 id="mere-kako" className="font-semibold">
          Kako se meri
        </h2>
        <p className="text-sm text-muted-foreground mt-1">
          Uvek gotov komad, posle pranja i završne obrade. Širine se upisuju ravno, kako leže na
          stolu, nikad kao obim. Kupac dobija isto uputstvo.
        </p>
        <ol className="mt-4 grid sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
          {GUIDE.map(([name, how]) => (
            <li key={name}>
              <span className="font-semibold">{name}.</span> {how}
            </li>
          ))}
        </ol>
        <p className="text-xs text-muted-foreground mt-4">
          Mere su poslovna tajna. Kupac vidi samo broj i opis, a preuzeti CSV ne šalji van
          proizvodnje.
        </p>
      </section>
    </div>
  );
}

// --- Tabela -----------------------------------------------------------------

type Column = {
  size: string;
  key: string;
  saved: GarmentRow | null;
  /** null: model za ovaj broj nema svoj red, prikazuju se mere kroja. */
  draft: Draft | null;
  pattern: GarmentRow | null;
};

function Editor({
  target,
  onTarget,
  products,
  patterns,
  rows,
  drafts,
  setDrafts,
  busy,
  onDelete,
}: {
  target: string;
  onTarget: (t: string) => void;
  products: MeasuredProduct[];
  patterns: string[];
  rows: GarmentRow[];
  drafts: Record<string, Draft>;
  setDrafts: React.Dispatch<React.SetStateAction<Record<string, Draft>>>;
  busy: boolean;
  onDelete: (row: GarmentRow, name: string) => void;
}) {
  const table = useRef<HTMLTableElement>(null);
  const product = target.startsWith("m:")
    ? (products.find((p) => p.id === target.slice(2)) ?? null)
    : null;
  const pattern = product ? patternOf(product) : target.slice(2);
  const name = product ? product.sku : patternLabel(pattern);
  const at = new Map(rows.map((r) => [rowKey(r), r]));

  const own = product ? rows.filter((r) => r.product_id === product.id).map((r) => r.size) : [];
  const sizes = product
    ? [...new Set([...product.sizes, ...own])].sort(bySize)
    : sizesOfPattern(pattern, products, rows);
  const columns: Column[] = sizes.map((size) => {
    const patternRow = at.get(rowKey({ product_id: null, pattern_id: pattern, size })) ?? null;
    const key = rowKey({ product_id: product?.id ?? null, pattern_id: pattern, size });
    const saved = at.get(key) ?? null;
    const draft =
      drafts[key] ??
      (saved
        ? draftOf(toInput(saved), false)
        : product
          ? null
          : draftOf(emptyRow({ pattern_id: pattern }, size), true));
    return { size, key, saved, draft, pattern: patternRow };
  });

  const edit = (cols: Column[], field: FieldKey, value: string) =>
    setDrafts((all) => {
      const next = { ...all };
      for (const c of cols) {
        const d = next[c.key] ?? c.draft;
        if (!d) continue;
        const values = { ...d.values, [field]: value };
        // Provereno se odnosi na dan merenja; današnji je najčešći, a može da se promeni.
        if (field === "status" && value === "provereno" && !draftValue(d, "measured_at"))
          values.measured_at = todayInSerbia();
        next[c.key] = { ...d, values };
      }
      return next;
    });
  const makeOwn = (cols: Column[]) =>
    product &&
    setDrafts((all) => ({
      ...all,
      ...Object.fromEntries(
        cols
          .filter((c) => !c.draft)
          .map((c) => [c.key, draftOf(overrideFrom(c.pattern, product, c.size), true)]),
      ),
    }));

  const baseOf = (c: Column) => (product && c.pattern ? toInput(c.pattern) : null);
  const read = columns.map((c) =>
    c.draft && isDirty(c.draft) ? readDraft(c.draft, undefined, baseOf(c)) : null,
  );
  const growth = growthProblems(
    columns.flatMap((c, i) => (c.draft ? [read[i]?.row ?? c.draft.base] : [])),
  );
  const problems: { size: string; problem: Problem }[] = [
    ...columns.flatMap((c, i) =>
      (read[i]?.problems ?? []).map((p) => ({ size: c.size, problem: p })),
    ),
    ...growth,
  ];
  const isBad = (size: string, field: FieldKey) =>
    problems.some(
      (p) => p.size === size && p.problem.field === field && p.problem.level === "greska",
    );
  const editable = columns.filter((c) => c.draft);
  const inherited = columns.filter((c) => !c.draft);
  /** Prvi upisan broj; prazno polje se nikad ne prepisuje preko upisanih. */
  const source = (field: FieldKey) => editable.find((c) => draftValue(c.draft!, field).trim());

  /** Enter i strelice gore-dole idu niz isti broj, kao u Excelu. */
  const move = (e: React.KeyboardEvent<HTMLInputElement>, col: number, line: number) => {
    const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" || e.key === "Enter" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    table.current?.querySelector<HTMLElement>(`[data-at="${col}-${line + step}"]`)?.focus();
  };

  return (
    <section id="mere-tabela" className="scroll-mt-40">
      <div className="flex items-end justify-between gap-4 flex-wrap mb-4">
        <label className="w-full sm:w-96">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
            Kroj ili model
          </span>
          <select
            className="input mt-1 w-full"
            value={target}
            onChange={(e) => onTarget(e.target.value)}
          >
            <optgroup label="Krojevi (važe za sve svoje modele)">
              {patterns.map((p) => (
                <option key={p} value={`k:${p}`}>
                  {patternLabel(p)}
                </option>
              ))}
            </optgroup>
            <optgroup label="Izuzetak za jedan model">
              {products.map((p) => (
                <option key={p.id} value={`m:${p.id}`}>
                  {p.sku}, {patternLabel(patternOf(p))}
                  {p.active === false ? " (povučen)" : ""}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        {product && inherited.length > 0 && (
          <button
            type="button"
            disabled={busy}
            className={small}
            onClick={() => makeOwn(inherited)}
          >
            Izuzetak za ovaj model
          </button>
        )}
      </div>

      {product && (
        <p className="text-sm text-muted-foreground mb-4">
          {inherited.length === columns.length
            ? `${product.name} nema svoje mere, pa važe mere kroja ${patternLabel(pattern)} (sivo). Ako se posle svog materijala ili pranja razlikuje, napravi izuzetak: mere kroja se prepišu, a ti ispraviš one koje su drugačije.`
            : `${product.name} ima svoje mere. Polje koje ostaviš prazno uzima se od kroja ${patternLabel(pattern)} (sivo u polju).`}
        </p>
      )}

      <div className="overflow-x-auto border border-border bg-card">
        <table ref={table} className="w-full text-sm border-collapse">
          <caption className="sr-only">Mere za {name}, po brojevima</caption>
          <thead>
            <tr className="border-b border-border">
              <th
                scope="col"
                className="sticky left-0 z-[1] bg-card text-left px-3 py-3 min-w-36 sm:min-w-52 text-xs uppercase tracking-wider text-muted-foreground font-semibold"
              >
                {name}
              </th>
              {columns.map((c, i) => (
                <th key={c.key} scope="col" className="px-2 py-3 min-w-32 border-l border-border">
                  <span className="text-base font-semibold tabular-nums">{c.size}</span>
                  {read[i] && <span className="ml-1 text-xs font-normal">izmenjeno</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {FIELDS.map((f, line) => (
              <tr key={f.key} className="border-b border-border">
                <th
                  scope="row"
                  className="sticky left-0 z-[1] bg-card text-left font-normal px-3 py-1.5"
                >
                  <span className="flex items-center justify-between gap-2">
                    <span>
                      {f.label}
                      {f.hint && (
                        <span className="hidden sm:block text-[11px] text-muted-foreground">
                          {f.hint}
                        </span>
                      )}
                    </span>
                    {SAME_FOR_ALL.includes(f.key) && editable.length > 1 && source(f.key) && (
                      <button
                        type="button"
                        className="text-[11px] underline text-muted-foreground min-h-11 whitespace-nowrap"
                        aria-label={`${f.label}: isto za sve brojeve kao za ${source(f.key)!.size}`}
                        onClick={() =>
                          edit(editable, f.key, draftValue(source(f.key)!.draft!, f.key))
                        }
                      >
                        isto za sve
                      </button>
                    )}
                  </span>
                </th>
                {columns.map((c, col) => (
                  <td key={c.key} className="border-l border-border p-0">
                    {c.draft ? (
                      <Cell
                        field={f.key}
                        label={`${f.label}, broj ${c.size}`}
                        value={draftValue(c.draft, f.key)}
                        placeholder={
                          product && c.pattern && MEASURES.some((m) => m.key === f.key)
                            ? inheritedText(c.pattern, f.key)
                            : "—"
                        }
                        bad={isBad(c.size, f.key)}
                        place={`${col}-${line}`}
                        onChange={(v) => edit([c], f.key, v)}
                        onKeyDown={(e) => move(e, col, line)}
                      />
                    ) : (
                      <span className="block px-2 text-center text-muted-foreground tabular-nums truncate max-w-40 mx-auto">
                        {c.pattern ? inheritedText(c.pattern, f.key) : "—"}
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th
                scope="row"
                className="sticky left-0 z-[1] bg-card text-left font-normal px-3 py-2 text-muted-foreground"
              >
                Poslednja izmena
              </th>
              {columns.map((c) => (
                <td key={c.key} className="border-l border-border px-2 py-2 text-center text-xs">
                  <div className="text-muted-foreground tabular-nums">
                    {c.saved
                      ? formatDate(c.saved.updated_at)
                      : c.draft
                        ? "nije upisano"
                        : "mera kroja"}
                  </div>
                  {c.saved ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="min-h-11 inline-flex items-center gap-1 text-destructive underline"
                      onClick={() => onDelete(c.saved!, name)}
                      aria-label={`Obriši mere za broj ${c.size}`}
                    >
                      <Trash2 className="w-3 h-3" /> Obriši
                    </button>
                  ) : c.draft && product ? (
                    <button
                      type="button"
                      className="min-h-11 underline"
                      onClick={() => setDrafts(({ [c.key]: _gone, ...rest }) => rest)}
                      aria-label={`Odustani od izuzetka za broj ${c.size}`}
                    >
                      Odustani
                    </button>
                  ) : !c.draft ? (
                    <button
                      type="button"
                      className="min-h-11 underline"
                      onClick={() => makeOwn([c])}
                      aria-label={`Napravi izuzetak za broj ${c.size}`}
                    >
                      Izuzetak
                    </button>
                  ) : null}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {problems.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm" aria-live="polite">
          {problems.map(({ size, problem }, i) => (
            <li
              key={i}
              className={problem.level === "greska" ? "text-destructive" : "text-muted-foreground"}
            >
              Broj {size}: {problem.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function inheritedText(row: GarmentRow, field: FieldKey): string {
  if (field === "status") return statusLabel(row.status);
  if (field === "measured_at") return formatDate(row.measured_at) || "—";
  return draftValue(draftOf(toInput(row), false), field) || "—";
}

function Cell({
  field,
  label,
  value,
  placeholder,
  bad,
  place,
  onChange,
  onKeyDown,
}: {
  field: FieldKey;
  label: string;
  value: string;
  /** Mera kroja koja važi dok je polje izuzetka prazno. */
  placeholder: string;
  bad: boolean;
  place: string;
  onChange: (v: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
}) {
  const shared = {
    "aria-label": label,
    "aria-invalid": bad || undefined,
    "data-at": place,
    value,
    className: `block w-full h-11 px-2 bg-transparent text-center tabular-nums focus-visible:outline-2 focus-visible:-outline-offset-2 ${bad ? "text-destructive font-semibold bg-destructive/10" : ""}`,
  };
  if (field === "status")
    return (
      <select {...shared} onChange={(e) => onChange(e.target.value)}>
        {STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    );
  if (field === "measured_at")
    return (
      <input
        {...shared}
        type="date"
        max={todayInSerbia()}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  const measure = MEASURES.some((m) => m.key === field);
  return (
    <input
      {...shared}
      inputMode={measure ? "decimal" : undefined}
      placeholder={placeholder}
      title={measure ? undefined : value}
      maxLength={measure ? 12 : TEXTS.find((t) => t.key === field)?.max}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={onKeyDown}
    />
  );
}

// --- Šta nedostaje ----------------------------------------------------------

function Gaps({ gaps, onOpen }: { gaps: Gap[]; onOpen: (target: string) => void }) {
  return (
    <section className="border border-border p-5" aria-labelledby="mere-nedostaju">
      <h2 id="mere-nedostaju" className="font-semibold">
        Nedostaju mere
      </h2>
      {gaps.length === 0 ? (
        <p className="text-sm text-muted-foreground mt-1">
          Svi krojevi imaju proverene mere za sve svoje brojeve.
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground mt-1">
            Bez mera sajt za taj model ne može da preporuči broj. Dok mere nisu proverene na gotovom
            komadu, preporuka se kupcu prikazuje kao procena.
          </p>
          <ul className="mt-4 divide-y divide-border">
            {gaps.map((g) => (
              <li
                key={g.pattern}
                className="py-3 grid sm:grid-cols-[12rem_1fr_auto] gap-x-6 gap-y-1 text-sm items-start"
              >
                <div>
                  <div className="font-semibold">{patternLabel(g.pattern)}</div>
                  <div className="text-xs text-muted-foreground">
                    {count(g.models, "model", "modela", "modela")}
                    {g.onPattern > 0 && g.onPattern < g.models
                      ? `, ${g.onPattern} bez svojih mera`
                      : ""}
                  </div>
                </div>
                <div className="space-y-1">
                  {g.missing.length > 0 && (
                    <div className="text-destructive">Nema mera: {g.missing.join(", ")}</div>
                  )}
                  {g.incomplete.map((x) => (
                    <div key={x.size}>
                      Broj {x.size} je nepotpun: {x.fields.map(fieldLabel).join(", ")}
                    </div>
                  ))}
                  {g.unverified.length > 0 && (
                    <div className="text-muted-foreground">
                      Nije provereno na komadu: {g.unverified.join(", ")}
                    </div>
                  )}
                  {g.products.map(({ product, sizes }) => (
                    <button
                      key={product.id}
                      type="button"
                      className="block min-h-11 underline text-left"
                      onClick={() => onOpen(`m:${product.id}`)}
                    >
                      {product.sku}, izuzetak nije proveren ili je nepotpun: {sizes.join(", ")}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={`${small} justify-self-start`}
                  onClick={() => onOpen(`k:${g.pattern}`)}
                  aria-label={`Otvori mere za ${patternLabel(g.pattern)}`}
                >
                  Otvori
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

// --- Pregled uvoza ----------------------------------------------------------

const KIND: Record<PreviewRow["kind"], string> = {
  novo: "Novo",
  izmena: "Izmena",
  isto: "Isto",
  greska: "Greška",
};

function Preview({
  name,
  preview,
  busy,
  onCancel,
  onSave,
}: {
  name: string;
  preview: CsvPreview;
  busy: boolean;
  onCancel: () => void;
  onSave: () => void;
}) {
  const { counts } = preview;
  const ready = counts.novo + counts.izmena;
  const order = { greska: 0, izmena: 1, novo: 2, isto: 3 };
  const visible = preview.rows
    .filter((r) => r.kind !== "isto")
    .sort((a, b) => order[a.kind] - order[b.kind] || a.line - b.line);
  return (
    <section className="border border-foreground p-5" aria-labelledby="mere-uvoz">
      <h2 id="mere-uvoz" className="font-semibold">
        Pregled pre upisa: {name}
      </h2>
      {preview.error ? (
        <p role="alert" className="text-sm text-destructive mt-2">
          {preview.error}
        </p>
      ) : (
        <>
          <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(["novo", "izmena", "isto", "greska"] as const).map((k) => (
              <div key={k} className="border border-border bg-card p-3">
                <dt className={eyebrow}>{KIND[k]}</dt>
                <dd
                  className={`text-2xl font-display font-bold tabular-nums ${k === "greska" && counts[k] ? "text-destructive" : ""}`}
                >
                  {counts[k]}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground mt-3">
            Još ništa nije upisano.
            {counts.izmena > 0 && ` Izmene zamenjuju postojeće mere (${rowsWord(counts.izmena)}).`}
            {counts.greska > 0 && " Redovi sa greškom se preskaču."}
            {preview.blank > 0 && ` Praznih redova obrasca: ${preview.blank}.`}
          </p>
          {preview.notes.map((n) => (
            <p key={n} className="text-sm mt-1">
              {n}
            </p>
          ))}
          {visible.length > 0 && (
            <ul className="mt-4 max-h-[60vh] overflow-y-auto border border-border divide-y divide-border">
              {visible.map((r) => (
                <li key={r.line} className="p-3 text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">
                      {r.title}, broj {r.size}
                    </span>
                    <span
                      className={`text-xs whitespace-nowrap ${r.kind === "greska" ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {KIND[r.kind]}, red {r.line}
                    </span>
                  </div>
                  {r.kind === "izmena" && (
                    <div className="mt-1 text-muted-foreground">
                      {r.changes
                        .map(
                          (c) =>
                            `${fieldLabel(c.field)}: ${c.from || "prazno"} → ${c.to || "prazno"}`,
                        )
                        .join("; ")}
                    </div>
                  )}
                  {r.problems.map((p, i) => (
                    <div
                      key={i}
                      className={`mt-1 ${p.level === "greska" ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {p.column ? `Kolona „${p.column}“: ` : ""}
                      {p.text}
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <div className="mt-4 flex gap-2 flex-wrap">
        {!preview.error && (
          <button
            type="button"
            disabled={busy || ready === 0}
            onClick={onSave}
            className="btn-primary text-xs px-4 py-2 disabled:opacity-40"
          >
            {busy ? "Upisujem…" : ready ? `Upiši ${rowsWord(ready)}` : "Nema šta da se upiše"}
          </button>
        )}
        <button type="button" disabled={busy} onClick={onCancel} className={small}>
          Odustani
        </button>
      </div>
    </section>
  );
}
