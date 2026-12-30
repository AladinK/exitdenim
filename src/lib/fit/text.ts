// Sve rečenice o broju, na jednom mestu i samo iz ocena motora. Nijedna pohvala nije upisana
// unapred, nijedan procenat, i nikad „uzmi kaiš“ kao rešenje (vlasnikov nalog, 29. 12. 2026).
import { fitName } from "@/lib/fit-names";
import type { Basis, FitProfile, NoFitReason, ProductAdvice, SizeAdvice, Zones } from "./types";

export const ZONE_LABEL = {
  struk: {
    pripijen: "Pripijen",
    taman: "Taman",
    "malo-komotan": "Malo komotniji",
    komotan: "Komotan",
  },
  butine: { pripijeno: "Pripijeno", dovoljno: "Dovoljno prostora", komotno: "Komotno" },
  sediste: { pripijeno: "Pripijeno", dovoljno: "Udobno", komotno: "Komotno" },
  duzina: {
    "iznad-clanka": "Iznad članka",
    "do-clanka": "Do članka",
    "do-patike": "Do patike",
    "preko-patike": "Preko patike",
    "nabira-se": "Duža, nabira se",
    nepoznato: "Zavisi od visine",
  },
} as const;

/** Redovi za prikaz: Struk — Taman, Butine — Dovoljno prostora… */
export const zoneRows = (z: Zones) => [
  { label: "Struk", value: ZONE_LABEL.struk[z.struk] },
  { label: "Butine", value: ZONE_LABEL.butine[z.butine] },
  { label: "Sedište", value: z.sediste ? ZONE_LABEL.sediste[z.sediste] : "Nije izmereno" },
  { label: "Dužina", value: ZONE_LABEL.duzina[z.duzina] },
];

/** Isti redovi dok broja nema, da kartica odmah ima svoj oblik. */
export const ZONE_NAMES = ["Struk", "Butine", "Sedište", "Dužina"].map((label) => ({
  label,
  value: "–",
}));

const WAIST: Record<Exclude<Zones["struk"], "komotan">, string> = {
  pripijen: "pojas stoji pripijeno, bez stezanja",
  taman: "pojas ti stoji taman",
  "malo-komotan": "pojas je malo komotniji",
};
const THIGH: Record<Zones["butine"], string> = {
  pripijeno: "uz butine je pripijen",
  dovoljno: "u butinama imaš dovoljno prostora",
  komotno: "u butinama je komotan",
};
/** Kad je pojas širok, to se kaže otvoreno i kupac se upućuje na drugi kroj. */
const LOOSE_WAIST = "Verovatno će ti bolje stajati drugi kroj.";

/** Gde bi manji broj stezao; `null` kad to nije razlog. */
const tightWhere = (reasons: SizeAdvice["reasons"]) =>
  reasons.includes("butina") ? "u butinama" : reasons.includes("sediste") ? "u sedištu" : null;

/** Zašto baš taj broj, iz stvarnih ocena za njega. */
export function explain(
  a: Pick<SizeAdvice, "size" | "zones" | "reasons">,
  fit?: string | null,
): string {
  if (!a.zones || !a.size) return "";
  const { struk, butine } = a.zones;
  const name = fit ? `${fitName(fit)} u broju ${a.size}` : `Broj ${a.size}`;
  const tight = tightWhere(a.reasons);
  // Isti kroj, veći broj zbog nogu: pojas je zato komotniji, i to se kaže kao izbor, ne kao greška.
  if (a.reasons.includes("mesto-u-butini") && butine !== "pripijeno")
    return struk === "komotan"
      ? `${name}: broj prati tvoje butine, pa ti je pojas komotan. Ako voliš pojas uz struk, pogledaj i drugi kroj.`
      : `${name}: broj prati tvoje butine i daje im mesta, a ${WAIST[struk]}.`;
  if (struk === "komotan")
    return tight
      ? `${name}: manji broj bi te stezao ${tight}, a u ovom će ti pojas biti širok. ${LOOSE_WAIST}`
      : `${name}: pojas će ti u ovom kroju biti širok. ${LOOSE_WAIST}`;
  if (tight) return `${name}: manji broj bi te stezao ${tight}, a u ovom ${WAIST[struk]}.`;
  if (butine === "pripijeno")
    return struk === "pripijen"
      ? `${name}: pripijen je i u pojasu i uz butine.`
      : `${name}: ${WAIST[struk]}, a ${THIGH[butine]}.`;
  if (butine === "komotno" && struk === "malo-komotan")
    return `${name}: ${THIGH[butine]}, a i ${WAIST[struk]}.`;
  return `${name}: ${THIGH[butine]}, a ${WAIST[struk]}.`;
}

