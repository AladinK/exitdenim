import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent, type ReactNode } from "react";
import { MIN_SAMPLE, share, type AccuracyGroup, type MeasureGap } from "@/lib/fit/accuracy";
import {
  EXCHANGE_REASONS,
  PROBLEMS,
  VERDICTS,
  labelOf,
  type ExchangeReason,
  type OutcomeItem,
} from "@/lib/fit/outcome";
import { adminFitAccuracy, adminFitOrder, adminSetFitExchange } from "@/lib/fit/outcome.functions";
import { fitName } from "@/lib/fit-names";
import { SIZE_STEPS } from "@/lib/size-steps";

const KEY = ["admin", "tacnost-broja"];

const BASIS: Record<string, string> = {
  farmerke: "Izmerene farmerke",
  "potvrdjen-par": "EXIT par koji mu odgovara",
  struk: "Obim struka",
  "uobicajen-broj": "Broj koji najčešće nosi",
  "visina-tezina": "Visina i težina",
};
const STATE: Record<string, string> = {
  MATCH: "Potvrđen broj",
  ESTIMATE: "Procena",
  NEEDS_MEASUREMENT: "Privremen broj, tražena mera",
  OUT_OF_STOCK: "Nije bilo na stanju",
};

/** Tačnost preporuke broja: samo potvrđeni ishodi, i uvek uz broj ishoda iz kog je procenat. */
export function FitAccuracyTab() {
  const load = useServerFn(adminFitAccuracy);
  const query = useQuery({ queryKey: KEY, queryFn: () => load({}), retry: false });

  if (query.isPending) return <p className="text-muted-foreground">Učitavam…</p>;
  if (query.isError)
    return (
      <p role="alert" className="text-destructive">
        Tačnost trenutno nije dostupna.{" "}
        <button type="button" className="underline" onClick={() => void query.refetch()}>
          Pokušaj ponovo
        </button>
      </p>
    );

  const { accuracy: a, gaps, products } = query.data;
  return (
    <div className="space-y-10">
      {a ? (
        <Results a={a} />
      ) : (
        <p className="border border-border p-5 text-sm">
          Tabela za ishode još nije napravljena u bazi. Pravi se sama pri sledećem objavljivanju
          sajta; do tada se ništa ne beleži.
        </p>
      )}
      <Section title="Modeli bez dovoljno mera">
        <Gaps gaps={gaps} products={products} />
      </Section>
      {a && (
        <Section title="Upiši zamenu">
          <ExchangeForm />
        </Section>
      )}
    </div>
  );
}

type Loaded = NonNullable<Awaited<ReturnType<typeof adminFitAccuracy>>["accuracy"]>;

