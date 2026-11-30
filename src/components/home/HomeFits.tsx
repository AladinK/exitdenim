import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { FitSilhouette } from "@/components/FitSilhouette";
import { whatsappHref } from "@/lib/contact";
import { fitSummary, models } from "@/lib/home-content";
import { productsQuery } from "@/lib/product-queries";

export function HomeFits() {
  const { data: products } = useSuspenseQuery(productsQuery());
  const fits = fitSummary(products);
  if (fits.length === 0) return null;
  return (
    <section id="krojevi" className="home-section home-fits" aria-labelledby="fits-heading">
      <div className="home-head home-head-stack">
        <h2 id="fits-heading">Krojevi muških farmerki</h2>
        <p className="home-lead">
          Najveći broj modela šijemo od teksasa sa 98% pamuka i 2% elastina. Razlika je u kroju:
          koliko nogavica prati nogu i koliko se širi ka dnu.
        </p>
      </div>
      <ul className="home-fit-list">
        {fits.map((f) => (
          <li key={f.fit}>
            <Link to={f.to} className="home-fit">
              <FitSilhouette fit={f.fit} className="home-fit-shape" />
              <span className="home-fit-name">{f.fit}</span>
              <span className="home-fit-text">{f.text}</span>
              <span className="home-fit-count">
                {models(f.count)}
                <ArrowRight aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="home-fits-note">
        Šijemo veličine 31, 32, 33, 34, 36, 38 i 40, po Levi's brojevima.{" "}
        <Link to="/vodic-za-farmerke" className="home-text-link">
          Vodič za farmerke
        </Link>
        {" ili "}
        <a
          href={whatsappHref("Zdravo, treba mi pomoć oko kroja i veličine farmerki.")}
          target="_blank"
          rel="noopener noreferrer"
          className="home-text-link"
        >
          pitaj nas na WhatsApp
        </a>
      </p>
    </section>
  );
}
