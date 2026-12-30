// Kako kupcu stoji ono što je kupio (vlasnikov nalog, 29. 12. 2026, faza 13): pitanja, provera
// kontakta i čitanje odgovora. Tabela je u migraciji 20261230100000_ishod_broja.sql.
import { samePhone } from "@/lib/cart-helpers";

// --- Ko sme da vidi porudžbinu ----------------------------------------------

/** Kupac je onaj ko zna broj porudžbine i e-mail ili telefon iz nje; isto pravilo za sve radnje. */
export function isOrderOwner(
  order: { customer_email: string | null; customer_phone: string | null },
  who: { email?: string; phone?: string },
): boolean {
  const email = who.email?.trim().toLowerCase();
  return email
    ? (order.customer_email ?? "").trim().toLowerCase() === email
    : samePhone(order.customer_phone ?? "", who.phone ?? "");
}

// --- Pitanja kupcu (tekst je vlasnikov) --------------------------------------

export const VERDICTS = [
  { value: "savrseno", label: "Savršeno" },
  { value: "malo-uske", label: "Malo su uske" },
  { value: "malo-siroke", label: "Malo su široke" },
  { value: "prekratke", label: "Prekratke su" },
  { value: "predugacke", label: "Predugačke su" },
  { value: "ne-odgovara-kroj", label: "Ne odgovara mi kroj" },
] as const;
export type Verdict = (typeof VERDICTS)[number]["value"];

export const PROBLEMS = [
  { value: "struk", label: "Struk" },
  { value: "butine", label: "Butine" },
  { value: "kukovi", label: "Kukovi" },
  { value: "sediste", label: "Sedište" },
  { value: "duzina", label: "Dužina" },
  { value: "drugo", label: "Drugo" },
] as const;
export type Problem = (typeof PROBLEMS)[number]["value"];

export const EXCHANGE_REASONS = [
  { value: "malo-uske", label: "Bile su uske" },
  { value: "malo-siroke", label: "Bile su široke" },
  { value: "prekratke", label: "Bile su prekratke" },
  { value: "predugacke", label: "Bile su predugačke" },
  { value: "ne-odgovara-kroj", label: "Nije odgovarao kroj" },
  { value: "drugo", label: "Drugi razlog (boja, predomislio se…)" },
] as const;
export type ExchangeReason = (typeof EXCHANGE_REASONS)[number]["value"];

const values = <T extends string>(list: readonly { value: T }[]) =>
  list.map((o) => o.value) as [T, ...T[]];
export const VERDICT_VALUES = values(VERDICTS);
export const PROBLEM_VALUES = values(PROBLEMS);
export const EXCHANGE_VALUES = values(EXCHANGE_REASONS);

export const labelOf = (list: readonly { value: string; label: string }[], value: string) =>
  list.find((o) => o.value === value)?.label ?? value;

/** „Prekratke“ i „predugačke“ već kažu gde je problem, pa se drugo pitanje preskače. */
export const impliedProblem = (v: Verdict): Problem | null =>
  v === "prekratke" || v === "predugacke" ? "duzina" : null;

/** Stavka porudžbine sa odgovorom i zamenom (get_fit_outcomes). */
export type OutcomeItem = {
  itemId: string;
  name: string;
  sku: string;
  jeans: boolean;
  purchased: string;
  /** Broj koji kupac sada ima: kupljen, a posle zamene novi. */
  size: string;
  recommended: string | null;
  verdict: Verdict | null;
  problem: Problem | null;
  /** Odgovor je dat pre zamene, pa se za novi broj pita ponovo. */
  beforeExchange: boolean;
  exchangeReason: ExchangeReason | null;
  exchangeTo: string | null;
};

const text = (v: unknown) => (typeof v === "string" && v ? v : null);
const pick = <T extends string>(v: unknown, list: readonly { value: T }[]) =>
  list.find((o) => o.value === v)?.value ?? null;

/** Odgovor baze; `null` kad nije spisak (npr. migracija još nije primenjena). */
export function parseOutcomeItems(v: unknown): OutcomeItem[] | null {
  if (!Array.isArray(v)) return null;
  return v.flatMap((r: Record<string, unknown> | null) => {
    const itemId = text(r?.item_id);
    const purchased = text(r?.purchased);
    if (!r || !itemId || !purchased) return [];
    return {
      itemId,
      name: text(r.name) ?? "",
      sku: text(r.sku) ?? "",
      jeans: r.category == null || r.category === "jeans",
      purchased,
      size: text(r.size) ?? purchased,
      recommended: text(r.recommended),
      verdict: pick(r.verdict, VERDICTS),
      problem: pick(r.problem, PROBLEMS),
      beforeExchange: r.before_exchange === true,
      exchangeReason: pick(r.exchange_reason, EXCHANGE_REASONS),
      exchangeTo: text(r.exchange_to_size),
    };
  });
}

/** Ono što strana porudžbine sme da dobije: bez preporuke i zamene. */
export type FeedbackItem = Pick<
  OutcomeItem,
  "itemId" | "name" | "jeans" | "size" | "verdict" | "problem"
>;
export const feedbackItems = (v: unknown): FeedbackItem[] | null =>
  parseOutcomeItems(v)?.map(({ itemId, name, jeans, size, verdict, problem, beforeExchange }) => ({
    itemId,
    name,
    jeans,
    size,
    verdict: beforeExchange ? null : verdict,
    problem: beforeExchange ? null : problem,
  })) ?? null;
