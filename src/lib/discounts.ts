// Popusti u korpi: paketi EXIT DUO / EXIT TRIO, točak sreće (i kod od 10%) i 20% uz nalog kupca.
// Ne sabiraju se: važi najveći iznos.
// Isto pravilo koriste korpa (prikaz) i server (naplata), pa se iznosi uvek slažu.
// Kupac ne unosi nikakav kod: paket se obračunava sam.
import { ALLOWED_PCT } from "@/lib/promo";
import { MEMBER_PCT, isMemberCode, memberCode, type Member } from "@/lib/member";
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

export type DiscountSource = "bundle" | "wheel" | "member";
export type Discount = {
  /** Iznos popusta u dinarima. */
  amount: number;
  source: DiscountSource | null;
  /** Procenat sa točka sreće ili uz nalog kad on važi, inače 0. */
  pct: number;
  /** Paket koji stavke čine (i kad je drugi popust povoljniji, da korpa zna dokle je kupac stigao). */
  bundle: BundlePlan;
};

const roundTo10 = (n: number) => Math.round(n / 10) * 10;

/** Popust sa točka sreće na zbir `subtotal` (samo 5, 10 ili 15%), zaokružen na 10 din. */
export function wheelAmount(subtotal: number, wheelPct: number): number {
  if (!(ALLOWED_PCT as readonly number[]).includes(wheelPct) || subtotal <= 0) return 0;
  return roundTo10((subtotal * wheelPct) / 100);
}

/** Popust uz nalog kupca na zbir `subtotal` (samo 20%), zaokružen na 10 din. */
export function memberAmount(subtotal: number, memberPct: number): number {
  return memberPct === MEMBER_PCT && subtotal > 0 ? roundTo10((subtotal * memberPct) / 100) : 0;
}

/**
 * Najpovoljniji popust za porudžbinu: paket (DUO/TRIO), točak sreće ili 20% uz nalog, onaj koji
 * daje najveći iznos. Pri jednakom iznosu važi paket (ostali ostaju neiskorišćeni), pa nalog, pa
 * točak. `memberPct` je 20 samo kad ga je server priznao (member.functions.ts).
 */
export function bestDiscount(lines: BundleLine[], wheelPct: number, memberPct = 0): Discount {
  const subtotal = lines.reduce(
    (s, l) =>
      s + Math.max(0, Number(l.price) || 0) * Math.max(0, Math.floor(Number(l.quantity) || 0)),
    0,
  );
  const bundle = bundleForLines(lines);
  const wheel = wheelAmount(subtotal, wheelPct);
  const member = memberAmount(subtotal, memberPct);
  if (subtotal <= 0 || (bundle.saving <= 0 && wheel <= 0 && member <= 0)) {
    return { amount: 0, source: null, pct: 0, bundle };
  }
  if (member > bundle.saving && member >= wheel) {
    return { amount: member, source: "member", pct: MEMBER_PCT, bundle };
  }
  if (wheel > bundle.saving) return { amount: wheel, source: "wheel", pct: wheelPct, bundle };
  return { amount: bundle.saving, source: "bundle", pct: 0, bundle };
}

/** Kod koji se upisuje uz porudžbinu sa paketom, npr. „EXIT DUO“ ili „EXIT TRIO + EXIT DUO“. */
export function bundleCode(plan: BundlePlan): string | null {
  return plan.label;
}

/**
 * Popust koji server upisuje uz porudžbinu. `member` je stanje naloga koje je pročitao server
 * (null za gosta). Kod naloga poslat iz pregledača se ne priznaje: njega daje samo server.
 */
export function orderDiscount(
  lines: BundleLine[],
  promo: { code: string; pct: number } | null | undefined,
  member: Member | null,
): { amount: number; pct: number; code: string | null } {
  const wheelPct = promo && !isMemberCode(promo.code) ? promo.pct : 0;
  const best = bestDiscount(lines, wheelPct, member?.pct ?? 0);
  const code =
    best.source === "member"
      ? memberCode(member!.cycle)
      : best.source === "wheel"
        ? promo!.code
        : best.source === "bundle"
          ? bundleCode(best.bundle)
          : null;
  return { amount: best.amount, pct: best.pct, code };
}

/** Naziv popusta za obaveštenja i potvrde, prema sačuvanom kodu. */
export function discountLabel(code: string | null | undefined): string {
  if (code === LEGACY_BUNDLE_CODE) return "Popust za 2+ komada";
  if (code?.includes("EXIT DUO") || code?.includes("EXIT TRIO")) return `Paket ${code}`;
  if (isMemberCode(code)) return `${MEMBER_PCT}% uz nalog`;
  if (isSecondPair(code)) return `Drugi par uz porudžbinu ${code!.split(" ").pop()}`;
  if (code?.startsWith("POPUST-")) return `Popust ${code.split("-")[1]}% (${code})`;
  if (code?.startsWith("TOCAK-")) return `Točak sreće (${code})`;
  return code ? `Popust (${code})` : "Popust";
}

/** Ušteda paketa za dati broj parova (za tekstove koji ne zavise od korpe). */
export const bundleSaving = (pairs: number) => bundlePlan(pairs).saving;
