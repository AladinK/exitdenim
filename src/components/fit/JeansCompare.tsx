import { Check } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { JeansDrawing } from "@/components/fit/JeansDrawing";
import { Measure } from "@/components/fit/Measure";
import { Sheet } from "@/components/fit/Sheet";
import { Button } from "@/components/ui/button";
import {
  EMPTY_JEANS,
  JEANS_STEPS,
  REQUIRED,
  complete,
  confirmJeans,
  doubt,
  outOfRange,
  type JeansDraft,
} from "@/lib/fit/jeans-measure";
import { getProfile, updateProfile } from "@/lib/fit/profile";

/** Započeto merenje čeka i kad kupac zatvori prozor da ode po metar (do napuštanja sajta). */
let started: JeansDraft | null = null;

/**
 * Precizna preporuka: „Uporedi sa farmerkama koje već imaš“, sa crtežima merenja. Tri obavezna
 * koraka, pa kukovi po želji. U profil idu tek kad su sve tri mere tu; tada su odmah sačuvane, pa
 * ko zatvori prozor na poslednjem, dodatnom koraku ništa ne gubi.
 */
export function JeansCompare({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [draft, setDraft] = useState<JeansDraft>(EMPTY_JEANS);
  const [at, setAt] = useState(0);
  const [typed, setTyped] = useState<number | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const help = useId();

  useEffect(() => {
    if (!open) return;
    const from = started ?? getProfile().ref ?? EMPTY_JEANS;
    setDraft({ ...EMPTY_JEANS, ...from });
    // Nastavlja se od prve mere koja nedostaje; ko menja gotove mere, kreće od pojasa.
    setAt(
      Math.max(
        0,
        REQUIRED.findIndex((part) => from[part] === null),
      ),
    );
    setTyped(null);
  }, [open]);

  const step = JEANS_STEPS[at];
  const value = draft[step.part];
  const extra = at >= REQUIRED.length;
  const set = (next: number) => {
    const all = { ...draft, [step.part]: next };
    started = all;
    setDraft(all);
  };
  const go = (to: number) => {
    setTyped(null);
    setAt(to);
    // Nov korak se čita od vrha: crtež, uputstvo, metar.
    top.current?.closest(".exit-choice-panel")?.scrollTo({ top: 0 });
    top.current?.focus({ preventScroll: true });
  };
  const next = () => {
    const ref = at >= REQUIRED.length - 1 ? complete(draft) : null;
    if (ref) {
      updateProfile({ ref });
      started = null;
    }
    if (extra) onClose();
    else go(at + 1);
  };
  const back = () => {
    if (at > 0) go(at - 1);
    else onClose();
    return at > 0;
  };
  const warning = typed !== null ? outOfRange(step.part, typed) : doubt(step.part, draft);

  return (
    <Sheet open={open} title="Izmeri svoje farmerke" onBack={back} onClose={onClose}>
      <div className="exit-jeans-progress" ref={top} tabIndex={-1}>
        <ol aria-hidden="true">
          {JEANS_STEPS.map(({ part }, i) => (
            <li key={part} data-on={i <= at || undefined} />
          ))}
        </ol>
        <p>
          {extra
            ? "Tri mere su sačuvane. Kukovi nisu obavezni."
            : `Mera ${at + 1} od ${REQUIRED.length}`}
          {at === 0 && ". Uzmi par koji ti dobro stoji."}
        </p>
      </div>
      <JeansDrawing part={step.part} label={step.drawing} />
      <p className="exit-jeans-how" id={help}>
        {step.how}
      </p>
      <Measure
        key={step.part}
        label={step.label}
        note={step.note}
        unit="cm"
        value={value}
        {...step.limits}
        step={0.5}
        help={help}
        onWrong={setTyped}
        onChange={set}
      />
      <div className="exit-jeans-status">
        {warning ? (
          <p data-warn role="alert">
            {warning}
          </p>
        ) : value === null ? (
          <Button type="button" variant="outline" onClick={() => set(step.limits.start)}>
            <Check aria-hidden="true" /> {confirmJeans(step.limits.start)}
          </Button>
        ) : (
          <p>
            <Check aria-hidden="true" /> Upisano, ravno na stolu.
          </p>
        )}
      </div>
      <div className="exit-jeans-go">
        {at > 0 && (
          <Button type="button" variant="outline" onClick={back}>
            Nazad
          </Button>
        )}
        <Button type="button" disabled={!extra && value === null} onClick={next}>
          {!extra ? "Dalje" : value === null ? "Završi bez kukova" : "Sačuvaj i kukove"}
        </Button>
      </div>
    </Sheet>
  );
}
