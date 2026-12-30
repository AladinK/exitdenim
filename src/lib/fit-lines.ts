import { zoneRows } from "@/lib/fit/text";
import type { SizeAdvice } from "@/lib/fit/types";

/** Ocene u jednom redu za spisak krojeva: „Struk: taman · Butine: dovoljno prostora“. */
export const zoneLine = (a: SizeAdvice) =>
  a.zones
    ? zoneRows(a.zones)
        .slice(0, 2)
        .map((row) => `${row.label}: ${row.value.toLowerCase()}`)
        .join(" · ")
    : "";

/** Broj u spisku krojeva: dok je kupac između dva broja, oba, isto kao u kartici sa preporukom. */
export const sizeLabel = (a: SizeAdvice) => (a.between ? a.between.join(" ili ") : a.size);
