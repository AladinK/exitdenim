/** Brojevi u kojima šijemo. Nisu ravnomerni: posle 34 idu po dva. */
export const SIZE_STEPS = ["31", "32", "33", "34", "36", "38", "40"] as const;
export type SizeStep = (typeof SIZE_STEPS)[number];
