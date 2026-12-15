// BundlePricingEngine: paketi EXIT DUO i EXIT TRIO (vlasnik, 15. 12. 2026).
//
// Ponuda vlasnika, za parove od 5.990 din:
//   1 par            5.990 din
//   EXIT DUO, 2 para 10.990 din (990 din manje nego dva para zasebno)
//   EXIT TRIO, 3 para 14.990 din (2.980 din manje nego tri para zasebno)
// Modeli, boje, krojevi i brojevi u paketu mogu biti različiti.
//
// Pravilo: paket je uvek isti iznos uštede u odnosu na cene pojedinačnih parova (DUO 990 din,
// TRIO 2.980 din). Za parove od 5.990 din to daje tačno 10.990 i 14.990 din, a ostaje tačno
// i kad parovi u paketu nemaju istu cenu (npr. 6.990 + 5.990 = 12.980, u paketu 11.990 din).
// Više od tri para: što više TRIO paketa, pa DUO za preostala dva para; to je uvek najveća
// ušteda. Isto pravilo koriste stranica proizvoda, korpa, kasa i server (naplata), pa se
// iznosi uvek slažu. Zamenilo je „10% za 2+ komada“ (27. 11. 2026).

/** Cena jednog para na koju se odnose cene paketa koje je vlasnik zadao. */
export const BUNDLE_BASE_PRICE = 5990;

export const BUNDLE_OFFERS = {
  duo: { key: "duo", name: "EXIT DUO", pairs: 2, saving: 990 },
  trio: { key: "trio", name: "EXIT TRIO", pairs: 3, saving: 2980 },
} as const;

export type BundleKey = keyof typeof BUNDLE_OFFERS;

export type BundlePlan = {
  /** Parovi koji učestvuju u ponudi. */
  pairs: number;
  trios: number;
  duos: number;
  /** Parovi koji ostaju van paketa (0 ili 1). */
  singles: number;
  /** Ukupna ušteda u dinarima u odnosu na pojedinačnu kupovinu. */
  saving: number;
  /** Naziv za kupca: „EXIT DUO“, „EXIT TRIO“, „EXIT TRIO + EXIT DUO“, „2 × EXIT TRIO“. */
  label: string | null;
};

const NONE: BundlePlan = { pairs: 0, trios: 0, duos: 0, singles: 0, saving: 0, label: null };

/** Najpovoljniji raspored paketa za dati broj parova koji učestvuju u ponudi. */
export function bundlePlan(pairs: number): BundlePlan {
  const n = Number.isFinite(pairs) ? Math.max(0, Math.floor(pairs)) : 0;
  if (n < BUNDLE_OFFERS.duo.pairs) return { ...NONE, pairs: n, singles: n };
  const trios = Math.floor(n / BUNDLE_OFFERS.trio.pairs);
  const rest = n - trios * BUNDLE_OFFERS.trio.pairs;
  const duos = rest === BUNDLE_OFFERS.duo.pairs ? 1 : 0;
  const singles = rest - duos * BUNDLE_OFFERS.duo.pairs;
  const parts: string[] = [];
  if (trios)
    parts.push(trios > 1 ? `${trios} × ${BUNDLE_OFFERS.trio.name}` : BUNDLE_OFFERS.trio.name);
  if (duos) parts.push(BUNDLE_OFFERS.duo.name);
  return {
    pairs: n,
    trios,
    duos,
    singles,
    saving: trios * BUNDLE_OFFERS.trio.saving + duos * BUNDLE_OFFERS.duo.saving,
    label: parts.join(" + "),
  };
}

/** Stavka porudžbine kako je vidi obračun paketa. */
export type BundleLine = { price: number; quantity: number; eligible?: boolean | null };

