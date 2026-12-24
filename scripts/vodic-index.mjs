// Pravi src/content/vodic-index.json iz src/content/vodic/*.json (redosled i oblasti ostaju iz indeksa).
// Pokreni posle svake izmene pitanja ili odgovora: node scripts/vodic-index.mjs
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(root, "src/content/vodic-index.json");
const dir = path.join(root, "src/content/vodic");
const index = JSON.parse(await readFile(file, "utf8"));
const articles = new Map();
for (const f of await readdir(dir)) {
  const a = JSON.parse(await readFile(path.join(dir, f), "utf8"));
  articles.set(a.slug, a);
}
for (const s of index) {
  s.items = s.items
    .filter((i) => articles.has(i.slug))
    .map(({ slug }) => {
      const a = articles.get(slug);
      articles.delete(slug);
      return { slug, q: a.q, a: a.answer };
    });
}
for (const a of articles.values())
  index.find((s) => s.id === a.section).items.push({ slug: a.slug, q: a.q, a: a.answer });
await writeFile(file, JSON.stringify(index, null, 1) + "\n");
console.log(`${index.reduce((n, s) => n + s.items.length, 0)} pitanja`);
