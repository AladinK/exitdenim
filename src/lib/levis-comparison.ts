// Poređenje EXIT i Levi's farmerki (/exit-ili-levis).
//
// Pravila (Zakon o oglašavanju, čl. 14, uporedno oglašavanje): poredimo samo proverljiva
// svojstva (cena, sastav, poreklo, veličine, krojevi po nazivu), ne omalovažavamo tuđi žig,
// ne predstavljamo EXIT kao kopiju ili zamenu Levi's farmerki i jasno kažemo ko je napisao stranicu.
//
// Levi's podaci su prepisani sa javne stranice prodavnice na dan LEVIS_CHECKED; kad se menjaju,
// menja se samo ovaj fajl i datum. EXIT cene nikad ne pišemo ovde: dolaze iz živog kataloga.

import { fitName } from "@/lib/fit-names";
import { BRAND, SIZE_EXCHANGE } from "@/lib/brand";
import { BUNDLE_OFFERS, bundleSentence } from "@/lib/bundle-pricing";
import { din, minPrice, soldOut } from "@/lib/home-content";
import { PLACE_COUNT } from "@/lib/prodajna-mesta";

export const LEVIS_CHECKED = "2026-12-03";
/** Sa tvrdim razmacima, da se datum ne lomi u dva reda. */
export const LEVIS_CHECKED_LABEL = "3.\u00a012.\u00a02026.";

export const LEVIS_SOURCE = {
  name: "Fashion&Friends",
  url: "https://www.fashionandfriends.com/rs/muskarci/odeca/farmerke/filter/brend:levis/",
} as const;

/** Jedan Levi's model sa javnom stranicom proizvoda: sastav i poreklo kako ih prodavnica navodi. */
export const LEVIS_SAMPLE = {
  model: "501",
  sku: "LV00501-3719",
  material: "99% pamuk, 1% elastin",
  origin: "Egipat",
  url: "https://www.fashionandfriends.com/rs/levis-501-muske-farmerke-lv00501-3719/",
} as const;

/**
 * Redovne cene (ne snižene) muških Levi's modela koje smo videli kod LEVIS_SOURCE na dan
 * LEVIS_CHECKED. Opseg je ono što smo videli, ne zvanični cenovnik.
 */
export const LEVIS_PRICES: { model: string; name: string; min: number; max: number }[] = [
  { model: "501", name: "501 Original", min: 12990, max: 18990 },
  { model: "502", name: "502 Taper", min: 11990, max: 18990 },
  { model: "505", name: "505 Regular", min: 10990, max: 10990 },
  { model: "511", name: "511 Slim", min: 11990, max: 15490 },
  { model: "512", name: "512 Slim Taper", min: 11990, max: 15490 },
  { model: "514", name: "514 Straight", min: 15490, max: 15490 },
  { model: "555", name: "555 Relaxed Straight", min: 12990, max: 12990 },
  { model: "568", name: "568 Loose Straight", min: 14490, max: 14490 },
];
/** Najniža i najviša redovna cena svih Levi's muških farmerki koje smo videli (i modela van tabele). */
export const LEVIS_SEEN_RANGE = { min: 9690, max: 18990 } as const;
/**
 * Levi's cene se osvežavaju na 3 meseca; posle toga ih kratki prikazi (stranica proizvoda)
 * sami skrivaju, da se ne vide zastarele cene.
 */
export function levisPricesFresh(now: Date = new Date()): boolean {
  const age = now.getTime() - Date.parse(`${LEVIS_CHECKED}T00:00:00Z`);
  return age >= 0 && age <= 92 * 86_400_000;
}
/** Najniža snižena cena koju smo videli (512, −60%): Levi's na sniženju može biti jeftiniji od EXIT-a. */
export const LEVIS_LOWEST_SALE = { model: "512", price: 5796 } as const;

/**
 * Najbliži EXIT kroj po opisu kroja (nazivu i obliku nogavice), ne po merama.
 * Vlasnik potvrđuje mapiranje pre objave.
 */
