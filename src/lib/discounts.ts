// Popusti u korpi: paketi EXIT DUO / EXIT TRIO i točak sreće. Ne sabiraju se: važi veći iznos.
// Isto pravilo koriste korpa (prikaz) i server (naplata), pa se iznosi uvek slažu.
// Kupac ne unosi nikakav kod: paket se obračunava sam.
import { ALLOWED_PCT } from "@/lib/promo";
import { isSecondPair } from "@/lib/second-pair";
import { bundleForLines, bundlePlan, type BundleLine, type BundlePlan } from "@/lib/bundle-pricing";

/** Kod koji je do 15. 12. 2026. upisivan uz popust „10% za 2+ komada“ (stare porudžbine). */
export const LEGACY_BUNDLE_CODE = "2+ KOMADA";

/**
 * Prelazni period: korpa otvorena pre uvođenja paketa (stari kod u pregledaču kupca) prikazala
 * je „10% za 2+ komada“. Do ovog dana server takvoj porudžbini (ona ne šalje `shownTotal`)
 * priznaje staro pravilo kad je za kupca povoljnije, da niko ne plati više nego što je video.
 * Posle ovog dana važe samo paketi; tada se ovo i `legacyBundleAmount` mogu obrisati.
 */
export const LEGACY_RULE_UNTIL = "2026-12-22";

/** Staro pravilo: 10% na celu porudžbinu od 2 komada, zaokruženo na 10 din. */
export function legacyBundleAmount(subtotal: number, pieces: number): number {
  return pieces >= 2 && subtotal > 0 ? Math.round((subtotal * 10) / 100 / 10) * 10 : 0;
}

export type DiscountSource = "bundle" | "wheel";
export type Discount = {
  /** Iznos popusta u dinarima. */
  amount: number;
  source: DiscountSource | null;
  /** Procenat sa točka sreće kad on važi, inače 0. */
  pct: number;
  /** Paket koji stavke čine (i kad je točak povoljniji, da korpa zna dokle je kupac stigao). */
  bundle: BundlePlan;
};

const roundTo10 = (n: number) => Math.round(n / 10) * 10;

/** Popust sa točka sreće na zbir `subtotal` (samo 5, 10 ili 15%), zaokružen na 10 din. */
export function wheelAmount(subtotal: number, wheelPct: number): number {
  if (!(ALLOWED_PCT as readonly number[]).includes(wheelPct) || subtotal <= 0) return 0;
  return roundTo10((subtotal * wheelPct) / 100);
}

/**
 * Najpovoljniji popust za porudžbinu: paket (DUO/TRIO) ili točak sreće, onaj koji daje veći
 * iznos; pri jednakom iznosu važi paket, a kod sa točka ostaje neiskorišćen.
 */
export function bestDiscount(lines: BundleLine[], wheelPct: number): Discount {
  const subtotal = lines.reduce(
    (s, l) =>
      s + Math.max(0, Number(l.price) || 0) * Math.max(0, Math.floor(Number(l.quantity) || 0)),
    0,
  );
  const bundle = bundleForLines(lines);
  const wheel = wheelAmount(subtotal, wheelPct);
  if (subtotal <= 0 || (bundle.saving <= 0 && wheel <= 0)) {
    return { amount: 0, source: null, pct: 0, bundle };
  }
  if (wheel > bundle.saving) return { amount: wheel, source: "wheel", pct: wheelPct, bundle };
  return { amount: bundle.saving, source: "bundle", pct: 0, bundle };
}

/** Kod koji se upisuje uz porudžbinu sa paketom, npr. „EXIT DUO“ ili „EXIT TRIO + EXIT DUO“. */
export function bundleCode(plan: BundlePlan): string | null {
  return plan.label;
}

/** Naziv popusta za obaveštenja i potvrde, prema sačuvanom kodu. */
export function discountLabel(code: string | null | undefined): string {
  if (code === LEGACY_BUNDLE_CODE) return "Popust za 2+ komada";
  if (code?.includes("EXIT DUO") || code?.includes("EXIT TRIO")) return `Paket ${code}`;
  if (isSecondPair(code)) return `Drugi par uz porudžbinu ${code!.split(" ").pop()}`;
  if (code?.startsWith("POPUST-")) return `Popust ${code.split("-")[1]}% (${code})`;
  if (code?.startsWith("TOCAK-")) return `Točak sreće (${code})`;
  return code ? `Popust (${code})` : "Popust";
}

/** Ušteda paketa za dati broj parova (za tekstove koji ne zavise od korpe). */
export const bundleSaving = (pairs: number) => bundlePlan(pairs).saving;
