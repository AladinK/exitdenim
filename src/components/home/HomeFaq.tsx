import { Link } from "@tanstack/react-router";
import { ArrowRight, Plus } from "lucide-react";
import type { HomeQuestion } from "@/lib/home-content";

/** The same questions go into the page's FAQPage markup (see routes/index.tsx). */
export function HomeFaq({ questions }: { questions: HomeQuestion[] }) {
  if (questions.length === 0) return null;
  return (
    <section id="pitanja" className="home-section home-faq" aria-labelledby="faq-heading">
      <div className="home-faq-inner">
        <div className="home-head home-head-stack">
          <h2 id="faq-heading">Česta pitanja o EXIT farmerkama</h2>
          <Link to="/faq" className="home-text-link">
            Sva pitanja o kupovini <ArrowRight aria-hidden="true" />
          </Link>
        </div>
        <div className="home-faq-list">
          {questions.map(({ q, a, link }) => (
            <details key={q} name="home-faq">
              <summary>
                <span>{q}</span>
                <Plus aria-hidden="true" />
              </summary>
              <div className="home-faq-answer">
                <p>{a}</p>
                {link && (
                  <Link to={link.to} className="home-text-link">
                    {link.label} <ArrowRight aria-hidden="true" />
                  </Link>
                )}
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
