// Nalog kupca: e-mail i lozinka ili Google, bez podataka o butiku (oni su na /auth).
// Uz nalog ide 20% na celu korpu, pravila su u lib/member.ts.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { requirePublicConfig } from "@/integrations/supabase/env";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/useAuth";
import { useCart } from "@/hooks/useCart";
import { MEMBER_CYCLE_DAYS, MEMBER_PCT, mailChoice, type Member } from "@/lib/member";

/** Samo putanja na našem sajtu. Bez "//", "\" i kontrolnih znakova, koje pregledač ume da preskoči. */
function safePath(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return undefined;
  for (const char of value) if (char === "\\" || char.charCodeAt(0) < 32) return undefined;
  return /^\/nalog(?:[/?#]|$)/.test(value) ? undefined : value;
}

const search = (s: Record<string, unknown>): { nazad?: string } => {
  const nazad = safePath(s.nazad);
  return nazad ? { nazad } : {};
};

export const Route = createFileRoute("/nalog")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Nalog kupca | EXIT Denim" },
      { name: "description", content: "Napravi nalog i uzmi 20% popusta na celu korpu, za jednu kupovinu u svakih 30 dana." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Nalog kupca | EXIT Denim" },
      { property: "og:description", content: "20% popusta na celu korpu uz nalog, za jednu kupovinu u svakih 30 dana." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Nalog,
});

const MIN_PASSWORD = 8;
const NEW_ACCOUNT_MS = 15 * 60_000;
const NO_NETWORK = "Nešto nije u redu. Proveri internet i probaj ponovo.";

// Google prijava napušta stranicu, pa izbor za mejl čeka povratak u pregledaču.
const CHOICE_KEY = "exit-nalog-mejl";
const storeChoice = (on: boolean | null) => {
  try {
    if (on === null) localStorage.removeItem(CHOICE_KEY);
    else localStorage.setItem(CHOICE_KEY, JSON.stringify({ on, at: Date.now() }));
  } catch {
    /* bez skladišta mejl ostaje isključen */
  }
};
/** Pročita izbor i odmah ga obriše: važi samo jednom i samo 15 minuta. */
const takeChoice = (): boolean | null => {
  try {
    const raw = localStorage.getItem(CHOICE_KEY);
    if (!raw) return null;
    localStorage.removeItem(CHOICE_KEY);
    const saved = JSON.parse(raw) as { on?: unknown; at?: unknown };
    const age = Date.now() - Number(saved.at);
    return typeof saved.on === "boolean" && age >= 0 && age < NEW_ACCOUNT_MS ? saved.on : null;
  } catch {
    return null;
  }
};
/** Nalog napravljen baš ovom prijavom. Oba vremena su sa servera, pa sat u telefonu ne smeta. */
const isNewAccount = (user: User) => {
  const age = Date.parse(user.last_sign_in_at ?? "") - Date.parse(user.created_at);
  return Number.isFinite(age) && age < NEW_ACCOUNT_MS;
};

type Problem = { code?: string; message?: string; status?: number };
function errorText(error: Problem): string {
  const has = (code: string, text: RegExp) => error.code === code || text.test(error.message ?? "");
  if (has("user_already_exists", /already registered/i) || error.code === "email_exists")
    return "Sa ovim e-mailom već postoji nalog. Prijavi se, ili klikni na zaboravljenu lozinku.";
  if (has("invalid_credentials", /invalid login credentials/i)) return "E-mail ili lozinka nisu tačni.";
  if (has("email_not_confirmed", /not confirmed/i))
    return "E-mail još nije potvrđen. Otvori mejl koji smo ti poslali i klikni na link.";
  if (has("weak_password", /password should|weak password/i))
    return `Lozinka je preslaba. Stavi bar ${MIN_PASSWORD} znakova, slova i brojeve, i izbegni česte lozinke.`;
  if (has("email_address_invalid", /invalid.*email|email.*invalid/i)) return "E-mail adresa nije ispravna.";
  if (error.status === 429 || has("over_email_send_rate_limit", /rate limit|security purposes/i))
    return "Previše pokušaja. Sačekaj malo, pa probaj ponovo.";
  return NO_NETWORK;
}

const returnUrl = (nazad?: string) => {
  const url = new URL("/nalog", window.location.origin);
  if (nazad) url.searchParams.set("nazad", nazad);
  return url.toString();
};
const resendConfirmation = async (email: string, nazad?: string): Promise<string> => {
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: returnUrl(nazad) },
  });
  return error ? errorText(error) : `Poslali smo novi link na ${email}.`;
};

