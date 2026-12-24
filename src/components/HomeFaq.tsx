import { Link } from "@tanstack/react-router";
import { ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HomeQuestion } from "@/lib/home-content";

/** Homepage questions in the same type and spacing as the other homepage sections; the same text is in the FAQPage markup. */
export function HomeFaq({ questions }: { questions: HomeQuestion[] }) {
  if (questions.length === 0) return null;
  return (
    <section
      id="pitanja"
      className="px-5 md:px-12 py-10 md:py-16 grid gap-8 md:grid-cols-[1fr_1.4fr]"
      aria-labelledby="home-faq-title"
    >
      <div>
        <p className="text-xs text-muted-foreground mb-4">PRE KUPOVINE</p>
        <h2 id="home-faq-title" className="text-2xl leading-[1.2]">
          Česta pitanja.
        </h2>
        <Button asChild variant="link" className="mt-5 h-auto p-0 text-foreground">
          <Link to="/vodic-za-farmerke" hash="kupovina">
            Sva pitanja o kupovini <ArrowRight />
          </Link>
        </Button>
      </div>
      <div className="border-t border-border">
        {questions.map(({ q, a, link }) => (
          <details key={q} className="group border-b border-border">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg leading-snug [&::-webkit-details-marker]:hidden">
              <span>{q}</span>
              <Plus
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-45"
              />
            </summary>
            <div className="pb-5 max-w-xl">
              <p className="leading-relaxed text-muted-foreground">{a}</p>
              {link && (
                <Link
                  to={link.to}
                  hash={link.hash}
                  className="mt-3 inline-block text-sm underline underline-offset-4"
                >
                  {link.label}
                </Link>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
