// Mere kupca na uređaju: šta se prihvata, šta se prenosi iz starog zapisa i šta rade dve kartice.
import { afterEach, describe, expect, it, vi } from "vitest";
import { canAdvise, cleanProfile } from "./profile";
import { EMPTY_PROFILE, FIT_INPUT } from "./types";

const V2 = "exit_fit_v2";
const V1 = "exit_fit_v1";

/** Zajednička memorija uređaja i jedna kartica (svoj modul) po pozivu `tab()`. */
function device(start: Record<string, string> = {}) {
  const box = new Map(Object.entries(start));
  const tabs: Map<string, Set<(e: object) => void>>[] = [];
  const tab = async () => {
    const events = new Map<string, Set<(e: object) => void>>();
    tabs.push(events);
    const fire = (key: string | null) => {
      for (const other of tabs)
        if (other !== events) other.get("storage")?.forEach((fn) => fn({ key }));
    };
    const inTab = <T>(run: () => T): T => {
      vi.stubGlobal("window", {
        addEventListener: (type: string, fn: (e: object) => void) =>
          events.set(type, (events.get(type) ?? new Set()).add(fn)),
        removeEventListener: (type: string, fn: (e: object) => void) =>
          events.get(type)?.delete(fn),
      });
      return run();
    };
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => box.get(k) ?? null,
      setItem: (k: string, v: string) => {
        box.set(k, v);
        fire(k);
      },
      removeItem: (k: string) => {
        if (box.delete(k)) fire(k);
      },
    });
    const setItem = localStorage;
    vi.resetModules();
    const m = await import("./profile");
    const on = <T>(run: () => T) => {
      vi.stubGlobal("localStorage", setItem);
      return inTab(run);
    };
    return {
      events,
      get: () => on(m.getProfile),
      set: (p: Parameters<typeof m.updateProfile>[0]) => on(() => m.updateProfile(p)),
      reset: () => on(m.resetProfile),
      watch: (fn: () => void) => on(() => m.subscribeProfile(fn)),
    };
  };
  return { box, tab };
}

afterEach(() => vi.unstubAllGlobals());

describe("unos: šta nije ispravno postaje „nije rekao“", () => {
  it("van granica, negativno, tekst, prazno i pogrešan oblik", () => {
    for (const bad of [-1, 0, 149, 211, 1e9, NaN, Infinity, "", "  ", "abc", true, {}, [], null])
      expect(cleanProfile({ height: bad }).height, String(bad)).toBeNull();
    for (const bad of [null, undefined, 5, "x", [], () => 1])
      expect(cleanProfile(bad)).toEqual(EMPTY_PROFILE);
    expect(cleanProfile({ thighs: "ogromne", feel: 3, usual: "35", tummy: {} })).toEqual(
      EMPTY_PROFILE,
    );
  });

  it("decimale se zaokružuju (farmerke na pola santimetra), a tekst sa brojem se čita", () => {
    expect(cleanProfile({ height: "181.4", weight: 82.6 })).toMatchObject({
      height: 181,
      weight: 83,
    });
    const ref = { waist: 45.3, thigh: "31.2", inseam: 80, hip: 999 };
    expect(cleanProfile({ ref }).ref).toEqual({ waist: 45.5, thigh: 31, inseam: 80, hip: null });
  });

  it("nepotpune farmerke se ne računaju; višak polja i zlonamerni ključevi otpadaju", () => {
    expect(cleanProfile({ ref: { waist: 44, thigh: 31 } }).ref).toBeNull();
    expect(cleanProfile({ worn: { productId: "a", fit: "X", size: "340" } }).worn).toBeNull();
    const p = cleanProfile(JSON.parse('{"__proto__":{"height":180},"admin":true,"weight":80}'));
    expect(Object.keys(p).sort()).toEqual(Object.keys(EMPTY_PROFILE).sort());
    expect(p.height).toBeNull();
  });

  it("dugačak tekst ne prolazi do računa ni do ključa zahteva", () => {
    const long = "x".repeat(10_000);
    expect(cleanProfile({ worn: { productId: long, fit: "Slim", size: "34" } }).worn).toBeNull();
    expect(cleanProfile({ worn: { productId: "a", fit: long, size: "34" } }).worn).toBeNull();
  });

  it("sama visina, sama težina ili sam broj nisu dovoljni", () => {
    expect(canAdvise({ ...EMPTY_PROFILE, height: 180 })).toBe(false);
    expect(canAdvise({ ...EMPTY_PROFILE, usual: "34" })).toBe(false);
    expect(canAdvise({ ...EMPTY_PROFILE, height: 180, weight: 82 })).toBe(true);
  });
});

