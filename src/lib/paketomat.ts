// Pravila Pošte Srbije za paketomate, kako ih Pošta sama navodi (provereno 2. 12. 2026):
// - paketomat.posta.rs: pošiljka čeka 48 sati u paketomatu; obaveštenje stiže Viberom ili SMS-om.
// - postexpress.rs (Danas za sutra – isporuka na paketomatu): posle toga se otprema u isporučnu
//   poštu nadležnu za paketomat i tamo čuva do isteka roka čuvanja (5 radnih dana).
// - posta.rs (vest o paketomatima na NIS Petrol i Gazprom pumpama): plaća se na kasi pumpe.
//   NIS: gotovinom ili karticom, u radno vreme pumpe.
// - Odgovor Pošte od 24. 11. 2026: plaćanje na samom paketomatu (van pumpi) tek planiraju,
//   pa pouzeće ide samo na Poštine paketomate na pumpama.
// Ako Pošta promeni pravila, menja se samo ovde.

export const PAKETOMAT = {
  /** Koliko sati paket čeka u paketomatu. */
  hours: 48,
  /** Rok čuvanja u pošti kojoj paketomat pripada. */
  postOfficeDays: 5,
} as const;

export type ShippingMethod = "courier" | "paketomat";

export const isPaketomat = (method?: string | null): boolean => method === "paketomat";
