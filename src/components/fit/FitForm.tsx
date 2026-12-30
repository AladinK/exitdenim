import { Check, ChevronDown, ChevronRight, Ruler } from "lucide-react";
import { memo, useId, useRef, useState } from "react";
import { JeansCompare } from "@/components/fit/JeansCompare";
import { Measure } from "@/components/fit/Measure";
import { useFitField, useFitPart } from "@/components/fit/useFitField";
import { Button } from "@/components/ui/button";
import { fitName } from "@/lib/fit-names";
import { getProfile, resetProfile, updateProfile } from "@/lib/fit/profile";
import { confirmText } from "@/lib/fit/text";
import {
  EMPTY_PROFILE,
  FEEL,
  FIT_INPUT,
  LENGTH_HABIT,
  LENGTH_WISH,
  THIGHS,
  TUMMY,
  USUAL_SIZES,
  type FitProfile,
} from "@/lib/fit/types";
import { showNumber } from "@/lib/tape";

/**
 * Unos mera kupca. „kratko“: visina, težina, butine (naslovna). „puno“: brza preporuka sa svim
 * pitanjima, dodatna sklopljena, i ulaz u poređenje sa farmerkama koje kupac već ima.
 * Čita i piše sama (exit_fit_v2), pa strane samo stave komponentu. Svako polje prati samo svoju
 * vrednost: dok se metar prevlači, ostatak obrasca se ne crta ponovo.
 *
 * Nijedno pitanje nije obavezno i ništa nije izabrano unapred; dodir na izabrano ga poništava.
 */
export function FitForm({ mode }: { mode: "kratko" | "puno" }) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div className="exit-measures exit-fit-form" data-mode={mode} ref={box}>
      <Body what="height" label="Visina" unit="cm" />
      <Body what="weight" label="Težina" unit="kg" />
      <Status mode={mode} box={box} />
      <Choice
        field="thighs"
        label="Kakve su ti butine?"
        note="Jače: farmerke te često stežu u nozi."
        options={THIGHS}
      />
      {mode === "puno" && (
        <>
          <Choice field="tummy" label="Kakva je tvoja građa u predelu stomaka?" options={TUMMY} />
          <Choice field="feel" label="Kako voliš da ti stoje farmerke?" options={FEEL} />
          <Extra />
        </>
      )}
    </div>
  );
}

const Body = memo(function Body({
  what,
  label,
  unit,
}: {
  what: "height" | "weight";
  label: string;
  unit: string;
}) {
  const value = useFitField(what);
  return (
    <Measure
      label={label}
      unit={unit}
      value={value}
      {...FIT_INPUT[what]}
      onChange={(next) => updateProfile({ [what]: next })}
    />
  );
});

const has = (p: FitProfile) => JSON.stringify(p) !== JSON.stringify(EMPTY_PROFILE);

/**
 * Red ispod mera, uvek iste visine. Ko podesi samo jednu meru, ovde drugu potvrđuje jednim dodirom:
 * kome je visina baš 180, nema šta da pomeri na metru. Kad su obe tu, ostaje tiho „Obriši“.
 */
const Status = memo(function Status({
  mode,
  box,
}: {
  mode: "kratko" | "puno";
  box: React.RefObject<HTMLDivElement | null>;
}) {
  const missing = useFitPart<"height" | "weight" | "oba" | "nijedna">(
    (p) =>
      p.height === null && p.weight === null
        ? "oba"
        : p.height === null
          ? "height"
          : p.weight === null
            ? "weight"
            : "nijedna",
    "oba",
  );
  const filled = useFitPart(has, false);
  const [before, setBefore] = useState<FitProfile | null>(null);
  const undo = before && !filled ? before : null;

  if (missing === "height" || missing === "weight") {
    const at = FIT_INPUT[missing].start;
    return (
      <div className="exit-fit-status">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            updateProfile({ [missing]: at });
            // Dugme nestaje, pa fokus ide na metar te mere (bez tastature na telefonu).
            const tapes = box.current?.querySelectorAll<HTMLElement>(".exit-tape");
            tapes?.[missing === "height" ? 0 : 1]?.focus({ preventScroll: true });
          }}
        >
          <Check aria-hidden="true" /> {confirmText(missing, at)}
        </Button>
      </div>
    );
  }
  return (
    <div className="exit-fit-status">
      {undo ? (
        <p role="status">
          Mere su obrisane.{" "}
          <button
            type="button"
            onClick={() => {
              updateProfile(undo);
              setBefore(null);
            }}
          >
            Vrati ih
          </button>
        </p>
      ) : (
        <p>{missing === "oba" ? "Prevuci metar ili upiši broj." : "Pamti ih samo ovaj uređaj."}</p>
      )}
      {filled && (
        <button
          type="button"
          onClick={() => {
            setBefore(getProfile());
            resetProfile();
          }}
        >
          Obriši moje mere
        </button>
      )}
    </div>
  );
});