function Nalog() {
  const { nazad } = Route.useSearch();
  const { user, loading } = useAuth();

  // Posle povratka sa Google-a upiši izbor, ali samo novom nalogu kupca koji ga još nema.
  useEffect(() => {
    if (!user) return;
    const choice = takeChoice();
    if (choice === null || user.user_metadata?.mail_20 !== undefined) return;
    if (user.user_metadata?.boutique_name || !isNewAccount(user)) return;
    void supabase.auth.updateUser({ data: mailChoice(choice) }).catch(() => {});
  }, [user]);

  return (
    <Layout>
      <section className="exit-account grid lg:grid-cols-2">
        <div className="flex flex-col justify-center p-6 md:p-12">
          <div className="eyebrow">Nalog kupca</div>
          <h1 className="mt-3">{MEMBER_PCT}% popusta na celu korpu</h1>
          <p className="mt-3 max-w-md text-base leading-relaxed">
            Važi za jednu kupovinu u svakih {MEMBER_CYCLE_DAYS} dana. Ne sabira se sa paketima, važi
            ono što je za tebe povoljnije.
          </p>
        </div>
        <div className="flex items-center justify-center p-6 md:p-12 bg-background">
          {loading ? (
            <p className="text-muted-foreground">Učitavanje...</p>
          ) : user ? (
            <Account user={user} nazad={nazad} />
          ) : (
            <SignedOut nazad={nazad} />
          )}
        </div>
      </section>
    </Layout>
  );
}