export const NO_FIT_TEXT =
  "Ovaj model ti verovatno neće odgovarati. Pronašli smo krojeve koji bi mogli bolje da ti stoje.";
export const NO_FIT_ALONE = "Ovaj model ti verovatno neće odgovarati.";
/** Kad kupcu ne odgovara nijedan kroj. */
export const NO_FIT_ANY = "Za tvoje mere trenutno nemamo broj koji bi ti dobro stajao.";
export const NO_FIT_WHY: Record<NoFitReason, string> = {
  "pojas-tesan": "I najveći broj ovog modela bio bi ti tesan u pojasu.",
  "pojas-sirok": "I najmanji broj ovog modela bio bi ti preširok u pojasu.",
  "butina-tesna": "Broj koji ti odgovara u pojasu stezao bi te u butini.",
  "sediste-tesno": "Broj koji ti odgovara u pojasu stezao bi te u sedištu.",
  "broj-ne-postoji": "Ovaj model ne šijemo u broju koji bi ti odgovarao u pojasu.",
  "nema-mera": "Za ovaj model još nemamo izmerene brojeve, pa ne možemo da ti preporučimo broj.",
};
export const BETWEEN_TEXT =
  "Između dve si veličine. Izmeri pojas farmerki koje već nosiš kako bismo preciznije odredili tvoj broj.";
export const CONFLICT_TEXT =
  "Broj koji najčešće nosiš i tvoje mere ne govore isto. Izmeri pojas farmerki koje ti dobro stoje.";
/** Izmeren struk i kilaža se jako razlikuju: najčešće je metar pogrešno pročitan. */
export const CONFLICT_WAIST_TEXT =
  "Obim struka i težina ne govore isto. Proveri obim struka, ili izmeri pojas farmerki koje ti dobro stoje.";
/** Isto, kad je kupac farmerke već izmerio: ne tražimo mu ponovo ono što je dao. */
export const BETWEEN_MEASURED_TEXT =
  "Između dve si veličine. Proveri još jednom širinu pojasa farmerki koje si izmerio.";
export const CONFLICT_MEASURED_TEXT =
  "Broj koji najčešće nosiš i farmerke koje si izmerio ne govore isto. Proveri još jednom širinu pojasa.";
/** Pojas kaže jedno, a procenjene noge dva broja više: odlučuje mera njegovih farmerki. */
const legsText = (where: string) =>
  `Po pojasu bi ti trebao manji broj, ali bi te verovatno stezao ${where}. Izmeri farmerke koje ti dobro stoje, pa ćemo preciznije odrediti tvoj broj.`;

/** Zašto tražimo meru; isti odgovor na kartici, u kupovini i u vođenoj kupovini. */
export function needsText(
  a: Pick<SizeAdvice, "between" | "reasons"> & { conflict?: boolean; basis?: Basis },
): string {
  const measured = a.basis === "farmerke";
  if (a.conflict)
    return measured
      ? CONFLICT_MEASURED_TEXT
      : a.basis === "struk"
        ? CONFLICT_WAIST_TEXT
        : CONFLICT_TEXT;
  const where = a.between ? null : tightWhere(a.reasons);
  if (where) return legsText(where);
  return measured ? BETWEEN_MEASURED_TEXT : BETWEEN_TEXT;
}

