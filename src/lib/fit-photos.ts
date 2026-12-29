/**
 * Slike za izbor kroja: isti čovek, isti stav i svetlo, menja se samo kroj, pa se razlika vidi
 * na prvi pogled. Vlasnik je 29. 12. 2026. tražio da se naprave od njegovih neobrađenih
 * fotografija (Regular Slim E-1013, Regular E-4005, Bootcut E-6002, Cropped E-5008, Slim E-2020).
 * Pokazuju kroj, ne određeni model: kartice proizvoda zadržavaju svoje fotografije.
 */
const FILES: Record<string, string> = {
  "Regular Slim": "regular-slim",
  Relaxed: "regular",
  Bootcut: "bootcut",
  Cropped: "cropped",
  Slim: "slim",
};
const WIDTHS = [480, 800, 1440] as const;

export type FitPhoto = { src: string; srcSet: string };

export function fitPhoto(fit: string): FitPhoto | null {
  const file = FILES[fit];
  if (!file) return null;
  const url = (w: number) => `/media/krojevi/muske-farmerke-${file}-${w}.webp`;
  return { src: url(800), srcSet: WIDTHS.map((w) => `${url(w)} ${w}w`).join(", ") };
}