function SignedOut({ nazad }: { nazad?: string }) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Unapred štiklirano po odluci vlasnika (2. 1. 2027). Ne utiče na popust.
  const [remind, setRemind] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Kao na /auth: dugme se sklanja samo ako Google prijava nije uključena u Supabase-u.
  const [googleEnabled, setGoogleEnabled] = useState(true);

  useEffect(() => {
    let current = true;
    try {
      const { url, key } = requirePublicConfig();
      fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
        .then((r) => (r.ok ? r.json() : null))
        .then((settings) => {
          if (current && settings?.external?.google === false) setGoogleEnabled(false);
        })
        .catch(() => {});
    } catch {
      /* bez podešene baze dugme ostaje */
    }
    return () => {
      current = false;
    };
  }, []);

  // Neuspeo povratak iz mejla ili sa Google-a: Supabase grešku stavi iza #.
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (!hash.get("error")) return;
    setMode("login");
    setError(
      hash.get("error_code") === "otp_expired"
        ? "Link iz mejla je istekao ili je već iskorišćen. Prijavi se, a ako e-mail nije potvrđen, poslaćemo ti novi link."
        : "Prijava nije završena. Probaj ponovo.",
    );
  }, []);

  const clear = () => {
    setError(null);
    setNotice(null);
    setUnconfirmed(false);
  };
  const changeMode = (next: "signup" | "login") => {
    clear();
    setMode(next);
  };
  /** Jedna radnja u isto vreme; prekid mreže se prikaže kao greška. */
  const run = async (action: () => Promise<void>) => {
    clear();
    setBusy(true);
    try {
      await action();
    } catch {
      setError(NO_NETWORK);
    } finally {
      setBusy(false);
    }
  };
  const fail = (problem: Problem) => {
    setError(errorText(problem));
    setUnconfirmed(problem.code === "email_not_confirmed" || /not confirmed/i.test(problem.message ?? ""));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    void run(async () => {
      storeChoice(null);
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: address, password });
        if (error) fail(error);
        return;
      }
      const { data, error } = await supabase.auth.signUp({
        email: address,
        password,
        options: { emailRedirectTo: returnUrl(nazad), data: mailChoice(remind) },
      });
      if (error) return fail(error);
      if (data.session) return;
      // Za postojeći nalog Supabase ne vraća grešku, nego korisnika bez identiteta.
      if (data.user && data.user.identities?.length === 0) {
        setMode("login");
        setError(errorText({ code: "user_already_exists" }));
        return;
      }
      setPassword("");
      setSentTo(address);
    });
  };

  const google = () =>
    void run(async () => {
      // Kod prijave se kvadratić ne vidi, pa se ni izbor ne pamti.
      storeChoice(mode === "signup" ? remind : null);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: returnUrl(nazad) },
      });
      if (error) {
        storeChoice(null);
        setError("Prijava preko Google-a nije uspela. Probaj ponovo.");
      }
    });

  const forgot = () => {
    const address = email.trim();
    if (!address) {
      clear();
      setError("Upiši e-mail, pa klikni na zaboravljenu lozinku.");
      return;
    }
    void run(async () => {
      const { error } = await supabase.auth.resetPasswordForEmail(address, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) setError(errorText(error));
      else setNotice("Ako nalog postoji, link za novu lozinku stiže na e-mail.");
    });
  };
  const resend = (address: string) =>
    void run(async () => setNotice(await resendConfirmation(address, nazad)));

  const messages = (
    <div aria-live="polite">
      {error && <p className="text-sm text-destructive">{error}</p>}
      {notice && <p className="text-sm">{notice}</p>}
    </div>
  );

  if (sentTo)
    return (
      <div className="w-full max-w-md space-y-4">
        <h2 className="text-2xl">Potvrdi e-mail</h2>
        <p className="leading-relaxed break-words">
          Poslali smo ti link na <strong>{sentTo}</strong>.
        </p>
        <p className="leading-relaxed text-muted-foreground">
          {MEMBER_PCT}% počinje da važi čim klikneš na link. Ako mejla nema, pogledaj i neželjenu poštu.
        </p>
        {messages}
        <button type="button" disabled={busy} onClick={() => resend(sentTo)} className="btn-outline w-full">
          Pošalji link ponovo
        </button>
        <button
          type="button"
          onClick={() => {
            setSentTo(null);
            changeMode("login");
          }}
          className="w-full min-h-11 text-sm underline underline-offset-4"
        >
          E-mail je potvrđen, prijavi me
        </button>
      </div>
    );

  const signup = mode === "signup";
  return (
    <form onSubmit={submit} className="w-full max-w-md space-y-4">
      <div className="flex gap-2 border border-border rounded-sm p-1">
        {(["signup", "login"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => changeMode(m)}
            className={`flex-1 min-h-11 py-2 text-sm font-semibold rounded-sm transition-colors ${
              mode === m ? "bg-foreground text-background" : "text-muted-foreground"
            }`}
          >
            {m === "signup" ? "Napravi nalog" : "Prijavi se"}
          </button>
        ))}
      </div>

      <Field id="nalog-email" label="E-mail" type="email" autoComplete="email" value={email} onChange={setEmail} />
      <Field
        id="nalog-lozinka"
        label="Lozinka"
        type="password"
        autoComplete={signup ? "new-password" : "current-password"}
        minLength={signup ? MIN_PASSWORD : undefined}
        hint={signup ? `Najmanje ${MIN_PASSWORD} znakova.` : undefined}
        value={password}
        onChange={setPassword}
      />

      {signup && <Reminder checked={remind} onChange={setRemind} />}
      {messages}
      {unconfirmed && (
        <button type="button" disabled={busy} onClick={() => resend(email.trim())} className="btn-outline w-full">
          Pošalji link ponovo
        </button>
      )}

      <button type="submit" disabled={busy} className="btn-primary w-full">
        {busy ? "..." : signup ? "Napravi nalog" : "Prijavi se"}
      </button>

      {!signup && (
        <button
          type="button"
          disabled={busy}
          onClick={forgot}
          className="w-full min-h-11 text-sm text-muted-foreground hover:text-foreground underline underline-offset-4"
        >
          Zaboravljena lozinka
        </button>
      )}

      {googleEnabled && (
        <>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            <span className="flex-1 h-px bg-border" /> ili <span className="flex-1 h-px bg-border" />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={google}
            className="w-full min-h-11 flex items-center justify-center gap-3 border border-input bg-background hover:bg-secondary transition-colors rounded-sm px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
          >
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C33.9 6.1 29.2 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
              <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C33.9 6.1 29.2 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.1 0 9.8-2 13.3-5.2l-6.2-5.1c-2 1.5-4.5 2.4-7.1 2.4-5.2 0-9.6-3.3-11.2-8l-6.5 5C9.6 39.7 16.2 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.2 5.1C41.4 35.5 44 30.2 44 24c0-1.2-.1-2.4-.4-3.5z" />
            </svg>
            {signup ? "Napravi nalog preko Google-a" : "Prijavi se preko Google-a"}
          </button>
        </>
      )}

      <p className="text-sm text-muted-foreground">
        Kako čuvamo podatke piše u{" "}
        <Link to="/privatnost" className="underline underline-offset-4">politici privatnosti</Link>. Imaš butik?{" "}
        <Link to="/auth" className="underline underline-offset-4">Prijava za veleprodaju</Link>
      </p>
    </form>
  );
}

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("sr-Latn-RS", { day: "numeric", month: "numeric", year: "numeric" });

