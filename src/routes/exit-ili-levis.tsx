import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { BRAND } from "@/lib/brand";
import { loadCatalog } from "@/lib/catalog-loader";
import { din } from "@/lib/home-content";
import {
  BETWEEN_SIZES,
  EXIT_SIZES,
  LEVIS_CHECKED,
  LEVIS_CHECKED_LABEL,
  LEVIS_LOWEST_SALE,
  LEVIS_PRICES,
  LEVIS_SAMPLE,
  LEVIS_SEEN_RANGE,
  LEVIS_SOURCE,
  availableFitMap,
  comparisonQuestions,
  comparisonRows,
  exitJeansRange,
} from "@/lib/levis-comparison";

// Uporedna stranica EXIT i Levi's. Podaci, izvori i pravila poređenja su u src/lib/levis-comparison.ts.
const URL = `${BRAND.url}/exit-ili-levis`;
const TITLE = "EXIT ili Levi's farmerke: veličine, krojevi i cene | EXIT Denim";
const DESC =
  "Poređenje EXIT i Levi's muških farmerki: isti broj struka, najbliži kroj za 501, 502, 511 i 512, cene u Srbiji sa datumom i kada je koji izbor bolji.";

export const Route = createFileRoute("/exit-ili-levis")({
  loader: async ({ context }) => {
    const catalog = await loadCatalog(context.queryClient);
    const products = catalog.products ?? [];
    return {
      rows: comparisonRows(products),
      questions: comparisonQuestions(products),
      fits: availableFitMap(products),
      exit: exitJeansRange(products),
    };
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "article" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebPage",
              "@id": `${URL}#webpage`,
              url: URL,
              name: TITLE,
              description: DESC,
              inLanguage: "sr-Latn",
              dateModified: LEVIS_CHECKED,
              isPartOf: { "@id": `${BRAND.url}/#website` },
              author: { "@id": `${BRAND.url}/#organization` },
              publisher: { "@id": `${BRAND.url}/#organization` },
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Početna", item: `${BRAND.url}/` },
                { "@type": "ListItem", position: 2, name: "EXIT ili Levi's", item: URL },
              ],
            },
            ...(loaderData?.questions.length
              ? [
                  {
                    "@type": "FAQPage",
                    mainEntity: loaderData.questions.map(({ q, a }) => ({
                      "@type": "Question",
                      name: q,
                      acceptedAnswer: { "@type": "Answer", text: a },
                    })),
                  },
                ]
              : []),
          ],
        }),
      },
    ],
  }),
  component: Comparison,
});

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
const small = "block text-[11px] uppercase tracking-[0.14em] text-muted-foreground";
const link = "underline underline-offset-4 hover:text-foreground";

