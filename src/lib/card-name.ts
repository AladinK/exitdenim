import { fitName } from "@/lib/fit-names";

/**
 * Kratak naziv na kartici (vlasnik, 29. 12. 2026: na telefonu se naziv sekao, a boja i kroj su
 * pisali dvaput). Prvi red je boja i vrsta, drugi kroj i šifra. Pun naziv iz kataloga ostaje na
 * strani modela, u opisu slike i za čitače ekrana.
 */
type Named = {
  name?: string | null;
  color?: string | null;
  fit?: string | null;
  category?: string | null;
};

const NOUN: Record<string, string> = {
  jeans: "farmerke",
  chino: "chino pantalone",
  cargo: "cargo pantalone",
};
/** Boje koje se ne grade pravilom „plava → plave“. */
const SPECIAL: Record<string, string> = {
  "plava sa ispranim efektom": "Isprane plave",
  beige: "Bež",
  bež: "Bež",
  sand: "Peščane",
  olive: "Maslinaste",
  black: "Crne",
  navy: "Teget",
  grey: "Sive",
  gray: "Sive",
};

export function cardName(p: Named): string {
  const noun = NOUN[p.category ?? ""];
  const color = (p.color ?? "").trim();
  if (!noun || !color) return p.name ?? "";
  const special = SPECIAL[color.toLowerCase()];
  if (special) return `${special} ${noun}`;
  return /a$/i.test(color) ? `${color.slice(0, -1)}e ${noun}` : (p.name ?? "");
}

/** „Regular · E-4005“; kod chino i cargo pantalona samo šifra, jer kroj ponavlja vrstu. */
export function cardModel(p: Named): string {
  const code = p.name?.match(/\bEX?-\d{3,4}\b/)?.[0];
  return [p.category === "jeans" ? fitName(p.fit) : null, code].filter(Boolean).join(" · ");
}