function discountText(member: Member | null, confirmed: boolean) {
  if (!confirmed)
    return { title: "Potvrdi e-mail", text: `${MEMBER_PCT}% počinje da važi čim klikneš na link iz mejla.` };
  if (!member) return { title: "Tvoj popust", text: "Proveravamo da li je dostupan." };
  if (!member.retail)
    return { title: "Nalog za veleprodaju", text: `Popust od ${MEMBER_PCT}% je za kupce i ne važi uz ovaj nalog.` };
  if (member.pct > 0)
    return {
      title: `Tvojih ${member.pct}% je spremno`,
      text: `Uračuna se samo u korpi, na jednu kupovinu. Sledećih ${MEMBER_CYCLE_DAYS} dana počinje ${day(member.renewsAt)}`,
    };
  return {
    title: `${MEMBER_PCT}% je iskorišćeno`,
    text: `Ponovo važi od ${day(member.renewsAt)}`,
  };
}

function Account({ user, nazad }: { user: User; nazad?: string }) {
  const { member } = useCart();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const confirmed = !!user.email_confirmed_at;
  const mailOn = user.user_metadata?.mail_20 === true;
  const wholesale = confirmed && member?.retail === false;
  const discount = discountText(member, confirmed);

  const run = async (action: () => Promise<string | null>) => {
    setMessage(null);
    setBusy(true);
    try {
      setMessage(await action());
    } catch {
      setMessage(NO_NETWORK);
    } finally {
      setBusy(false);
    }
  };
  // Kvadratić prati podatke naloga, pa se promeni tek kad je izbor zaista sačuvan.
  const setMail = (on: boolean) =>
    void run(async () => {
      const { error } = await supabase.auth.updateUser({ data: mailChoice(on) });
      if (error) return "Izbor nije sačuvan. Probaj ponovo.";
      return on ? "Podsetnik je uključen." : "Podsetnik je isključen.";
    });

  return (
    <div className="w-full max-w-md space-y-5">
      <div>
        <h2 className="text-2xl">Moj nalog</h2>
        <p className="mt-1 text-muted-foreground break-words">{user.email}</p>
      </div>

      <div className="border border-border rounded-lg p-4">
        <div className="text-lg font-semibold">{discount.title}</div>
        <p className="mt-1 leading-relaxed">{discount.text}</p>
        {!confirmed && user.email && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run(() => resendConfirmation(user.email!, nazad))}
            className="btn-outline mt-3 w-full"
          >
            Pošalji link ponovo
          </button>
        )}
      </div>

      {(!wholesale || mailOn) && <Reminder checked={mailOn} disabled={busy} onChange={setMail} />}
      <p aria-live="polite" className="text-sm empty:hidden">{message}</p>

      <div className="grid gap-3">
        <a href={nazad ?? "/katalog"} className="btn-primary w-full">Nastavi kupovinu</a>
        <Link to="/moje-porudzbine" className="btn-outline w-full">Moje porudžbine</Link>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const { error } = await supabase.auth.signOut();
              return error ? NO_NETWORK : null;
            })
          }
          className="min-h-11 text-sm text-muted-foreground hover:text-foreground underline underline-offset-4"
        >
          Odjavi se
        </button>
      </div>
    </div>
  );
}

function Reminder({ checked, disabled, onChange }: {
  checked: boolean; disabled?: boolean; onChange: (on: boolean) => void;
}) {
  return (
    <div>
      <label className="flex items-start gap-3 min-h-11 py-2 text-base text-foreground cursor-pointer">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-describedby="podsetnik-opis"
          onChange={(e) => onChange(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-foreground"
        />
        <span>Podseti me mejlom kad mi se {MEMBER_PCT}% obnovi</span>
      </label>
      <p id="podsetnik-opis" className="pl-8 text-sm text-muted-foreground">
        Jedan mejl na svakih {MEMBER_CYCLE_DAYS} dana. Odjaviš se jednim klikom u mejlu, a {MEMBER_PCT}% važi i
        bez ovoga.
      </p>
    </div>
  );
}

function Field({ id, label, type, autoComplete, value, onChange, minLength, hint }: {
  id: string; label: string; type: string; autoComplete: string; value: string;
  onChange: (v: string) => void; minLength?: number; hint?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <input
        id={id}
        name={id}
        type={type}
        required
        autoComplete={autoComplete}
        minLength={minLength}
        aria-describedby={hint ? `${id}-opis` : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1.5 w-full border border-input bg-background rounded-sm px-3 py-2.5 text-base focus:outline-none focus:border-foreground"
      />
      {hint && <p id={`${id}-opis`} className="mt-1 text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}