/** Dok ne izmeri: na koji broj da računa. */
export const provisionalText = (size: string) => `Za sada ti preporučujemo broj ${size}.`;
export const outOfStockText = (size: string) =>
  `Tvoj broj je ${size}, ali ga u ovom modelu trenutno nema.`;

const BASIS: Record<Basis, string> = {
  farmerke: "Po farmerkama koje si izmerio",
  "potvrdjen-par": "Po EXIT paru koji ti odgovara",
  struk: "Po obimu struka",
  "uobicajen-broj": "Po broju koji najčešće nosiš",
  "visina-tezina": "Procena po visini i težini",
};
/** Na čemu počiva broj; dok mere modela nisu proverene, uvek piše da je procena. */
export function basisText(a: Pick<ProductAdvice, "basis" | "state" | "verified">): string {
  const base = BASIS[a.basis];
  return a.state === "MATCH" || a.basis === "visina-tezina" ? base : `${base} (procena)`;
}

/** Tekst za drugi broj; motor ga šalje samo kad i on fizički odgovara. */
export const otherText = (o: NonNullable<SizeAdvice["other"]>) =>
  o.feel === "uze" ? `Voliš uže? Broj ${o.size}` : `Voliš komotnije? Broj ${o.size}`;

// --- Kartica sa preporukom -------------------------------------------------

export const RESULT_LABEL = "Tvoja preporučena veličina";
export const PENDING_TEXT = "Računamo tvoj broj…";
export const FAILED_TEXT = "Tvoj broj trenutno ne možemo da izračunamo.";
export const FAILED_HELP = "Pokušaj ponovo, ili nas pozovi i reći ćemo ti broj:";
export const ASK_US = "Pitaj nas pre porudžbine:";
export const RETRY = "Pokušaj ponovo";
export const PRECISE = "Preciziraj preporuku";
/** Dok broja nema: isti ulaz, drugim rečima. */
export const PRECISE_START = "Uporedi sa farmerkama koje već imaš";
export const PRECISE_AGAIN = "Proveri mere farmerki";

/** Dok nema dovoljno mera: šta još treba da kaže da bi video broj. */
export function whatToSet(p: Pick<FitProfile, "height" | "weight">): string {
  if (p.height === null && p.weight === null)
    return "Podesi visinu i težinu, i ovde odmah vidiš svoj broj.";
  return p.height === null
    ? "Još samo visina, pa vidiš svoj broj."
    : "Još samo težina, pa vidiš svoj broj.";
}

export type ResultView = {
  kind: "broj" | "izmedju" | "nema-broja" | "nema-na-stanju";
  /** Šta piše krupno: „34“, „33 ili 34“, ili `null` kad broja nema. */
  number: string | null;
  fit: string;
  rows: ReturnType<typeof zoneRows> | null;
  /** Prva rečenica je glavna, ostale su objašnjenje. */
  lines: string[];
  basis: string | null;
  other: string | null;
  /** „pre“: merenje je glavni korak i stoji ispred dugmeta strane. */
  precise: { label: string; first: boolean } | null;
  /** Dugme strane (kupovina, modeli) sme da se prikaže. */
  action: boolean;
  /** Uz poruku stoji i broj telefona. */
  phone: boolean;
};

/**
 * Sve što kartica prikazuje, iz jednog odgovora motora. Pravila koja čuvaju da se delovi ne
 * razilaze su ovde, a komponenta samo ispisuje. `alternatives`: strana ispod nudi krojeve koji
 * kupcu zaista odgovaraju, pa sme da stoji rečenica koja ih najavljuje.
 */