export const FIT_MAP: { levis: string[]; exit: string; to: string; why: string }[] = [
  {
    levis: ["511 Slim", "512 Slim Taper"],
    exit: "Slim",
    to: "/slim-farmerke",
    why: "Uzak kroj koji prati nogu i sužava se ka dnu.",
  },
  {
    levis: ["502 Taper"],
    exit: "Regular Slim",
    to: "/regular-slim-farmerke",
    why: "Više mesta u butini i sedištu, nogavica se blago sužava ka dnu.",
  },
  {
    levis: ["501 Original", "505 Regular", "514 Straight", "555 Relaxed Straight"],
    exit: "Regular (ravna nogavica)",
    to: "/relaxed-farmerke",
    why: "Komotniji kroj sa ravnom nogavicom od butine do dna.",
  },
  {
    levis: ["527 Slim Bootcut"],
    exit: "Bootcut",
    to: "/wide-flare",
    why: "Uži do kolena, pa se nogavica blago širi.",
  },
];

/** EXIT brojevi (isti kao Levi's W). */
export const EXIT_SIZES = ["31", "32", "33", "34", "36", "38", "40"] as const;

/**
 * Levi's brojevi koje EXIT ne šije: koji EXIT broj uzeti. Pravilo je isto kao u vodiču
 * („Šta ako sam između dve veličine?“): uži kroj veći broj, širi kroj može manji.
 */
export const BETWEEN_SIZES: { levis: string; narrow: string; wide: string }[] = [
  { levis: "W35", narrow: "36", wide: "34 ili 36" },
  { levis: "W37", narrow: "38", wide: "36 ili 38" },
  { levis: "W39", narrow: "40", wide: "38 ili 40" },
];

type Item = Parameters<typeof minPrice>[0][number] & { fit?: string | null };

const jeansOnly = (products: Item[]) =>
  products.filter((p) => {
    const c = String(p.category ?? "").toLowerCase();
    return c !== "chino" && c !== "cargo" && p.fit !== "Cargo";
  });

/** Opseg EXIT cena farmerki iz kataloga; null kad katalog nije dostupan. */
export function exitJeansRange(products: Item[]) {
  const prices = jeansOnly(products)
    .map((p) => Number(p.retail))
    .filter((n) => Number.isFinite(n) && n > 0);
  return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null;
}

/** EXIT krojevi farmerki koji su trenutno u prodaji, redom kao na sajtu. */
const FIT_ORDER = ["Slim", "Regular Slim", "Relaxed", "Bootcut", "Flare", "Cropped"];
export function exitFits(products: Item[]) {
  const fits = new Set(jeansOnly(products).filter((p) => !soldOut(p)).map((p) => String(p.fit ?? "")));
  return FIT_ORDER.filter((f) => fits.has(f));
}

/** Krojevi iz FIT_MAP za koje EXIT trenutno ima model u prodaji. */
export function availableFitMap(products: Item[]) {
  // Bez kataloga (baza ne odgovara) prikazujemo celu mapu umesto prazne sekcije.
  if (!products.length) return FIT_MAP;
  const fits = new Set(exitFits(products));
  return FIT_MAP.filter((row) => fits.has(row.exit.replace(/ \(.*\)$/, "")));
}

const range = (min: number, max: number) => (min === max ? din(min) : `${din(min).replace(" din", "")}–${din(max)}`);

export type ComparisonRow = { label: string; exit: string; levis: string };

export function comparisonRows(products: Item[]): ComparisonRow[] {
  const exit = exitJeansRange(products);
  return [
    {
      label: "Redovna cena",
      exit: exit ? range(exit.min, exit.max) : "Pogledajte u katalogu",
      levis: `${range(LEVIS_SEEN_RANGE.min, LEVIS_SEEN_RANGE.max)} (${LEVIS_SOURCE.name}, ${LEVIS_CHECKED_LABEL})`,
    },
    {
      label: "Više pari",
      exit: `2 para po izboru ${din(BUNDLE_OFFERS.duo.saving)} manje, 3 para ${din(BUNDLE_OFFERS.trio.saving)} manje`,
      levis: "Povremena sniženja, zavise od prodavnice",
    },
    {
      label: "Veličine",
      exit: "Broj struka 31–40, brojevi prate Levi's",
      levis: "Broj struka (W) i dužina nogavice (L)",
    },
    {
      label: "Dužina nogavice",
      exit: "Bira se samo broj, bez posebne oznake dužine",
      levis: "Više dužina za isti broj (npr. L30, L32, L34)",
    },
    {
      label: "Izbor krojeva",
      exit: exitFits(products).map(fitName).join(", ") || "Pogledajte u katalogu",
      levis: "Veći izbor: 501, 502, 505, 511, 512, 514, 555, 568 i drugi",
    },
    {
      label: "Materijal",
      exit: "Većina modela 98% pamuk, 2% elastin",
      levis: `Zavisi od modela (npr. ${LEVIS_SAMPLE.model}: ${LEVIS_SAMPLE.material})`,
    },
    {
      label: "Gde se šije",
      exit: `U našoj radionici u Novom Pazaru (${BRAND.legalName})`,
      levis: `Zavisi od modela (npr. ${LEVIS_SAMPLE.model}: ${LEVIS_SAMPLE.origin})`,
    },
    {
      label: "Gde se kupuje",
      exit: `Online (pouzećem, besplatna dostava po Srbiji) i u radnjama partnera u ${PLACE_COUNT} gradova`,
      levis: "U radnjama i online prodavnicama, uslovi zavise od prodavnice",
    },
    {
      label: "Zamena veličine",
      exit: `U roku od ${SIZE_EXCHANGE.days} dana, troškove snosi EXIT`,
      levis: "Zavisi od prodavnice",
    },
  ];
}

