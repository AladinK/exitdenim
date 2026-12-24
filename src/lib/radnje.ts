// Tipovi i pomoćne funkcije za strane radnji. Bez podataka o radnjama: oni su u radnje.server.ts.

/** Radno vreme od ponedeljka do nedelje: [otvara, zatvara] ili null kad je zatvoreno. */
export type WeekHours = [
  [string, string] | null,
  [string, string] | null,
  [string, string] | null,
  [string, string] | null,
  [string, string] | null,
  [string, string] | null,
  [string, string] | null,
];

export type CityStore = {
  /** Adresa stranice radnje: /radnja/<slug>. */
  slug: string;
  name: string;
  street: string;
  postalCode: string;
  phone?: string;
  /** E.164, za schema.org i tel: link. */
  phoneE164?: string;
  lat?: number;
  lon?: number;
  /** Google Maps place_id radnje; nema ga kad radnja nema Google profil. */
  placeId?: string;
  instagram?: string;
  /** Šta radnja drži, po njenim objavama na Instagramu i Facebooku (23. 12. 2026). */
  offer?: string[];
  /** Radno vreme sa Google profila radnje (HOURS_CHECKED). */
  hours?: WeekHours;
};

/** Kada je radno vreme radnji poslednji put prepisano sa njihovih Google profila. */
export const HOURS_CHECKED = "23. 12. 2026.";

export type StoreCity = {
  slug: string;
  name: string;
  country: CityCountry;
  stores: CityStore[];
  local: string;
};

export type CityCountry = "RS" | "BA" | "ME";

export const COUNTRY_NAME: Record<CityCountry, string> = {
  RS: "Srbija",
  BA: "Bosna i Hercegovina",
  ME: "Crna Gora",
};

export type StorePhoto = {
  src: string;
  small: string;
  smallWidth: number;
  width: number;
  height: number;
  alt: string;
};

export type StoreMedia = {
  /** Prva je naslovna; ostale idu u galeriju. */
  photos: StorePhoto[];
  /** Fotografija za deljenje linka, 1200 × 630. */
  share: string;
  /** object-position naslovne kad se iseca (da se vidi natpis radnje). */
  focus?: string;
  video?: { src: string; width: number; height: number; seconds: number };
};

export type Country = "Srbija" | "Bosna i Hercegovina" | "Crna Gora";

export type Place = { name: string; lat: number; lon: number };

export const HEADQUARTERS: Place & { label: string } = {
  name: "Novi Pazar",
  label: "Sedište i proizvodnja",
  lat: 43.1367,
  lon: 20.5122,
};

/** Sve što vidi odobren biznis nalog. */
export type StoreNetwork = {
  cities: StoreCity[];
  places: Record<Country, Place[]>;
  media: Record<string, StoreMedia>;
};

export const storePath = (slug: string) => `/radnja/${slug}`;

export const findStore = (cities: StoreCity[], slug: string) => {
  for (const city of cities) {
    const store = city.stores.find((s) => s.slug === slug);
    if (store) return { city, store };
  }
  return undefined;
};

export const mapsUrl = (store: CityStore, city: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${store.name}, ${store.street}, ${city}`,
  )}${store.placeId ? `&query_place_id=${store.placeId}` : ""}`;