export function resultView(
  a: SizeAdvice | ProductAdvice,
  fit?: string | null,
  alternatives = false,
): ResultView {
  const by = "basis" in a ? a : null;
  const measured = by?.basis === "farmerke";
  const precise = { label: measured ? PRECISE_AGAIN : PRECISE, first: false };
  const base = {
    fit: fitName(fit),
    rows: a.zones && zoneRows(a.zones),
    basis: by && basisText(by),
    precise,
    phone: false,
  };

  if (a.state === "NO_FIT" || !a.size) {
    const unknown = a.noFit === "nema-mera";
    // Možda broj postoji, a mera je pogrešna: to se kaže pre nego što odustane.
    const recheck = by?.conflict && by.basis === "struk" ? [CONFLICT_WAIST_TEXT] : [];
    // Bez kroja nema ni „ovog modela“: kupcu ne odgovara nijedan kroj, i samo to se kaže.
    const nothing = !unknown && !fit;
    return {
      ...base,
      kind: "nema-broja",
      number: null,
      rows: null,
      lines: unknown
        ? [NO_FIT_WHY["nema-mera"]]
        : nothing
          ? [NO_FIT_ANY, ...recheck]
          : [
              alternatives ? NO_FIT_TEXT : NO_FIT_ALONE,
              ...(recheck.length ? recheck : a.noFit ? [NO_FIT_WHY[a.noFit]] : []),
            ],
      basis: unknown ? null : base.basis,
      other: null,
      // Bez mera modela ni merenje kupca ne pomaže.
      precise: unknown ? null : precise,
      action: false,
      phone: unknown || nothing || !alternatives,
    };
  }

  // Drugi broj ne sme da protivreči onome što već piše: uz „manji bi te stezao“ ili pripijen pojas
  // nema „još uže“, a uz širok pojas nema „komotnije“.
  const against =
    a.other &&
    (a.other.feel === "uze"
      ? tightWhere(a.reasons) || a.zones?.struk === "pripijen"
      : a.zones?.struk === "komotan");
  const other = a.other && !against ? otherText(a.other) : null;

  if (a.state === "OUT_OF_STOCK")
    return {
      ...base,
      kind: "nema-na-stanju",
      number: a.size,
      lines: [outOfStockText(a.size)],
      other,
      action: true,
    };

  if (a.state === "NEEDS_MEASUREMENT")
    return {
      ...base,
      kind: "izmedju",
      number: a.between ? a.between.join(" ili ") : a.size,
      lines: [needsText(a), provisionalText(a.size)],
      // Prvo merenje: oba broja već stoje krupno, pa se drugi ne nudi još jednom.
      other: null,
      precise: { ...precise, first: true },
      action: true,
    };

  return {
    ...base,
    kind: "broj",
    number: a.size,
    lines: [explain(a, fit)].filter(Boolean),
    other,
    action: true,
  };
}

/**
 * Računanje je gotovo, a odgovora nema: bez kroja to znači da kupcu ne odgovara nijedan, a za
 * određen model da mu nemamo mere.
 */
export const missingView = (fit?: string | null): ResultView =>
  resultView(
    {
      state: "NO_FIT",
      size: null,
      other: null,
      between: null,
      zones: null,
      reasons: [],
      noFit: fit ? "nema-mera" : null,
      verified: false,
    },
    fit,
  );

/** Šta čitač ekrana izgovori kad stigne nov broj: kratko, bez celog spiska ocena. */
export function announce(v: ResultView): string {
  const head = v.number ? `${RESULT_LABEL}: ${v.number}${v.fit ? `, ${v.fit}` : ""}.` : "";
  return [head, ...v.lines].filter(Boolean).join(" ");
}

// --- Unos mera --------------------------------------------------------------

/** Potvrda jednim dodirom, za onoga kome je mera baš tamo gde metar stoji. */
export const confirmText = (what: "height" | "weight", value: number) =>
  what === "height" ? `Visina mi je ${value} cm` : `Težina mi je ${value} kg`;
