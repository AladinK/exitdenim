import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CITY_PAGES, REMOVED_CITY_SLUGS, findStore, storePath } from "./gradovi";
import { STORE_MEDIA } from "./radnje-foto";

describe("stranice radnji", () => {
  const stores = CITY_PAGES.flatMap((c) => c.stores);

  it("svaka radnja ima svoju, jedinstvenu adresu stranice", () => {
    const slugs = stores.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9-]+$/);
      expect(findStore(slug)?.store.slug).toBe(slug);
      expect(storePath(slug)).toBe(`/radnja/${slug}`);
    }
  });

  it("radno vreme ima sedam dana i ispravna vremena", () => {
    for (const s of stores) {
      if (!s.hours) continue;
      expect(s.hours).toHaveLength(7);
      for (const h of s.hours) {
        if (!h) continue;
        expect(h[0]).toMatch(/^\d\d:\d\d$/);
        expect(h[1]).toMatch(/^\d\d:\d\d$/);
        expect(h[0] < h[1]).toBe(true);
      }
    }
  });

  it("Lazarevac i Rožaje nisu na spisku (vlasnik, 23. 12. 2026)", () => {
    for (const slug of REMOVED_CITY_SLUGS) expect(CITY_PAGES.some((c) => c.slug === slug)).toBe(false);
  });

  it("fotografije radnji pripadaju postojećoj radnji i postoje kao fajlovi", () => {
    for (const [slug, media] of Object.entries(STORE_MEDIA)) {
      expect(findStore(slug)).toBeDefined();
      const files = [...media.photos.flatMap((p) => [p.src, p.small]), media.share, ...(media.video ? [media.video.src] : [])];
      for (const f of files) {
        expect(f.startsWith(`/media/radnje/${slug}/`)).toBe(true);
        expect(existsSync(path.join(process.cwd(), "public", f)), f).toBe(true);
      }
    }
  });
});
