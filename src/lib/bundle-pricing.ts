// BundlePricingEngine: paketi EXIT DUO i EXIT TRIO (vlasnik, 15. 12. 2026).
//
// Ponuda vlasnika (zadata 15. 12. 2026. za parove od 5.990 din: 10.990 i 14.990 din):
//   EXIT DUO, 2 para   990 din manje nego dva para zasebno
//   EXIT TRIO, 3 para  2.980 din manje nego tri para zasebno
// Od 31. 12. 2026. najjeftiniji par košta 6.950 din, pa dva takva para koštaju 12.910, a tri 17.870 din.
// Modeli, boje, krojevi i brojevi u paketu mogu biti različiti.
//
// Pravilo: paket je uvek isti iznos uštede u odnosu na cene pojedinačnih parova (DUO 990 din,
// TRIO 2.980 din), pa je tačno i kad parovi u paketu nemaju istu cenu
// (npr. 7.990 + 6.950 = 14.940, u paketu 13.950 din).
// Više od tri para: što više TRIO paketa, pa DUO za preostala dva para; to je uvek najveća
// ušteda. Isto pravilo koriste stranica proizvoda, korpa, kasa i server (naplata), pa se
// iznosi uvek slažu. Zamenilo je „10% za 2+ komada“ (27. 11. 2026).

/**
 * Cena para za koju tekstovi i početna navode cene paketa: najniža cena u katalogu. Menja se
 * zajedno sa PRICE_LIST_TEXT (brand.ts) kad se promene cene; naplata uvek ide iz cena modela.
 */
export const BUNDLE_BASE_PRICE = 6950;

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

/** Cene paketa za parove od BUNDLE_BASE_PRICE, za tekstove: { duo: 12.910, trio: 17.870 }. */
export const BUNDLE_BASE_TOTALS = {
  duo: BUNDLE_BASE_PRICE * BUNDLE_OFFERS.duo.pairs - BUNDLE_OFFERS.duo.saving,
  trio: BUNDLE_BASE_PRICE * BUNDLE_OFFERS.trio.pairs - BUNDLE_OFFERS.trio.saving,
} as const;

/**
 * Rečenica o paketima za tekstove (pitanja, uslovi, e-mail), sa iznosima iz pravila:
 * „Dva para po izboru koštaju 990 din manje nego zasebno (EXIT DUO), a tri para 2.980 din
 * manje (EXIT TRIO): parovi od 6.950 din tako koštaju 12.910 din, odnosno 17.870 din.“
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
