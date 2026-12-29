// Nijanse za izbor boje na početnoj (22. 12. 2026). Grupišu se prave vrednosti polja `color`
// iz kataloga; boja kruga je ton te nijanse teksasa, bez slike i bez izmišljenih boja.
// Nijansa bez modela se ne prikazuje, pa nova boja u katalogu ne pravi prazan krug.

export type Shade = { key: string; label: string; swatch: string; match: string[] };

export const SHADES: Shade[] = [
  { key: "svetla", label: "Svetlo plava", swatch: "#a7bcd4", match: ["svetlo plava", "plava sa ispranim efektom"] },
  { key: "srednja", label: "Srednje plava", swatch: "#5d7fa8", match: ["srednje plava", "plava"] },
  { key: "tamna", label: "Tamno plava", swatch: "#243450", match: ["tamno plava", "navy"] },
  { key: "siva", label: "Siva", swatch: "#80848a", match: ["siva", "tamno siva", "grey", "gray"] },
  { key: "crna", label: "Crna", swatch: "#1d1d20", match: ["crna", "black"] },
  { key: "maslinasta", label: "Maslinasta", swatch: "#6f7657", match: ["maslinasta", "olive"] },
  { key: "pescana", label: "Bež i peščana", swatch: "#c3b092", match: ["bež", "beige", "peščana", "sand"] },
];

export function shadeOf(color: string | null | undefined): Shade | null {
  const c = (color ?? "").trim().toLowerCase();
  if (!c) return null;
  return SHADES.find((s) => s.match.includes(c)) ?? null;
}
