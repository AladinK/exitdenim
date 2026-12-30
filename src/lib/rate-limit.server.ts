import { createHash, randomBytes } from "node:crypto";

// Jednostavno ograničenje broja zahteva po ključu (npr. IP), u memoriji serverske instance.
// Ne zamenjuje zaštitu na nivou hostinga, ali usporava masovno ispitivanje savetnika.
const hits = new Map<string, { n: number; reset: number }>();

export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const hit = hits.get(key);
  if (!hit || now > hit.reset) {
    hits.set(key, { n: 1, reset: now + windowMs });
    if (hits.size > 5_000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
    return true;
  }
  hit.n += 1;
  return hit.n <= limit;
}

const seen = new Map<string, { values: Set<string>; reset: number }>();
/** Vrednost je unos kupca, a na sajtu piše da se ne čuva: pamti se samo otisak, sa solju iz memorije. */
const salt = randomBytes(16);
const print = (value: string) =>
  createHash("sha256").update(salt).update(value).digest("base64url").slice(0, 16);

/**
 * Broji samo RAZLIČITE vrednosti po ključu: isti kupac koji se vraća sa istim unosom ne troši
 * granicu, a ko redom menja vrednosti da bi iz odgovora pročitao mere krojeva brzo je potroši.
 */
export function allowDistinct(
  key: string,
  value: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): boolean {
  let entry = seen.get(key);
  if (!entry || now > entry.reset) {
    entry = { values: new Set(), reset: now + windowMs };
    seen.set(key, entry);
    if (seen.size > 5_000) for (const [k, v] of seen) if (now > v.reset) seen.delete(k);
  }
  const mark = print(value);
  if (entry.values.has(mark)) return true;
  if (entry.values.size >= limit) return false;
  entry.values.add(mark);
  return true;
}
