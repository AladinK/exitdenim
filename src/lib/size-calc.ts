// EXIT fit rule from the owner: 180–185 cm, 94 kg → 34 (uže), 36 (komotnije).
export const SIZE_STEPS = ["31", "32", "33", "34", "36", "38", "40"];

export type Preference = "usko" | "komotno";

/** Granice težine (kg) između koraka u SIZE_STEPS, „uže“ (pravilo vlasnika, za 180–185 cm). */
export const WEIGHT_BOUNDS = [72, 79, 86, 97, 105, 114] as const;

/**
 * Iste granice za „komotnije“ (vlasnik, 29. 12. 2026: „uvek preporuči malo komotniji broj“).
 * Veći broj dolazi ranije, ali ne svima: ko je tek ušao u svoj broj, u njemu već ima mesta, a
 * ceo korak više (naročito 34 → 36) bio bi preširok. 94 kg i dalje daje 36.
 */
export const COMFORT_BOUNDS = [65, 75, 82, 90, 103, 111] as const;

export const boundsFor = (pref: Preference): readonly number[] =>
  pref === "komotno" ? COMFORT_BOUNDS : WEIGHT_BOUNDS;

const REFERENCE_HEIGHT = 182.5;
/** Izraženiji stomak: kao nekoliko kilograma više, da se ne sabere sa „komotnije“ u dva broja. */
const TUMMY_KG = 6;

/** Težina svedena na 180–185 cm: isti kilogrami su na nižem čoveku širi struk, na višem uži. */
export function weightAtReference(heightCm: number, weightKg: number, bigTummy = false) {
  return (weightKg * REFERENCE_HEIGHT) / heightCm + (bigTummy ? TUMMY_KG : 0);
}

/** Korak u SIZE_STEPS po visini, težini i želji „uže/komotnije“. */
export function sizeIndexFor(
  heightCm: number,
  weightKg: number,
  pref: Preference = "usko",
  bigTummy = false,
  extraKg = 0,
) {
  const kg = weightAtReference(heightCm, weightKg, bigTummy) + extraKg;
  const bounds = boundsFor(pref);
  const i = bounds.findIndex((bound) => kg < bound);
  return i === -1 ? bounds.length : i;
}

/**
 * Mere van naših brojeva (procena): iznad ove granice je i 40 verovatno tesan, ispod druge je i 31
 * verovatno širok. Kupcu to kažemo pre porudžbine, umesto da mu ćutke damo krajnji broj.
 */
const LARGEST_FITS_TO = 120;
const SMALLEST_FITS_FROM = 58;
export type SizeLimit = "najveci" | "najmanji" | null;

export function sizeLimit(heightCm: number, weightKg: number, bigTummy = false): SizeLimit {
  const kg = weightAtReference(heightCm, weightKg, bigTummy);
  if (kg > LARGEST_FITS_TO) return "najveci";
  return kg < SMALLEST_FITS_FROM ? "najmanji" : null;
}

/** Broj za korak; kad ga nema na stanju, sledeći veći koji ima (null kad nema nijednog). */
export function sizeAtStep(i: number, available: string[] = SIZE_STEPS) {
  i = Math.max(0, Math.min(SIZE_STEPS.length - 1, i));
  const size = SIZE_STEPS[i];
  if (available.includes(size)) return size;
  return SIZE_STEPS.slice(i).find((s) => available.includes(s)) ?? null;
}

export function recommendSize(
  heightCm: number,
  weightKg: number,
  pref: Preference,
  available: string[] = SIZE_STEPS,
) {
  return sizeAtStep(sizeIndexFor(heightCm, weightKg, pref), available);
}