function Results({ a }: { a: Loaded }) {
  const of = (dim: AccuracyGroup["dim"]) => a.groups.filter((g) => g.dim === dim);
  const all = of("all")[0] ?? { n: 0, hit: 0, small: 0, large: 0, other: 0 };
  const o = a.otherSize;
  return (
    <>
      <div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Tačna preporuka" k={all.hit} n={all.n} />
          <Tile label="Preporučen broj bio mali" k={all.small} n={all.n} />
          <Tile label="Preporučen broj bio veliki" k={all.large} n={all.n} />
          <Tile label="Zamerka na dužinu ili kroj" k={all.other} n={all.n} />
          <Tile
            label="Zamene zbog broja"
            k={a.exchanges.size}
            n={a.exchanges.delivered}
            note={`Od isporučenih parova. Svih upisanih zamena: ${a.exchanges.n}.`}
          />
          <Tile
            label="Porudžbine bez preporuke"
            k={a.orders.notAsked + a.orders.noSize}
            n={a.orders.n}
            note={`Nisu tražili preporuku: ${a.orders.notAsked}. Nismo imali broj: ${a.orders.noSize}.`}
          />
          <div className="border border-border bg-card p-5">
            <div className="text-3xl font-bold tabular-nums">{a.verified}</div>
            <div className="mt-2 text-sm">Potvrđenih ishoda</div>
            <div className="mt-1 text-xs text-muted-foreground">
              U tačnost ulazi {all.n}. Odgovora kupaca: {a.answers}. Zabeleženih parova: {a.logged}.
            </div>
          </div>
        </div>
        <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>
            U tačnost ulaze samo parovi kupljeni u preporučenom broju za koje znamo ishod: kupac je
            odgovorio ili je par zamenjen. Ako se kupac nije javio, to se ne računa kao uspeh.
          </li>
          <li>Procenat se prikazuje tek od {MIN_SAMPLE} ishoda.</li>
          <li>
            Zamene se broje samo ako ih upišeš dole. Kupac koji nije dobio broj, pa nije ni poručio,
            ovde se ne vidi.
          </li>
          <li>Ovi brojevi ne menjaju pravila preporuke sami od sebe.</li>
        </ul>
      </div>

      <Section title="Kupljen drugi broj od preporučenog">
        <p className="text-sm">
          Od parova sa preporukom, drugi broj je uzelo: {share(o.n, o.recommended).text}.
          {o.n > 0 && ` Veći od preporučenog: ${o.larger} od ${o.n}.`}
          {o.answers > 0 && ` „Savršeno“ je reklo ${o.perfect} od ${o.answers} koji su odgovorili.`}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Ovi parovi ne ulaze u tačnost: preporučen broj nisu ni probali.
        </p>
      </Section>

      <Section title="Po modelu">
        <Groups head="Model" rows={of("product")} name={(g) => g.label} />
      </Section>
      <Section title="Po kroju">
        <Groups head="Kroj" rows={of("pattern")} name={(g) => fitName(g.label)} />
      </Section>
      <details className="border border-border p-5">
        <summary className="cursor-pointer font-semibold">
          Po načinu, vrsti i verziji preporuke
        </summary>
        <div className="mt-4 space-y-6">
          <Groups
            head="Po čemu je preporučen"
            rows={of("basis")}
            name={(g) => BASIS[g.key] ?? g.label}
          />
          <Groups head="Vrsta preporuke" rows={of("state")} name={(g) => STATE[g.key] ?? g.label} />
          <Groups head="Verzija pravila i mera" rows={of("version")} name={(g) => g.label} />
        </div>
      </details>

      <Section title="Najčešći problemi">
        <div className="grid gap-6 md:grid-cols-2">
          <Tally title="Šta kupci kažu" rows={a.verdicts} label={(k) => labelOf(VERDICTS, k)} />
          <Tally title="Gde je problem" rows={a.problems} label={(k) => labelOf(PROBLEMS, k)} />
        </div>
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Tile({ label, k, n, note }: { label: string; k: number; n: number; note?: string }) {
  const s = share(k, n);
  return (
    <div className="border border-border bg-card p-5">
      <div className="text-3xl font-bold tabular-nums">{s.enough ? `${s.pct}%` : "—"}</div>
      <div className="mt-2 text-sm">{label}</div>
      <div className="mt-1 text-xs text-muted-foreground tabular-nums">
        {s.enough ? `${k} od ${n}` : s.text}
      </div>
      {note && <div className="mt-1 text-xs text-muted-foreground">{note}</div>}
    </div>
  );
}

function Groups({
  head,
  rows,
  name,
}: {
  head: string;
  rows: AccuracyGroup[];
  name: (g: AccuracyGroup) => string;
}) {
  if (rows.length === 0)
    return (
      <p className="text-sm text-muted-foreground">{head}: još nema ishoda koji ulaze u tačnost.</p>
    );
  const cell = "px-3 py-2 whitespace-nowrap tabular-nums";
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b border-border text-xs text-muted-foreground">
          <tr>
            <th className="py-2 pr-3 font-medium">{head}</th>
            {["Ishoda", "Tačno", "Bio mali", "Bio veliki", "Dužina ili kroj"].map((h) => (
              <th key={h} className="px-3 py-2 font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.key} className="border-b border-border">
              <th scope="row" className="py-2 pr-3 font-normal">
                {name(g)}
              </th>
              <td className={cell}>{g.n}</td>
              {g.n < MIN_SAMPLE ? (
                <td className={`${cell} text-muted-foreground`} colSpan={4}>
                  premalo podataka (tačno {g.hit}, mali {g.small}, veliki {g.large}, dužina ili kroj{" "}
                  {g.other})
                </td>
              ) : (
                [g.hit, g.small, g.large, g.other].map((k, i) => (
                  <td key={i} className={cell}>
                    {share(k, g.n).text}
                  </td>
                ))
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Tally({
  title,
  rows,
  label,
}: {
  title: string;
  rows: { key: string; n: number }[];
  label: (key: string) => string;
}) {
  const total = rows.reduce((s, r) => s + r.n, 0);
  const enough = total >= MIN_SAMPLE;
  return (
    <div className="border border-border p-5">
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      {rows.length === 0 && <p className="text-sm text-muted-foreground">Još nema odgovora.</p>}
      {rows.map((r) => (
        <div key={r.key} className="flex justify-between gap-3 py-1 text-sm">
          <span>{label(r.key)}</span>
          <span className="tabular-nums">
            {enough ? share(r.n, total).text : `${r.n} od ${total}`}
          </span>
        </div>
      ))}
      {total > 0 && !enough && (
        <p className="mt-2 text-xs text-muted-foreground">Premalo podataka za procente.</p>
      )}
    </div>
  );
}

function Gaps({ gaps, products }: { gaps: MeasureGap[] | null; products: number }) {
  if (!gaps)
    return (
      <p className="text-sm text-muted-foreground">
        Mere gotovih komada trenutno nisu dostupne, pa ne znamo kojim modelima nedostaju.
      </p>
    );
  const short = gaps.filter((g) => g.missing.length || g.incomplete.length);
  const unverified = gaps.filter((g) => !g.missing.length && !g.incomplete.length);
  const line = (g: MeasureGap) => (
    <li key={g.id} className="py-2 text-sm">
      <span className="font-medium">{g.name}</span>{" "}
      <span className="text-muted-foreground">
        {g.sku} · {fitName(g.fit)}
        {g.missing.length > 0 &&
          (g.missing.length === g.sizes
            ? " · nema mera ni za jedan broj"
            : ` · bez mera: ${g.missing.join(", ")}`)}
        {g.incomplete.length > 0 && ` · nepotpune mere: ${g.incomplete.join(", ")}`}
        {g.unverified.length > 0 && ` · nije provereno: ${g.unverified.join(", ")}`}
      </span>
    </li>
  );
  return (
    <div className="space-y-4">
      <p className="text-sm">
        Bez potpunih mera: {short.length} od {products} modela. Potpune, ali neproverene na gotovom
        komadu: {unverified.length} od {products}.
      </p>
      {short.length > 0 && <ul className="divide-y divide-border">{short.map(line)}</ul>}
      {unverified.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">Modeli za proveru</summary>
          <ul className="divide-y divide-border">{unverified.map(line)}</ul>
        </details>
      )}
    </div>
  );
}

const FIELD = "min-h-11 border border-border bg-background px-3 text-sm";

/** Zamena se upisuje ovde ručno: broj porudžbine, stavka, razlog i broj koji je kupac dobio. */
function ExchangeForm() {
  const find = useServerFn(adminFitOrder);
  const [number, setNumber] = useState("");
  const [order, setOrder] = useState<Awaited<ReturnType<typeof adminFitOrder>>>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (orderNumber: string) => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await find({ data: { orderNumber } });
      setOrder(r);
      if (!r) setMessage("Nema porudžbine sa tim brojem.");
      else if (!r.items) setMessage("Stavke trenutno nisu dostupne.");
      else if (r.status === "cancelled") setMessage("Porudžbina je otkazana, pa zamene nema.");
    } catch {
      setMessage("Porudžbina nije učitana. Pokušaj ponovo.");
    } finally {
      setBusy(false);
    }
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const n = number.trim();
    if (n.length >= 4) void load(n);
  };

  return (
    <div className="border border-border p-5">
      <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
        <input
          value={number}
          onChange={(e) => setNumber(e.target.value)}
          aria-label="Broj porudžbine"
          placeholder="Broj porudžbine, npr. EXR-…"
          maxLength={40}
          className={`${FIELD} min-w-0 flex-1 sm:max-w-xs`}
        />
        <button type="submit" disabled={busy} className="btn-outline min-h-11">
          Pronađi
        </button>
      </form>
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
      {order?.items && order.status !== "cancelled" && (
        <ul className="mt-4 divide-y divide-border">
          {order.items.map((item) => (
            <ExchangeRow
              key={`${item.itemId}:${item.exchangeReason}:${item.exchangeTo}`}
              item={item}
              onSaved={() => load(order.orderNumber)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

const NONE = "bez";

function ExchangeRow({ item, onSaved }: { item: OutcomeItem; onSaved: () => Promise<void> }) {
  const save = useServerFn(adminSetFitExchange);
  const client = useQueryClient();
  const [reason, setReason] = useState<ExchangeReason | "">(item.exchangeReason ?? "");
  const [to, setTo] = useState(item.exchangeTo ?? (item.exchangeReason ? NONE : ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const send = async (r: ExchangeReason | null) => {
    setBusy(true);
    setError(false);
    try {
      await save({
        data: { itemId: item.itemId, reason: r, toSize: r && to !== NONE ? to : null },
      });
      await Promise.all([client.invalidateQueries({ queryKey: KEY }), onSaved()]);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-4 text-sm">
      <p className="font-medium">
        {item.name} · broj {item.purchased}
      </p>
      <p className="text-muted-foreground">
        Preporučen broj: {item.recommended ?? "nema"}. Odgovor kupca:{" "}
        {item.verdict ? labelOf(VERDICTS, item.verdict) : "nema"}
        {item.problem && ` (${labelOf(PROBLEMS, item.problem).toLowerCase()})`}.
        {item.exchangeReason && ` Upisana zamena: ${item.exchangeTo ?? "bez drugog para"}.`}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <select
          aria-label={`Razlog zamene: ${item.name}`}
          value={reason}
          onChange={(e) => setReason(e.target.value as ExchangeReason | "")}
          className={FIELD}
        >
          <option value="">Razlog zamene</option>
          {EXCHANGE_REASONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <select
          aria-label={`Novi broj: ${item.name}`}
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className={FIELD}
        >
          <option value="">Dobio broj</option>
          {[...new Set<string>([...SIZE_STEPS, item.purchased])].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
          <option value={NONE}>Vratio, nije uzeo drugi par</option>
        </select>
        <button
          type="button"
          disabled={busy || !reason || !to}
          onClick={() => reason && void send(reason)}
          className="btn-primary min-h-11 disabled:opacity-50"
        >
          Sačuvaj
        </button>
        {item.exchangeReason && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void send(null)}
            className="btn-outline min-h-11"
          >
            Obriši upis
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-destructive">
          Zamena nije upisana. Pokušaj ponovo.
        </p>
      )}
    </li>
  );
}
