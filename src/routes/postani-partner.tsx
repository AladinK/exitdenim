import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout } from "@/components/Layout";
import { InquiryForm } from "@/components/partner/InquiryForm";
import { organizationSchema } from "@/lib/brand";

const URL = "https://www.exit.fashion/postani-partner";
const TITLE = "Veleprodaja za butike: jedan grad, jedan butik | EXIT Denim";
const DESCRIPTION =
  "Muške farmerke na veliko za butike sa radnjom. Početni paket je 60 komada, brojevi 31 do 40, modele i boje mešate. Pošaljite naziv butika, grad i telefon.";

export const Route = createFileRoute("/postani-partner")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Service",
          name: "Veleprodaja za butike, EXIT Denim",
          serviceType: "Veleprodaja muških farmerki i pantalona",
          description: DESCRIPTION,
          url: URL,
          audience: { "@type": "BusinessAudience", audienceType: "Butici sa radnjom" },
          provider: {
            "@type": "Organization",
            "@id": organizationSchema["@id"],
            name: organizationSchema.name,
            legalName: organizationSchema.legalName,
            url: organizationSchema.url,
            address: organizationSchema.address,
          },
        }),
      },
    ],
  }),
  component: Partner,
});

/** Uslovi vlasnika (29. 12. 2026). Veleprodajne cene se ne objavljuju. */
const TERMS = [
  ["Jedan grad, jedan butik", "U jednom gradu na veliko prodajemo samo jednom butiku."],
  ["Početni paket od 60 komada", "Modele i boje mešate u istom paketu."],
  ["Brojevi od 31 do 40", "Paket slažete po brojevima koje vaši kupci nose."],
  ["Dopuna po broju", "Kad vam ponestane jedan broj, poručujete samo taj broj."],
  ["Samo butici sa radnjom", "Ne prodajemo na veliko onima koji rade samo preko interneta."],
] as const;

const PHOTO = "/media/radnje/loznica/exit-loznica-2";

function Partner() {
  return (
    <Layout>
      <section className="partner">
        <div className="container-x partner-grid">
          <header className="partner-intro">
            <h1 className="h1-editorial">EXIT farmerke u vašem butiku</h1>
            <p>
              U jednom gradu radimo samo sa jednim butikom. Počinjete sa 60 komada, a posle dopunjavate
              samo brojeve koje prodate.
            </p>
          </header>

          <div className="partner-form">
            <InquiryForm />
            <p className="partner-login">
              Već sarađujemo? <Link to="/auth">Prijava i registracija za partnere</Link>
            </p>
          </div>

          <div className="partner-body">
            <figure>
              <img
                src={`${PHOTO}.webp`}
                srcSet={`${PHOTO}-m.webp 560w, ${PHOTO}.webp 720w`}
                sizes="(min-width: 1024px) 660px, 100vw"
                width={720}
                height={1280}
                alt="Zid sa farmerkama u radnji EXIT u Loznici"
              />
              <figcaption>Radnja EXIT u Loznici</figcaption>
            </figure>
            <h2>Uslovi saradnje</h2>
            <dl>
              {TERMS.map(([term, detail]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{detail}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </Layout>
  );
}
