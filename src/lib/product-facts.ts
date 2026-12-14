// Činjenice iz podataka modela (kako ih vlasnik upiše u adminu), za prikaz na stranici proizvoda.

/** Udeo elastina u sastavu: "98% pamuk, 2% elastin" → 2; bez elastina → null. */
export function stretchPct(fabric: string | null | undefined): number | null {
  const m = /(\d+(?:[.,]\d+)?)\s*%\s*(?:elastin|elastan|elastane|spandex|lycra)/i.exec(
    fabric ?? "",
  );
  return m ? Number(m[1].replace(",", ".")) : null;
}

/** Težina tkanine u uncama: "12 oz" → "12", "9.5 oz" → "9,5"; "Nije navedena" → null. */
export function weightOz(weight: string | null | undefined): string | null {
  const m = /(\d+(?:[.,]\d+)?)\s*oz/i.exec(weight ?? "");
  return m ? m[1].replace(".", ",") : null;
}
