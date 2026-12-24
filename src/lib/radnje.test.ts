import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CITY_PAGES, PLACE_COUNT, REMOVED_CITY_SLUGS, findCity } from "./gradovi";
import { findStore, storePath } from "./radnje";
import { PLACES, STORE_CITIES, STORE_MEDIA } from "./radnje.server";

const root = process.cwd();
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? files(p) : [p];
  });

describe("stranice radnji (samo za biznis nalog)", () => {
  const stores = STORE_CITIES.flatMap((c) => c.stores);

  it("nijedan javni fajl ne sadrži ulicu, telefon ni Instagram radnje, niti uvozi serverski spisak", () => {
    const pub = [...files("src"), "public/llms.txt"].filter(
      (f) => /\.(tsx?|json|txt|css)$/.test(f) && !/radnje\.(server|test)\.ts$/.test(f),
    );
    const secrets = stores.flatMap((s) =>
      [s.street, s.phone, s.phoneE164, s.instagram, s.placeId].filter((x): x is string => !!x),
    );
    for (const f of pub) {
      const text = readFileSync(path.join(root, f), "utf8");
      for (const x of secrets) expect(text.includes(x), `${f}: ${x}`).toBe(false);
      if (!f.endsWith("radnje.functions.ts"))
        expect(text.includes('radnje.server"'), f).toBe(false);
    }
  });

  it("vodič ne vodi goste na zaključan spisak", () => {
    for (const f of files("src/content"))
      expect(readFileSync(f, "utf8")).not.toContain("/prodajna-mesta");
  });

  it("broj gradova na javnim stranama odgovara spisku", () => {
    expect(Object.values(PLACES).flat()).toHaveLength(PLACE_COUNT);
  });

  it("svaka radnja ima svoju, jedinstvenu adresu stranice i ispravno radno vreme", () => {
    expect(new Set(stores.map((s) => s.slug)).size).toBe(stores.length);
    for (const s of stores) {
      expect(findStore(STORE_CITIES, s.slug)?.store.slug).toBe(s.slug);
      expect(storePath(s.slug)).toBe(`/radnja/${s.slug}`);
      if (!s.hours) continue;
      expect(s.hours).toHaveLength(7);
      for (const h of s.hours) if (h) expect(h[0] < h[1]).toBe(true);
    }
  });

  it("ugašene gradske strane nisu na spisku, a susedi postoje", () => {
    for (const slug of REMOVED_CITY_SLUGS) expect(findCity(slug)).toBeUndefined();
    for (const c of CITY_PAGES) for (const n of c.near) expect(findCity(n), n).toBeDefined();
  });

  it("fotografije radnji pripadaju postojećoj radnji i postoje kao fajlovi", () => {
    for (const [slug, media] of Object.entries(STORE_MEDIA)) {
      expect(findStore(STORE_CITIES, slug)).toBeDefined();
      const list = [
        ...media.photos.flatMap((p) => [p.src, p.small]),
        ...(media.video ? [media.video.src] : []),
      ];
      for (const f of list) expect(existsSync(path.join(root, "public", f)), f).toBe(true);
    }
  });
});
