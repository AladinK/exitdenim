// Mere kupca: jedan izvor za ceo sajt (naslovna, /moj-kroj, /izaberi, strana modela, katalog,
// korpa, DUO i TRIO). Ostaju na uređaju kupca. Ručno izabran broj se čuva odvojeno
// (shopper-context.ts) i preporuka ga nikad ne menja.
import { SIZE_STEPS } from "@/lib/size-steps";
import {
  EMPTY_PROFILE,
  FEEL,
  FIT_INPUT,
  LENGTH_HABIT,
  LENGTH_WISH,
  THIGHS,
  TUMMY,
  type FitProfile,
  type RefJeans,
  type WornPair,
} from "./types";

export const PROFILE_KEY = "exit_fit_v2";
/** Zapis pre 30. 12. 2026. */
const OLD_KEY = "exit_fit_v1";
/**
 * Mesta na kojima su stari metri stajali. Stari zapis je nastajao čim kupac dodirne BILO ŠTA i
 * uvek je nosio sve mere, pa se baš ova vrednost ne zna da li je njegova: pita se ponovo (jedan
 * dodir), umesto da polazna težina ili polazni struk postanu njegova mera.
 */
const OLD_START = { height: 180, weight: 82, waistCm: 86 } as const;

const within = (v: unknown, r: { min: number; max: number }, step = 1): number | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= r.min && n <= r.max ? Math.round(n / step) * step : null;
};
const oneOf = <T extends string>(v: unknown, list: readonly { value: T }[]): T | null =>
  list.find((o) => o.value === v)?.value ?? null;

function cleanRef(v: unknown): RefJeans | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>;
  const waist = within(r.waist, FIT_INPUT.refWaist, 0.5);
  const thigh = within(r.thigh, FIT_INPUT.refThigh, 0.5);
  const inseam = within(r.inseam, FIT_INPUT.refInseam, 0.5);
  if (waist == null || thigh == null || inseam == null) return null;
  return { waist, thigh, inseam, hip: within(r.hip, FIT_INPUT.refHip, 0.5) };
}

/** Oznaka modela i kroj su kratki: duži tekst je greška ili zloupotreba. */
const LONGEST = 64;

function cleanWorn(v: unknown): WornPair | null {
  if (!v || typeof v !== "object") return null;
  const { productId, fit, size } = v as Record<string, unknown>;
  if (typeof productId !== "string" || productId.length > LONGEST) return null;
  const name = typeof fit === "string" ? fit : "";
  if (name.length > LONGEST || !/^\d{2}$/.test(String(size))) return null;
  return { productId, fit: name, size: String(size) };
}

/** Sve što nije ispravno postaje „nije rekao“, nikad polazna vrednost. */
export function cleanProfile(v: unknown): FitProfile {
  if (!v || typeof v !== "object") return EMPTY_PROFILE;
  const p = v as Record<string, unknown>;
  return {
    height: within(p.height, FIT_INPUT.height),
    weight: within(p.weight, FIT_INPUT.weight),
    thighs: oneOf(p.thighs, THIGHS),
    tummy: oneOf(p.tummy, TUMMY),
    feel: oneOf(p.feel, FEEL),
    usual:
      p.usual === "drugi" || (SIZE_STEPS as readonly string[]).includes(String(p.usual))
        ? String(p.usual)
        : null,
    waistCm: within(p.waistCm, FIT_INPUT.waistCm),
    ref: cleanRef(p.ref),
    worn: cleanWorn(p.worn),
    lengthHabit: oneOf(p.lengthHabit, LENGTH_HABIT),
    lengthWish: oneOf(p.lengthWish, LENGTH_WISH),
  };
}

/** Dovoljno za računanje: izmerene farmerke, potvrđen par, ili obim struka, ili visina i težina. */
export const canAdvise = (p: FitProfile) =>
  Boolean(p.ref || p.worn || p.waistCm || (p.height && p.weight));

/** Isti unos daje isti ključ, pa svaka strana dobija isti, jednom izračunat odgovor. */
export const profileKey = (p: FitProfile) =>
  JSON.stringify([
    p.height,
    p.weight,
    p.thighs,
    p.tummy,
    p.feel,
    p.usual,
    p.waistCm,
    p.ref && [p.ref.waist, p.ref.thigh, p.ref.inseam, p.ref.hip],
    p.worn && [p.worn.productId, p.worn.fit, p.worn.size],
    p.lengthHabit,
    p.lengthWish,
  ]);

function fromOld(raw: string): FitProfile {
  const o = JSON.parse(raw) as Record<string, unknown>;
  const said = (k: keyof typeof OLD_START) => (Number(o[k]) === OLD_START[k] ? null : o[k]);
  return cleanProfile({
    height: said("height"),
    weight: said("weight"),
    waistCm: said("waistCm"),
    // „Komotnije“ i prosečna građa su bili polazne vrednosti, pa se ne računaju kao izbor kupca.
    thighs: o.thighs === "prosecne" ? null : o.thighs,
    tummy: o.tummy === "prosecan" ? null : o.tummy,
    feel: o.v === 2 && o.pref === "usko" ? "uze" : null,
  });
}

let current: FitProfile = EMPTY_PROFILE;
let loaded = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((fn) => fn());

/** Zapis sa uređaja; `null` kad je oštećen ili nedostupan. */
function read(): FitProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) return cleanProfile(JSON.parse(raw));
    const old = localStorage.getItem(OLD_KEY);
    return old ? fromOld(old) : EMPTY_PROFILE;
  } catch {
    return null;
  }
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  current = read() ?? EMPTY_PROFILE;
  const again = () => {
    current = read() ?? current;
    tell();
  };
  // Druga kartica istog kupca. Osluškuje se stalno, i dok strana ne prikazuje mere: inače bi
  // prva sledeća izmena ovde prepisala ono što je u drugoj kartici upravo izmerio.
  window.addEventListener("storage", (e) => {
    if (e.key === PROFILE_KEY || e.key === null) again();
  });
  // Strana vraćena dugmetom „nazad“ iz memorije pregledača nije čula promene.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) again();
  });
}

export function subscribeProfile(fn: () => void): () => void {
  load();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const getProfile = (): FitProfile => {
  load();
  return current;
};
export const getServerProfile = (): FitProfile => EMPTY_PROFILE;

export function updateProfile(patch: Partial<FitProfile>): void {
  load();
  current = cleanProfile({ ...current, ...patch });
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(current));
  } catch {
    /* bez pamćenja */
  }
  tell();
}

export function resetProfile(): void {
  load();
  current = EMPTY_PROFILE;
  try {
    localStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem(OLD_KEY);
  } catch {
    /* ništa */
  }
  tell();
}
