// Trag preporuke uz stavku u korpi i porudžbini: brojevi i verzije, bez mera tela. Odvojen fajl, jer
// ga učitava svaka strana (korpa), a ostatak ishoda samo porudžbina i admin.
import type { Basis, FitTrace, ShownState } from "./types";

const STATES: readonly ShownState[] = [
  "MATCH",
  "ESTIMATE",
  "NEEDS_MEASUREMENT",
  "NO_FIT",
  "OUT_OF_STOCK",
];
const BASES: readonly Basis[] = [
  "farmerke",
  "potvrdjen-par",
  "struk",
  "uobicajen-broj",
  "visina-tezina",
];

/**
 * Trag iz korpe (localStorage) ili iz zahteva: ispravan i ograničen, ili `undefined`. Neispravan trag
 * nikad ne zaustavlja porudžbinu, samo se ne beleži.
 */
export function cleanTrace(v: unknown): FitTrace | undefined {
  if (!v || typeof v !== "object") return undefined;
  const t = v as Record<string, unknown>;
  const state = STATES.find((s) => s === t.state);
  const basis = BASES.find((b) => b === t.basis);
  const sized = typeof t.recommended === "string" && /^\d{2}$/.test(t.recommended);
  if (!state || !basis || (t.recommended !== null && !sized)) return undefined;
  if (typeof t.engine !== "string" || !/^[\w./:+-]{1,40}$/.test(t.engine)) return undefined;
  const measurements = Number(t.measurements);
  if (!Number.isInteger(measurements) || measurements < 0 || measurements > 2_000_000_000)
    return undefined;
  return {
    recommended: sized ? (t.recommended as string) : null,
    state,
    basis,
    engine: t.engine,
    measurements,
  };
}
