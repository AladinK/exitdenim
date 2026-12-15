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
