// EXIT fit rule from the owner: 180–185 cm, 94 kg → 34 (uže), 36 (komotnije).
export const SIZE_STEPS = ["31", "32", "33", "34", "36", "38", "40"];

export type Preference = "usko" | "komotno";

/** Granice težine (kg) između koraka u SIZE_STEPS (pravilo vlasnika, za 180–185 cm). */
export const WEIGHT_BOUNDS = [72, 79, 86, 97, 105, 114] as const;

/** Korak u SIZE_STEPS po visini i težini (pravilo vlasnika), pre želje „uže/komotnije“. */
export function sizeIndexFor(heightCm: number, weightKg: number) {
  let i = WEIGHT_BOUNDS.findIndex((bound) => weightKg < bound);
  if (i === -1) i = WEIGHT_BOUNDS.length;
  if (heightCm >= 192) i -= 1; // taller at same weight → slimmer waist
  if (heightCm <= 168) i += 1;
  return i;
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
  return sizeAtStep(sizeIndexFor(heightCm, weightKg) + (pref === "komotno" ? 1 : 0), available);
}
