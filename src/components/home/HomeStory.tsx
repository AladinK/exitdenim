import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { BRAND, MANUFACTURING } from "@/lib/brand";
import { PLACE_COUNT } from "@/lib/prodajna-mesta";

/** Factory facts (confirmed in brand.ts) and where to buy, the two things a first-time buyer checks. */
export function HomeStory() {
  return (
    <>
      <section className="home-story" aria-labelledby="story-heading">
        <div className="home-story-inner">
          <div className="home-story-copy">
            <h2 id="story-heading">Fabrika u Novom Pazaru, od {BRAND.foundedYear}.</h2>
            <p>
              Krojimo i šijemo u sopstvenoj fabrici, pa kroj i veličine ostaju isti od serije do
              serije. U proizvodnji koristimo lasersku tehnologiju španske kompanije Jeanologia, a
              izvozimo u zemlje Evropske unije i regiona.
            </p>
            <div className="home-story-links">
              <Link to="/proizvodnja" className="home-text-link">
                O proizvodnji <ArrowRight aria-hidden="true" />
              </Link>
              <Link to="/private-label" className="home-text-link">
                Izrada za tvoj brend <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
          <dl className="home-figures">
            <div>
              <dt>godina osnivanja</dt>
              <dd>{BRAND.foundedYear}.</dd>
            </div>
            <div>
              <dt>radnika u fabrici</dt>
              <dd>{MANUFACTURING.employees}</dd>
            </div>
            <div>
              <dt>komada jeansa mesečno</dt>
              <dd>~{MANUFACTURING.averageMonthlyJeans.toLocaleString("sr-RS")}</dd>
            </div>
          </dl>
        </div>
      </section>
      <section className="home-section home-where" aria-labelledby="where-heading">
        <div className="home-head home-head-stack">
          <h2 id="where-heading">Gde kupiti EXIT farmerke</h2>
        </div>
        <div className="home-where-grid">
          <div className="home-where-card">
            <h3>Online, sa dostavom na adresu</h3>
            <p>
              Poručiš ovde, paket šaljemo u roku od 1–2 radna dana i plaćaš kuriru. Dostava je
              besplatna po celoj Srbiji.
            </p>
            <Link to="/katalog" className="home-text-link">
              Pogledaj modele <ArrowRight aria-hidden="true" />
            </Link>
          </div>
          <div className="home-where-card">
            <h3>U radnjama u {PLACE_COUNT} gradova</h3>
            <p>
              Naše farmerke prodaju butici i predstavnici u Srbiji, Bosni i Hercegovini i Crnoj
              Gori.
            </p>
            <Link to="/prodajna-mesta" className="home-text-link">
              Mapa prodajnih mesta <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
        <p className="home-where-note">
          Imaš radnju?{" "}
          <Link to="/postani-partner" className="home-text-link">
            Postani partner
          </Link>
        </p>
      </section>
    </>
  );
}
