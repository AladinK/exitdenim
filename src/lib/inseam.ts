// Dužina nogavice po veličini (vlasnik, 3. 12. 2026: „najvažnije“, da se kupci ne vraćaju
// zbog dužine). Meri se po unutrašnjem šavu, od međunožja do dna, u cm. Vlasnik je upisuje
// u administraciji (`products.inseam_cm`, npr. {"32": 84}); dok je nema, sajt o dužini ćuti:
// brojeve nikad ne izmišljamo i ne procenjujemo.

/** Uputstvo za merenje, ispod dužina na strani modela. */
export const MEASURE_HOW =
  "Izmerite farmerke koje vam najbolje stoje: po unutrašnjem šavu, od međunožja do dna nogavice, i uporedite.";

/** Dužina nogavice za veličinu; null kad nije upisana ili nije razuman broj. */
export function inseamFor(inseam: unknown, size: string): number | null {
  if (!inseam || typeof inseam !== "object" || Array.isArray(inseam)) return null;
  const raw = (inseam as Record<string, unknown>)[size];
  if (raw == null || raw === "") return null;
  const v = Number(raw);
  return Number.isFinite(v) && v >= 50 && v <= 120 ? Math.round(v * 2) / 2 : null;
}

/** Upisane dužine, redom kao veličine modela (veličine bez dužine se preskaču). */
export function inseamTable(inseam: unknown, sizes: string[]): { size: string; cm: number }[] {
  return sizes
    .map((size) => ({ size, cm: inseamFor(inseam, size) }))
    .filter((r): r is { size: string; cm: number } => r.cm != null);
}

/** Ista dužina u svim upisanim veličinama (tada je dovoljan jedan red umesto tabele). */
export function sameInseam(rows: { cm: number }[]): number | null {
  return rows.length > 0 && rows.every((r) => r.cm === rows[0].cm) ? rows[0].cm : null;
}

/** 84 → „84 cm“, 84.5 → „84,5 cm“. */
export const formatCm = (cm: number) => `${String(cm).replace(".", ",")} cm`;

/** Kratko, za specifikaciju modela: „84 cm“ ili „82–86 cm, zavisi od broja“. */
export function inseamSummary(rows: { cm: number }[]): string | null {
  if (!rows.length) return null;
  const same = sameInseam(rows);
  if (same != null) return formatCm(same);
  const values = rows.map((r) => r.cm);
  return `${String(Math.min(...values)).replace(".", ",")}–${formatCm(Math.max(...values))}, zavisi od broja`;
}

/**
 * Dužine iz polja u administraciji ({"32": "84"}): prazna polja se izostavljaju, a
 * neispravan broj vraća grešku sa veličinom. Bez ijedne dužine kolona ostaje prazna (null).
 */
export function parseInseamDraft(
  draft: Record<string, string>,
  sizes: string[],
): { value: Record<string, number> | null; error: string | null } {
  const value: Record<string, number> = {};
  for (const size of sizes) {
    const raw = (draft[size] ?? "").replace(",", ".").replace(/cm/i, "").trim();
    if (!raw) continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 50 || n > 120) {
      return {
        value: null,
        error: `Dužina nogavice za broj ${size} nije ispravna (upiši cm, npr. 84).`,
      };
    }
    value[size] = Math.round(n * 2) / 2;
  }
  return { value: Object.keys(value).length ? value : null, error: null };
}

/** Natpis ispod fotografija. */
export const modelCaption = (heightCm?: number | null) =>
  heightCm ? `Model na fotografijama je visok ${heightCm} cm.` : null;