function Comparison() {
  const { rows, questions, fits, exit } = Route.useLoaderData();

  return (
    <Layout>
      <section className="container-x pt-10 md:pt-16 pb-8 max-w-4xl">
        <nav aria-label="Putanja" className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          <Link to="/" className="hover:text-foreground">Početna</Link> / <span>EXIT ili Levi's</span>
        </nav>
        <h1 className="mt-4 text-[clamp(2rem,5.5vw,4rem)] leading-none">EXIT ili Levi's: koje farmerke da izaberete</h1>
        <p className="mt-4 text-muted-foreground max-w-2xl leading-relaxed">
          Ako ste do sada nosili Levi's, ovde je sve što vam treba da izaberete EXIT broj i kroj, uz iskreno poređenje cena i
          uslova. Poređenje je napisao EXIT Denim.
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Ažurirano <time dateTime={LEVIS_CHECKED}>{LEVIS_CHECKED_LABEL}</time>
        </p>

        <div className="mt-8 border border-border p-6 md:p-8">
          <h2 className="text-xl md:text-2xl">Ukratko</h2>
          <ul className="mt-4 space-y-2 text-muted-foreground leading-relaxed list-disc pl-5">
            <li>
              <b className="text-foreground">Brojevi prate Levi's.</b> Ako nosite W32, kod nas krenite od 32, pa ga proverite za kroj koji birate.
            </li>
            <li>
              <b className="text-foreground">Cena.</b>{" "}
              {exit ? `EXIT farmerke koštaju ${exit.min === exit.max ? din(exit.min) : `od ${din(exit.min)} do ${din(exit.max)}`}. ` : ""}
              Redovne cene muških Levi's farmerki koje smo videli {LEVIS_CHECKED_LABEL} u prodavnici {LEVIS_SOURCE.name} bile su od{" "}
              {din(LEVIS_SEEN_RANGE.min)} do {din(LEVIS_SEEN_RANGE.max)}.
            </li>
            <li>
              <b className="text-foreground">Levi's ima veći izbor.</b> Više krojeva i više dužina nogavice za isti broj.
            </li>
            <li>
              <b className="text-foreground">EXIT se šije u Srbiji.</b> U našoj radionici u Novom Pazaru, sa besplatnom dostavom,
              plaćanjem pouzećem i zamenom veličine o našem trošku.
            </li>
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/jeans" className="btn-primary">Pogledajte EXIT farmerke</Link>
            <a href="#krojevi" className="btn-outline">Nađi svoj kroj</a>
          </div>
        </div>
      </section>

      <div className="container-x pb-16 max-w-4xl space-y-14">
        <section id="poredjenje" className="scroll-mt-28">
          <h2 className="text-2xl md:text-3xl">Poređenje u tabeli</h2>
          {/* Na telefonu svaki red ima naslov preko cele širine, a EXIT i Levi's stoje jedan pored drugog. */}
          <table className="mt-5 block md:table w-full border border-border text-sm">
            <thead className="hidden md:table-header-group">
              <tr className="border-b border-border text-left">
                <th scope="col" className="p-3 w-[22%] font-semibold"><span className="sr-only">Svojstvo</span></th>
                <th scope="col" className="p-3 font-semibold">EXIT</th>
                <th scope="col" className="p-3 font-semibold">Levi's</th>
              </tr>
            </thead>
            <tbody className="block md:table-row-group">
              {rows.map((r) => (
                <tr key={r.label} className="grid grid-cols-2 md:table-row border-b border-border last:border-0 align-top">
                  <th scope="row" className="col-span-2 px-3 pt-3 md:p-3 text-left font-semibold md:font-medium md:text-muted-foreground">
                    {r.label}
                  </th>
                  <td className="p-3">
                    <span aria-hidden="true" className={`${small} mb-1 md:hidden`}>EXIT</span>
                    {r.exit}
                  </td>
                  <td className="p-3 border-l border-border md:border-l-0">
                    <span aria-hidden="true" className={`${small} mb-1 md:hidden`}>Levi's</span>
                    {r.levis}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground leading-relaxed">
            Levi's cene, sastav i poreklo prepisali smo {LEVIS_CHECKED_LABEL} sa javnih stranica prodavnice{" "}
            <a href={LEVIS_SOURCE.url} {...ext} className={link}>{LEVIS_SOURCE.name}</a> (sastav i poreklo za model{" "}
            <a href={LEVIS_SAMPLE.url} {...ext} className={link}>{LEVIS_SAMPLE.model}, {LEVIS_SAMPLE.sku}</a>). Cene se menjaju, pa
            aktuelnu cenu proverite u prodavnici.
          </p>
        </section>

        <section id="krojevi" className="scroll-mt-28">
          <h2 className="text-2xl md:text-3xl">Nosite Levi's? Ovo je najbliži EXIT kroj</h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            Krojeve smo uparili po opisu: koliko je kroj uzak u butini i kakva je nogavica. To nisu iste mere, jer svaki proizvođač
            ima svoj kalup. Ako ne pogodite, veličinu menjamo o našem trošku.
          </p>
          <div className="mt-5 divide-y divide-border border-y border-border">
            {fits.map((f) => (
              <div key={f.exit} className="py-4 grid gap-3 md:grid-cols-2 md:gap-6">
                <div>
                  <span className={small}>Levi's</span>
                  <div className="mt-1 font-medium">{f.levis.join(", ")}</div>
                </div>
                <div>
                  <span className={small}>EXIT</span>
                  <Link to={f.to} className="mt-1 inline-block font-medium underline underline-offset-4 hover:text-accent">
                    {f.exit}
                  </Link>
                  <p className="mt-1 text-sm text-muted-foreground">{f.why}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section id="brojevi" className="scroll-mt-28">
          <h2 className="text-2xl md:text-3xl">Levi's broj, EXIT broj</h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            Brojevi {EXIT_SIZES.slice(0, -1).join(", ")} i {EXIT_SIZES.at(-1)} prate Levi's W brojeve: krenite od svog broja. Za
            Levi's brojeve koje ne šijemo:
          </p>
          <table className="mt-5 w-full border border-border text-sm">
            <thead>
              <tr className="border-b border-border text-left align-bottom">
                <th scope="col" className="p-3 font-semibold">Levi's</th>
                <th scope="col" className="p-3 font-semibold">Slim i Regular Slim</th>
                <th scope="col" className="p-3 font-semibold">Regular i Bootcut</th>
              </tr>
            </thead>
            <tbody>
              {BETWEEN_SIZES.map((s) => (
                <tr key={s.levis} className="border-b border-border last:border-0">
                  <th scope="row" className="p-3 text-left font-medium">{s.levis}</th>
                  <td className="p-3 tabular-nums">{s.narrow}</td>
                  <td className="p-3 tabular-nums">{s.wide}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            Uži kroj traži prvi veći broj, a komotniji može i manji. To je orijentir: najsigurnije je da izmerite farmerke koje vam dobro stoje. Brojeve manje od {EXIT_SIZES.at(0)} i veće od {EXIT_SIZES.at(-1)}{" "}
            ne šijemo.
          </p>
        </section>

        <section id="cene" className="scroll-mt-28">
          <h2 className="text-2xl md:text-3xl">Levi's cene koje smo videli</h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            Redovne cene muških modela u prodavnici {LEVIS_SOURCE.name}, {LEVIS_CHECKED_LABEL} Na sniženju su neki modeli bili i
            jeftiniji: {LEVIS_LOWEST_SALE.model} smo videli za {din(LEVIS_LOWEST_SALE.price)}.
          </p>
          <table className="mt-5 w-full border border-border text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th scope="col" className="p-3 font-semibold">Model</th>
                <th scope="col" className="p-3 font-semibold text-right">Redovna cena</th>
              </tr>
            </thead>
            <tbody>
              {LEVIS_PRICES.map((p) => (
                <tr key={p.model} className="border-b border-border last:border-0">
                  <th scope="row" className="p-3 text-left font-normal">{p.name}</th>
                  <td className="p-3 text-right tabular-nums whitespace-nowrap">
                    {p.min === p.max ? din(p.min) : `${din(p.min).replace(" din", "")} – ${din(p.max)}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section id="kada" className="scroll-mt-28 grid gap-6 md:grid-cols-2">
          <div className="border border-border p-6">
            <h2 className="text-xl md:text-2xl">Kada je Levi's bolji izbor</h2>
            <ul className="mt-4 space-y-2 text-muted-foreground leading-relaxed list-disc pl-5">
              <li>Kad vam je važan poznat svetski brend.</li>
              <li>Kad vam treba tačna dužina nogavice (L) bez skraćivanja.</li>
              <li>Kad tražite kroj koji mi ne šijemo, na primer baggy ili barrel.</li>
              <li>Kad uhvatite veliko sniženje.</li>
            </ul>
          </div>
          <div className="border border-border p-6">
            <h2 className="text-xl md:text-2xl">Kada je EXIT bolji izbor</h2>
            <ul className="mt-4 space-y-2 text-muted-foreground leading-relaxed list-disc pl-5">
              <li>Kad želite nižu redovnu cenu, a uz dva para i popust na celu porudžbinu.</li>
              <li>Kad želite farmerke sašivene u Srbiji, u Novom Pazaru.</li>
              <li>Kad želite da platite tek kad paket stigne.</li>
              <li>Kad vam je važno da zamena veličine ne košta ništa.</li>
            </ul>
          </div>
        </section>

        <section id="pitanja" className="scroll-mt-28">
          <h2 className="text-2xl md:text-3xl">Česta pitanja</h2>
          <div className="mt-4 divide-y divide-border border-y border-border">
            {questions.map(({ q, a }) => (
              <details key={q} className="py-4">
                <summary className="cursor-pointer font-medium">{q}</summary>
                <p className="mt-2 text-muted-foreground leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="border border-border p-6 md:p-8">
          <h2 className="text-xl md:text-2xl">Niste sigurni koji broj ili kroj?</h2>
          <p className="mt-2 text-muted-foreground">
            Napišite nam koji Levi's model i broj nosite, pa ćemo vam preporučiti EXIT kroj i broj. Dostava je besplatna, a plaćate pouzećem.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link to="/jeans" className="btn-primary">Pogledajte EXIT farmerke</Link>
            <a href={BRAND.whatsapp} className="btn-outline">Pitajte na WhatsApp-u</a>
          </div>
        </section>

        <p className="text-xs text-muted-foreground leading-relaxed">
          Stranicu je napisao i održava EXIT Denim ({BRAND.legalName}), poslednji put {LEVIS_CHECKED_LABEL} Levi's je zaštićeni žig
          kompanije Levi Strauss &amp; Co. EXIT nije povezan sa tom kompanijom, a nazive modela navodimo samo radi poređenja.
        </p>
      </div>
    </Layout>
  );
}