type ChoiceField = "thighs" | "tummy" | "feel" | "lengthHabit" | "lengthWish";

const Choice = memo(function Choice({
  field,
  label,
  note,
  options,
  stack,
}: {
  field: ChoiceField;
  label: string;
  note?: string;
  options: readonly { value: string; label: string }[];
  /** Dugi odgovori idu jedan ispod drugog. */
  stack?: boolean;
}) {
  const value = useFitField(field);
  const id = useId();
  return (
    <div className="exit-measure-choice" role="group" aria-labelledby={id}>
      <p>
        <b id={id}>{label}</b>
        {note && <span> {note}</span>}
      </p>
      <div data-stack={stack || undefined}>
        {options.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="outline"
            aria-pressed={value === option.value}
            onClick={() => updateProfile({ [field]: value === option.value ? null : option.value })}
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
});

/** Broj koji najčešće nosi. „Nisam siguran“ je isto što i bez odgovora, pa se samo ovde vidi. */
const Usual = memo(function Usual() {
  const value = useFitField("usual");
  const [unsure, setUnsure] = useState(false);
  const id = useId();
  const pick = (next: string | null) => {
    setUnsure(next === null);
    updateProfile({ usual: next });
  };
  return (
    <div className="exit-measure-choice exit-fit-usual" role="group" aria-labelledby={id}>
      <p>
        <b id={id}>Koji broj farmerki najčešće nosiš?</b>
      </p>
      <div>
        {USUAL_SIZES.map((option) => (
          <Button
            key={option.value}
            type="button"
            variant="outline"
            aria-pressed={value === option.value}
            onClick={() => {
              if (value !== option.value) return pick(option.value);
              pick(null);
              setUnsure(false);
            }}
          >
            {option.label}
          </Button>
        ))}
        <Button
          type="button"
          variant="outline"
          aria-pressed={unsure && value === null}
          onClick={() => (unsure && value === null ? setUnsure(false) : pick(null))}
        >
          Nisam siguran
        </Button>
      </div>
    </div>
  );
});

const labelOf = (list: readonly { value: string; label: string }[], value: string | null) =>
  list.find((o) => o.value === value)?.label;

/** Sklopljen red kaže šta je kupac već odgovorio, da ne mora da ga otvara. */
const answered = (p: FitProfile) =>
  [
    p.usual === "drugi" ? "Nosiš drugi broj" : p.usual && `Nosiš ${p.usual}`,
    labelOf(LENGTH_HABIT, p.lengthHabit),
    p.lengthWish && `Nogavica ${labelOf(LENGTH_WISH, p.lengthWish)?.toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(" · ");

const jeansText = (p: FitProfile) => {
  if (!p.ref) return null;
  const { waist, thigh, inseam, hip } = p.ref;
  return [
    `Pojas ${showNumber(waist)}`,
    `butina ${showNumber(thigh)}`,
    `nogavica ${showNumber(inseam)}`,
    ...(hip === null ? [] : [`kukovi ${showNumber(hip)}`]),
  ].join(" · ");
};

const wornText = (p: FitProfile) =>
  p.worn && [fitName(p.worn.fit), `broj ${p.worn.size}`].filter(Boolean).join(", ");

/** Dodatna pitanja i precizna preporuka: sklopljeno, da osnovni unos ostane kratak. */
const Extra = memo(function Extra() {
  const [open, setOpen] = useState(false);
  const [compare, setCompare] = useState(false);
  const fold = useRef<HTMLDetailsElement>(null);
  const compareRow = useRef<HTMLButtonElement>(null);
  const summary = useFitPart(answered, "");
  const jeans = useFitPart(jeansText, null);
  const worn = useFitPart(wornText, null);
  const waistSaved = useFitPart((p) => p.waistCm, null);

  return (
    <div className="exit-fit-extra">
      <details ref={fold} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="exit-fit-row">
          <span>
            <b>Broj koji nosiš, dužina i obim struka</b>
            <small>{summary || "Nije obavezno, ali pomaže."}</small>
          </span>
          <ChevronDown aria-hidden="true" />
        </summary>
        <div className="exit-fit-fold">
          <Usual />
          <Choice
            field="lengthHabit"
            label="Kako ti obično stoje farmerke po dužini?"
            options={LENGTH_HABIT}
            stack
          />
          <Choice
            field="lengthWish"
            label="Kako želiš da ti pada nogavica?"
            options={LENGTH_WISH}
          />
          <BodyWaist />
        </div>
      </details>

      <div className="exit-fit-saved">
        <button
          type="button"
          ref={compareRow}
          className="exit-fit-row"
          aria-haspopup="dialog"
          onClick={() => setCompare(true)}
        >
          {!jeans && <Ruler aria-hidden="true" />}
          <span>
            <b>{jeans ? "Tvoje farmerke" : "Uporedi sa farmerkama koje već imaš"}</b>
            <small>{jeans ?? "Tri mere na stolu, najtačniji broj."}</small>
          </span>
          {jeans ? <em>Promeni</em> : <ChevronRight aria-hidden="true" />}
        </button>
        {jeans && (
          <button
            type="button"
            className="exit-fit-remove"
            aria-label="Ukloni mere farmerki"
            onClick={() => {
              updateProfile({ ref: null });
              compareRow.current?.focus({ preventScroll: true });
            }}
          >
            Ukloni
          </button>
        )}
      </div>

      {/* Dok je podešava iznad, zbirni red se ne pojavljuje, da se strana ne pomera pod prstom. */}
      {waistSaved !== null && !open && (
        <div className="exit-fit-saved">
          <button
            type="button"
            className="exit-fit-row"
            onClick={() => {
              const box = fold.current;
              if (!box) return;
              box.open = true;
              requestAnimationFrame(() => {
                const tape = box.querySelector<HTMLElement>(".exit-fit-waist-body .exit-tape");
                tape?.focus({ preventScroll: true });
                tape?.scrollIntoView({ block: "center" });
              });
            }}
          >
            <span>
              <b>Obim struka</b>
              <small>{waistSaved} cm, metar oko tela</small>
            </span>
            <em>Promeni</em>
          </button>
          <button
            type="button"
            className="exit-fit-remove"
            aria-label="Ukloni obim struka"
            onClick={() => updateProfile({ waistCm: null })}
          >
            Ukloni
          </button>
        </div>
      )}
      {worn && (
        <div className="exit-fit-saved">
          <p className="exit-fit-row">
            <span>
              <b>EXIT par koji ti odgovara</b>
              <small>{worn}</small>
            </span>
          </p>
          <button
            type="button"
            className="exit-fit-remove"
            aria-label="Ukloni potvrđen par"
            onClick={() => updateProfile({ worn: null })}
          >
            Ukloni
          </button>
        </div>
      )}
      <JeansCompare open={compare} onClose={() => setCompare(false)} />
    </div>
  );
});

/** Obim tela, uvek rečeno „oko tela“: širina farmerki na stolu je druga mera i ima svoj ulaz. */
const BodyWaist = memo(function BodyWaist() {
  const value = useFitField("waistCm");
  const id = useId();
  return (
    <div className="exit-fit-waist-body">
      <Measure
        label="Obim struka"
        unit="cm"
        value={value}
        {...FIT_INPUT.waistCm}
        help={id}
        onChange={(waistCm) => updateProfile({ waistCm })}
      />
      <div className="exit-waist-note">
        <p id={id}>
          Metar ide oko tela, tamo gde nosiš farmerke. Ovo nije širina farmerki na stolu.
        </p>
        <button
          type="button"
          hidden={value === null}
          onClick={() => updateProfile({ waistCm: null })}
        >
          Ukloni
        </button>
      </div>
    </div>
  );
});
