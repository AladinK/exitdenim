/**
 * Naziv kroja za kupca. Vlasnik (29. 12. 2026): „Relaxed je zapravo Regular“. U bazi, šablonima i
 * adresi /relaxed-farmerke ostaje „Relaxed“, a kupac svuda vidi „Regular“.
 */
/**
 * Regular je opušteniji i širi od Regular Slim (vlasnik, 29. 12. 2026), a na glavnim fotografijama se
 * to ne vidi. Prva ide fotografija na kojoj se vidi ravna, šira nogavica, ako je model ima; inače
 * redosled ostaje kakav je u bazi.
 */
export function withClearPhoto<
  T extends { fit?: string | null; image_url?: string | null; gallery?: unknown },
>(p: T): T {
  if (p.fit !== "Relaxed" || !Array.isArray(p.gallery)) return p;
  const clear = p.gallery.find(
    (url): url is string => typeof url === "string" && /\/regular-ravna-nogavica-exit-/.test(url),
  );
  if (!clear) return p;
  return { ...p, image_url: clear, gallery: [clear, ...p.gallery.filter((url) => url !== clear)] };
}

export const fitName = (fit?: string | null): string =>
  fit === "Relaxed" ? "Regular" : (fit ?? "");