export type Question = { q: string; a: string };

export function comparisonQuestions(products: Item[]): Question[] {
  const exit = exitJeansRange(products);
  return [
    {
      q: "Da li su EXIT veličine iste kao Levi's?",
      a: "Naši brojevi prate Levi's broj struka (W): ako nosite Levi's W32, kod nas krenite od 32. To je orijentir, a ne garancija, jer isti broj ne stoji jednako u svakom kroju. Šijemo brojeve 31, 32, 33, 34, 36, 38 i 40. Dužinu nogavice ne birate posebno; ako vam je duga, krojač je može skratiti uz originalni porub.",
    },
    {
      q: "Nosim Levi's W35, W37 ili W39. Koji EXIT broj da uzmem?",
      a: "Te brojeve ne šijemo. Za Slim i Regular Slim uzmite prvi veći broj: za W35 36, za W37 38, za W39 40. Za Regular i Bootcut, koji su komotniji, možete uzeti i prvi manji broj. Ako ne pogodite, veličinu menjamo o našem trošku.",
    },
    {
      q: "Koliko koštaju Levi's farmerke u Srbiji?",
      a: `U prodavnici ${LEVIS_SOURCE.name} smo ${LEVIS_CHECKED_LABEL} videli redovne cene muških Levi's farmerki od ${din(LEVIS_SEEN_RANGE.min)} do ${din(LEVIS_SEEN_RANGE.max)}. Na sniženju su neki modeli bili i jeftiniji (${LEVIS_LOWEST_SALE.model} za ${din(LEVIS_LOWEST_SALE.price)}). Cene se menjaju, pa aktuelnu cenu proverite u prodavnici.`,
    },
    {
      q: "Koliko koštaju EXIT farmerke?",
      a: exit
        ? `EXIT farmerke koštaju od ${din(exit.min)}${exit.max !== exit.min ? ` do ${din(exit.max)}` : ""}. ${bundleSentence()} Dostava po Srbiji je besplatna, a plaćate pouzećem.`
        : `Aktuelne cene su u katalogu. Za dva ili tri para po izboru cena po paru je niža (${BUNDLE_OFFERS.duo.name}, ${BUNDLE_OFFERS.trio.name}). Dostava po Srbiji je besplatna, a plaćate pouzećem.`,
    },
    {
      q: "Koji EXIT kroj je najbliži Levi's 511 ili 512?",
      a: "Slim: uzak je, prati nogu i sužava se ka dnu. Ako vam je 511 tesan u butini, probajte Regular Slim.",
    },
    {
      q: "Koji EXIT kroj je najbliži Levi's 502?",
      a: "Regular Slim: ima više mesta u butini i sedištu, a nogavica se blago sužava ka dnu. Po opisu kroja to je najbliže modelu 502 Taper.",
    },
    {
      q: "Da li je EXIT kopija Levi's farmerki?",
      a: `Nije. EXIT je srpski brend sa sopstvenim krojevima, koje šijemo u Novom Pazaru (${BRAND.legalName}). Nismo povezani sa kompanijom Levi Strauss & Co. Poređenje postoji samo da biste lakše izabrali broj i kroj ako ste do sada nosili Levi's.`,
    },
  ];
}
