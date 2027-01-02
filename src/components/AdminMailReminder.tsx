import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { shortDate } from "@/lib/email-templates/format";
import { MEMBER_CYCLE_DAYS } from "@/lib/member";
import { REMINDER_SUBJECT, reminderCopy } from "@/lib/member-mail";
import { getReminderSetting, setReminderSetting } from "@/lib/site-settings.functions";

/** Prekidač za mejl podsetnik za 20%, sa celim tekstom koji kupac dobija. */
export function AdminMailReminder() {
  const load = useServerFn(getReminderSetting);
  const save = useServerFn(setReminderSetting);
  const [state, setState] = useState<Awaited<ReturnType<typeof getReminderSetting>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    load({})
      .then(setState)
      .catch(() => setError("Podešavanje nije učitano. Osveži stranu."));
  }, []); // eslint-disable-line

  const toggle = async () => {
    if (!state) return;
    setBusy(true);
    setError("");
    try {
      const { on } = await save({ data: { on: !state.on } });
      setState({ ...state, on });
    } catch {
      setError("Promena nije sačuvana. Pokušaj ponovo.");
    } finally {
      setBusy(false);
    }
  };

  const copy = state
    ? reminderCopy({
        price: state.price,
        saving: state.saving,
        // Primer: nalog kome novi ciklus počinje danas.
        until: shortDate(new Date(Date.now() + MEMBER_CYCLE_DAYS * 86_400_000)),
      })
    : null;

  return (
    <div className="mb-6 border border-border rounded-sm bg-card p-5">
      <h2 className="text-lg font-semibold">Mejl podsetnik za 20%</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Kupac sa nalogom ga dobija jednom u {MEMBER_CYCLE_DAYS} dana, kad mu popust ponovo važi.
      </p>
      {copy && state && (
        <>
          <div className="mt-4 max-w-xl border border-border rounded-sm bg-background p-4 text-sm space-y-3">
            <div><span className="text-muted-foreground">Naslov:</span> <b>{REMINDER_SUBJECT}</b></div>
            <p className="text-lg font-semibold">{copy.title}</p>
            <p>{copy.lead}</p>
            <p className="text-muted-foreground">{copy.terms}</p>
            <p><span className="inline-block rounded-sm bg-foreground px-4 py-2 font-semibold text-background">{copy.button}</span></p>
            <p className="text-xs text-muted-foreground">{copy.reason} <span className="underline">{copy.unsubscribe}</span></p>
          </div>
          <p className="mt-4 text-sm">
            Uključen podsetnik na nalogu: <b>{state.ticked}</b>, od toga sa potvrđenim e-mailom: <b>{state.confirmed}</b>
          </p>
          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={state.on}
              aria-label="Slanje mejla podsetnika za 20%"
              onClick={toggle}
              disabled={busy || (!state.ready && !state.on)}
              className={`relative h-7 w-12 rounded-full border border-foreground transition-colors disabled:opacity-50 ${state.on ? "bg-foreground" : "bg-background"}`}
            >
              <span className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full transition-transform ${state.on ? "translate-x-5 bg-background" : "bg-foreground"}`} />
            </button>
            <b className="text-sm">{state.on ? "Uključeno" : "Isključeno"}</b>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {state.on
              ? "Šalje se svakog jutra, samo kupcima kojima je popust ponovo počeo da važi u poslednja tri dana."
              : "Dok je isključeno, nijedan podsetnik se ne šalje."}
          </p>
          {!state.ready && <p className="mt-2 text-sm">Tabela podešavanja još nije napravljena u bazi, pa prekidač ne radi.</p>}
          {!state.mailReady && <p className="mt-2 text-sm">Slanje e-maila nije podešeno na hostingu (RESEND_API_KEY).</p>}
        </>
      )}
      {!state && !error && <p className="mt-4 text-sm text-muted-foreground">Učitavam...</p>}
      {error && <p className="mt-3 text-sm" role="alert">{error}</p>}
    </div>
  );
}
