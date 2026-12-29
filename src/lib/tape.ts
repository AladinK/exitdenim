// Računica krojačkog metra (src/components/finder/Tape.tsx), odvojena da se proveri testom.

/** Razmak između dve crtice na metru, u pikselima: jedan centimetar ili kilogram. */
export const TAPE_PX = 10;

export const clampTo = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Preko kraja metar ide teže i vraća se, umesto da stane kao da je pokvaren. */
export function withEdges(pos: number, min: number, max: number) {
  if (pos < min) return min - Math.min(4, (min - pos) / 3);
  if (pos > max) return max + Math.min(4, (pos - max) / 3);
  return pos;
}

export type Sample = { t: number; x: number };

/**
 * Brzina prsta pri puštanju, u pikselima po milisekundi. Ko je zastao pa podigao prst, hoće baš taj
 * broj: tada je brzina 0 i metar ostaje na mestu.
 */
export function releaseSpeed(samples: Sample[], now: number) {
  const recent = samples.filter((s) => now - s.t <= 90);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (now - last.t > 50 || last.t === first.t) return 0;
  const speed = (last.x - first.x) / (last.t - first.t);
  return Math.abs(speed) < 0.25 ? 0 : speed;
}

/** Gde metar staje posle puštanja: uvek tačno na crtici. */
export function restingPlace(pos: number, speed: number, min: number, max: number) {
  return clampTo(Math.round(pos - (speed * 210) / TAPE_PX), min, max);
}