describe("stari zapis (exit_fit_v1)", () => {
  const from = async (old: unknown) =>
    (await device({ [V1]: typeof old === "string" ? old : JSON.stringify(old) }).tab()).get();
  const old = { height: 188, weight: 95, tummy: "prosecan", thighs: "prosecne", waistCm: null };

  it("prenosi ono što je kupac pomerio, a polazne odgovore ne", async () => {
    expect(await from({ ...old, pref: "komotno", v: 2 })).toEqual({
      ...EMPTY_PROFILE,
      height: 188,
      weight: 95,
    });
    expect(await from({ ...old, thighs: "jace", pref: "usko", v: 2, waistCm: 99 })).toMatchObject({
      thighs: "jace",
      feel: "uze",
      waistCm: 99,
    });
    // Pre verzije 2 „uže“ je bilo podrazumevano.
    expect((await from({ ...old, pref: "usko" })).feel).toBeNull();
  });

  it("polazna mesta starih metara ne postaju mere kupca", async () => {
    // Pomerio je samo visinu, a zapis je nosio i težinu na kojoj je metar stajao.
    expect(await from({ ...old, weight: 82 })).toMatchObject({ height: 188, weight: null });
    expect(await from({ ...old, height: 180 })).toMatchObject({ height: null, weight: 95 });
    // „Znam obim struka“ je upisivalo polazni struk pre nego što ga kupac pomeri.
    expect((await from({ ...old, waistCm: 86 })).waistCm).toBeNull();
  });

  it("oštećen zapis ne ruši stranu i ne izmišlja mere", async () => {
    for (const raw of ["", "{", "null", "5", '"tekst"', "[]", '{"height":"visok"}'])
      expect(await from(raw), raw).toEqual(EMPTY_PROFILE);
    const tab = await device({ [V2]: "{nije json", [V1]: JSON.stringify(old) }).tab();
    expect(tab.get()).toEqual(EMPTY_PROFILE);
    tab.set({ height: 190 });
    expect(tab.get().height).toBe(190);
  });

  it("nov zapis pobeđuje stari, a brisanje briše oba", async () => {
    const d = device({ [V1]: JSON.stringify(old), [V2]: JSON.stringify({ height: 170 }) });
    const tab = await d.tab();
    expect(tab.get()).toMatchObject({ height: 170, weight: null });
    tab.reset();
    expect([...d.box.keys()]).toEqual([]);
    expect((await d.tab()).get()).toEqual(EMPTY_PROFILE);
  });
});

describe("dve kartice", () => {
  const ref = { waist: 44, thigh: 31, inseam: 80, hip: null };

  it("izmena u jednoj ne briše ono što je druga upravo izmerila, ni kad ova ništa ne prikazuje", async () => {
    const d = device();
    const a = await d.tab();
    const stop = a.watch(() => undefined);
    a.set({ height: 180, weight: 90 });
    stop(); // u ovoj kartici je otvorena strana bez savetnika
    const b = await d.tab();
    b.set({ ref });
    expect(a.get().ref).toEqual(ref);
    a.set({ thighs: "jace" });
    expect(b.get()).toMatchObject({ ref, thighs: "jace", height: 180, weight: 90 });
  });

  it("brisanje mera važi svuda, a slušaoci se ne gomilaju", async () => {
    const d = device({ [V2]: JSON.stringify({ height: 180, weight: 90 }) });
    const a = await d.tab();
    let told = 0;
    for (let i = 0; i < 5; i++) {
      const first = a.watch(() => undefined);
      const second = a.watch(() => told++);
      first();
      second();
    }
    a.watch(() => told++);
    expect(a.events.get("storage")!.size).toBe(1);
    (await d.tab()).reset();
    expect(a.get()).toEqual(EMPTY_PROFILE);
    expect(told).toBeGreaterThan(0);
  });
});

it("polazno mesto metra je u granicama, ali ga sam zapis nikad ne sadrži", () => {
  for (const r of Object.values(FIT_INPUT)) expect(r.start > r.min && r.start < r.max).toBe(true);
  expect(Object.values(EMPTY_PROFILE).every((v) => v === null)).toBe(true);
});
