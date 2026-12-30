// Računica krojačkog metra (src/components/finder/Tape.tsx), odvojena da se proveri testom.

/** Razmak između dve crtice na metru, u pikselima: jedan korak (centimetar, kilogram ili 0,5 cm). */
export const TAPE_PX = 10;

/** Pikseli po jedinici mere: korak od 0,5 cm daje 20 px po centimetru, pa je prst jednako precizan. */
export const pxPerUnit = (step = 1) => TAPE_PX / step;

/** Najbliža crtica. */
export const snapTo = (value: number, step = 1) => Math.round(value / step) * step;

/** Broj za prikaz, sa našim zarezom: 44,5. */
export const showNumber = (value: number) => String(value).replace(".", ",");

/** Ukucan broj: zarez i tačka su isto; prazno i nedovršeno („,“) nisu broj. */
export function readNumber(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  if (!/^\d+\.?\d*$/.test(clean)) return null;
  return Number(clean);
}

/** Šta sme da ostane u polju dok kupac kuca: cifre, i jedna decimala kad je korak manji od 1. */
export function typedText(text: string, step = 1): string {
  if (step >= 1) return text.replace(/\D/g, "").slice(0, 3);
  const [whole, ...rest] = text.replace(/[^\d.,]/g, "").split(/[.,]/);
  const cm = whole.slice(0, 3);
  return rest.length ? `${cm},${rest.join("").slice(0, 1)}` : cm;
}

export const clampTo = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Preko kraja metar ide teže i vraća se, umesto da stane kao da je pokvaren. */
export function withEdges(pos: number, min: number, max: number, step = 1) {
  const most = 4 * step;
  if (pos < min) return min - Math.min(most, (min - pos) / 3);
  if (pos > max) return max + Math.min(most, (pos - max) / 3);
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
export function restingPlace(pos: number, speed: number, min: number, max: number, step = 1) {
  return clampTo(snapTo(pos - (speed * 210) / pxPerUnit(step), step), min, max);
}
