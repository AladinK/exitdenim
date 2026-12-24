import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LANDING_PAGES } from "./landing-pages";
import { GUIDE_COUNT, GUIDE_ITEMS, GUIDE_PHOTOS, loadGuideArticle } from "./vodic";

const pub = (p: string) => path.join(process.cwd(), "public", p);
const articles = await Promise.all(GUIDE_ITEMS.map((i) => loadGuideArticle(i.slug)));

describe("vodič za farmerke", () => {
  it("svako pitanje ima jednu stranicu i svaka stranica je na spisku", () => {
    const files = readdirSync(path.join(process.cwd(), "src/content/vodic")).map((f) =>
      f.replace(".json", ""),
    );
    expect(files.sort()).toEqual(GUIDE_ITEMS.map((i) => i.slug).sort());
    expect(new Set(files).size).toBe(GUIDE_COUNT);
  });

  it("spisak se slaže sa tekstovima (pokreni: node scripts/vodic-index.mjs)", () => {
    articles.forEach((a, n) => {
      expect(a, GUIDE_ITEMS[n].slug).toBeDefined();
      expect([a!.q, a!.answer, a!.section]).toEqual([
        GUIDE_ITEMS[n].q,
        GUIDE_ITEMS[n].a,
        GUIDE_ITEMS[n].section,
      ]);
    });
  });

  it("naslovi i opisi su jedinstveni i staju u rezultate pretrage", () => {
    expect(new Set(articles.map((a) => a!.title)).size).toBe(GUIDE_COUNT);
    expect(new Set(articles.map((a) => a!.description)).size).toBe(GUIDE_COUNT);
    for (const a of articles) {
      expect(a!.title.length, a!.slug).toBeLessThanOrEqual(52);
      expect(a!.description.length, a!.slug).toBeLessThanOrEqual(160);
    }
  });

  it("linkovi, slike i oznake su ispravni", () => {
    const slugs = new Set(GUIDE_ITEMS.map((i) => i.slug));
    const landing = new Set(LANDING_PAGES.map((l) => l.path));
    for (const a of articles) {
      const raw = JSON.stringify(a);
      expect(raw, a!.slug).not.toMatch(/\{\{|—/);
      for (const m of raw.matchAll(/\]\(\/vodic-za-farmerke\/([a-z0-9-]+)/g))
        expect(slugs.has(m[1]), `${a!.slug} → ${m[1]}`).toBe(true);
      for (const r of a!.related) expect(slugs.has(r)).toBe(true);
      if (a!.models) expect(landing.has(a!.models), a!.models).toBe(true);
      if (a!.photo) expect(existsSync(pub(GUIDE_PHOTOS[a!.photo].src)), a!.photo).toBe(true);
      expect(existsSync(pub(`/media/vodic/${a!.slug}.jpg`)), `slika za deljenje: ${a!.slug}`).toBe(
        true,
      );
    }
  });
});