/** Broj parova koji učestvuju u ponudi i njihova vrednost po pojedinačnim cenama. */
export function eligiblePairs(lines: BundleLine[]): { pairs: number; value: number } {
  let pairs = 0;
  let value = 0;
  for (const line of lines) {
    if (line.eligible === false) continue;
    const qty = Math.max(0, Math.floor(Number(line.quantity) || 0));
    const price = Number(line.price) || 0;
    if (!qty || price <= 0) continue;
    pairs += qty;
    value += qty * price;
  }
  return { pairs, value };
}

/** Paket za stavke porudžbine. Ušteda nikad nije veća od vrednosti parova u paketu. */
export function bundleForLines(lines: BundleLine[]): BundlePlan {
  const { pairs, value } = eligiblePairs(lines);
  const plan = bundlePlan(pairs);
  return plan.saving > value ? { ...NONE, pairs, singles: pairs } : plan;
}

export type BundleOption = {
  key: "single" | BundleKey;
  name: string;
  pairs: number;
  /** Cena paketa kad svi parovi koštaju kao ovaj model. */
  total: number;
  /** Zbir pojedinačnih cena. */
  separate: number;
  saving: number;
  /** Cena po paru u paketu, zaokružena na ceo dinar naviše (nikad manja od stvarne). */
  perPair: number;
  /** Koliko taj paket košta više od prethodnog reda (cena drugog, odnosno trećeg para). */
  step: number;
};

/** Tri ponude za model po ceni `price`: 1 par, EXIT DUO i EXIT TRIO. */
export function bundleOptions(price: number): BundleOption[] {
  const unit = Math.round(Number(price) || 0);
  const rows: BundleOption[] = [];
  let previous = 0;
  for (const pairs of [1, 2, 3]) {
    const plan = bundlePlan(pairs);
    const separate = unit * pairs;
    const total = separate - plan.saving;
    rows.push({
      key: pairs === 1 ? "single" : pairs === 2 ? "duo" : "trio",
      name: pairs === 1 ? "1 par" : (plan.label ?? ""),
      pairs,
      total,
      separate,
      saving: plan.saving,
      perPair: Math.ceil(total / pairs),
      step: total - previous,
    });
    previous = total;
  }
  return rows;
}

const fmt = (n: number) => `${Math.round(n).toLocaleString("sr-RS")} din`;

/** Cene paketa za parove od 5.990 din, za tekstove: { duo: 10.990, trio: 14.990 }. */
export const BUNDLE_BASE_TOTALS = {
  duo: BUNDLE_BASE_PRICE * BUNDLE_OFFERS.duo.pairs - BUNDLE_OFFERS.duo.saving,
  trio: BUNDLE_BASE_PRICE * BUNDLE_OFFERS.trio.pairs - BUNDLE_OFFERS.trio.saving,
} as const;

/**
 * Rečenica o paketima za tekstove (pitanja, uslovi, e-mail), sa iznosima iz pravila:
 * „Dva para po izboru koštaju 990 din manje nego zasebno (EXIT DUO), a tri para 2.980 din
 * manje (EXIT TRIO): parovi od 5.990 din tako koštaju 10.990, odnosno 14.990 din.“
 */
export function bundleSentence(): string {
  const { duo, trio } = BUNDLE_OFFERS;
  return (
    `Dva para po izboru koštaju ${fmt(duo.saving)} manje nego zasebno (${duo.name}), a tri para ` +
    `${fmt(trio.saving)} manje (${trio.name}): parovi od ${fmt(BUNDLE_BASE_PRICE)} tako koštaju ` +
    `${fmt(BUNDLE_BASE_TOTALS.duo)}, odnosno ${fmt(BUNDLE_BASE_TOTALS.trio)}.`
  );
}

/** Kratko, za jedan red: „2 para po izboru 990 din manje, 3 para 2.980 din manje“. */
export function bundleShort(): string {
  return `2 para po izboru ${fmt(BUNDLE_OFFERS.duo.saving)} manje, 3 para ${fmt(BUNDLE_OFFERS.trio.saving)} manje`;
}
