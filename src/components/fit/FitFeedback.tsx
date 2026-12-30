import { useServerFn } from "@tanstack/react-start";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { BRAND, SIZE_EXCHANGE } from "@/lib/brand";
import { phoneHref, whatsappHref } from "@/lib/contact";
import {
  PROBLEMS,
  VERDICTS,
  impliedProblem,
  labelOf,
  type FeedbackItem,
  type Problem,
  type Verdict,
} from "@/lib/fit/outcome";
import { saveFitFeedback } from "@/lib/fit/outcome.functions";
import { getProfile, updateProfile } from "@/lib/fit/profile";

/**
 * Posle isporuke: kako kupcu stoji ono što je kupio. Neobavezno, jedan dodir po koraku, za svaki par
 * posebno, i može da se promeni ili obriše. „Savršeno“ na ovom uređaju postaje potvrđen par, od kog
 * sledeća preporuka polazi. Bez obećanja: za zamenu važe uslovi koji već pišu na sajtu.
 */
export function FitFeedback({
  orderNumber,
  who,
  items,
}: {
  orderNumber: string;
  who: { email?: string; phone?: string };
  items: FeedbackItem[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="exit-order-card mt-6" aria-labelledby="kako-stoje">
      <h2 id="kako-stoje" className="text-xl leading-7 font-medium">
        {items.some((i) => i.jeans)
          ? "Kako ti odgovaraju farmerke?"
          : "Kako ti odgovaraju pantalone?"}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Nije obavezno. Odgovor čuvamo uz ovu porudžbinu i koristimo samo da preciznije preporučujemo
        broj. Dodirom na odgovor pristaješ na to, a možeš da ga promeniš ili obrišeš kad god hoćeš.
      </p>
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <PairFeedback key={item.itemId} orderNumber={orderNumber} who={who} item={item} />
        ))}
      </ul>
    </section>
  );
}

type Step = "ocena" | "problem" | "hvala";

function PairFeedback({
  orderNumber,
  who,
  item,
}: {
  orderNumber: string;
  who: { email?: string; phone?: string };
  item: FeedbackItem;
}) {
  const save = useServerFn(saveFitFeedback);
  const [verdict, setVerdict] = useState(item.verdict);
  const [problem, setProblem] = useState(item.problem);
  const [step, setStep] = useState<Step>(item.verdict ? "hvala" : "ocena");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(false);
  const heading = useRef<HTMLParagraphElement>(null);
  const moved = useRef(false);

  // Posle dodira fokus ide na sledeće pitanje, da čitač ekrana i tastatura ne ostanu na dugmetu
  // kog više nema.
  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
    moved.current = false;
  }, [step]);

  const go = (next: Step) => {
    moved.current = true;
    setStep(next);
  };

  const send = async (nextVerdict: Verdict | null, nextProblem: Problem | null, next: Step) => {
    if (sending) return;
    setSending(true);
    setError(false);
    try {
      const r = await save({
        data: {
          orderNumber,
          ...who,
          itemId: item.itemId,
          verdict: nextVerdict,
          problem: nextProblem,
          consent: true,
        },
      });
      if (!r.ok) throw new Error("nije sačuvano");
      setVerdict(nextVerdict);
      setProblem(nextProblem);
      if (nextVerdict === "savrseno") updateProfile({ worn: r.pair });
      else {
        // Par koji više nije „Savršeno“ ne sme da ostane osnova za sledeću preporuku.
        const worn = getProfile().worn;
        if (worn?.productId === r.pair.productId && worn.size === r.pair.size)
          updateProfile({ worn: null });
      }
      go(next);
    } catch {
      setError(true);
    } finally {
      setSending(false);
    }
  };

  const onVerdict = (v: Verdict) =>
    v === "savrseno"
      ? send(v, null, "hvala")
      : send(v, impliedProblem(v), impliedProblem(v) ? "hvala" : "problem");

  const pair = `${item.name}, broj ${item.size}`;
  // „Predugačke su (dužina)“ bi reklo isto dva puta.
  const where =
    problem && verdict && !impliedProblem(verdict)
      ? ` (${labelOf(PROBLEMS, problem).toLowerCase()})`
      : "";
  return (
    <li className="pt-5 pb-5 last:pb-0" aria-busy={sending}>
      <p
        ref={step === "ocena" ? heading : undefined}
        tabIndex={-1}
        className="text-sm font-medium outline-none"
      >
        {item.name}
      </p>
      <p className="text-[13px] text-muted-foreground">Broj {item.size}</p>

      {step === "ocena" && (
        <Choices
          label={`Kako ti odgovara: ${pair}`}
          options={VERDICTS}
          value={verdict}
          disabled={sending}
          onPick={onVerdict}
        />
      )}
      {step === "problem" && verdict && (
        <>
          <p ref={heading} tabIndex={-1} className="mt-3 text-base font-medium outline-none">
            Gde je problem?
          </p>
          <Choices
            label={`Gde je problem: ${pair}`}
            options={PROBLEMS}
            value={problem}
            disabled={sending}
            onPick={(p) => send(verdict, p, "hvala")}
          />
          <Button variant="link" className="mt-1 h-11 px-0" onClick={() => go("hvala")}>
            Preskoči
          </Button>
        </>
      )}
      {step === "hvala" && verdict && (
        <>
          <p
            ref={heading}
            tabIndex={-1}
            className="mt-3 flex items-start gap-2 rounded-lg bg-[var(--action-soft)] px-4 py-3 text-sm text-[var(--action-text)] outline-none"
          >
            <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              Hvala! Tvoj odgovor: <b>{labelOf(VERDICTS, verdict)}</b>
              {where}.
              {verdict === "savrseno" &&
                " Sledeći put na ovom uređaju broj preporučujemo i prema ovom paru."}
            </span>
          </p>
          {verdict !== "savrseno" && (
            <div className="mt-3 text-sm">
              <p>
                Ako ti treba drugi broj, zamena veličine je moguća u roku od {SIZE_EXCHANGE.days}{" "}
                dana, a troškove zamene snosi EXIT. Javi nam se:
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a className="btn-outline" href={phoneHref}>
                  {BRAND.phoneLabel}
                </a>
                <a
                  className="btn-outline"
                  href={whatsappHref(
                    `Zdravo, treba mi zamena za porudžbinu ${orderNumber}: ${pair}. ${labelOf(VERDICTS, verdict)}${where}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp
                </a>
              </div>
            </div>
          )}
          <div className="mt-1 flex flex-wrap gap-x-5">
            <Button
              variant="link"
              className="h-11 px-0"
              disabled={sending}
              onClick={() => go("ocena")}
            >
              Promeni odgovor
            </Button>
            <Button
              variant="link"
              className="h-11 px-0"
              disabled={sending}
              onClick={() => send(null, null, "ocena")}
            >
              Obriši odgovor
            </Button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          Odgovor nije sačuvan. Pokušaj ponovo za minut.
        </p>
      )}
    </li>
  );
}

function Choices<T extends string>({
  label,
  options,
  value,
  disabled,
  onPick,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  disabled: boolean;
  onPick: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
      {options.map((o) => (
        <Button
          key={o.value}
          variant="outline"
          className="h-auto min-h-14 px-2 text-base leading-5 whitespace-normal"
          aria-pressed={o.value === value}
          disabled={disabled}
          onClick={() => onPick(o.value)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}
