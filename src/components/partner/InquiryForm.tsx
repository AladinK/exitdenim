import { useEffect, useRef, useState, type FormEvent, type InputHTMLAttributes } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { BRAND } from "@/lib/brand";
import { prettyPhone } from "@/lib/cart-helpers";
import { phoneHref, viberHref, whatsappHref } from "@/lib/contact";
import { sendPartnerInquiry } from "@/lib/partner.functions";
import {
  INQUIRY_FIELDS,
  checkInquiry,
  inquiryMessage,
  type Inquiry,
  type InquiryField,
} from "./inquiry";

const FAILED = {
  limit: "Sa ove mreže je stiglo previše upita. Podaci su ostali u poljima. Pošaljite ih porukom.",
  down: "Upit nije poslat. Podaci su ostali u poljima. Pokušajte ponovo ili ih pošaljite porukom.",
};

function newId(): string {
  // randomUUID ne postoji u starijim pregledačima.
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-");
}

export function InquiryForm() {
  const send = useServerFn(sendPartnerInquiry);
  const [ready, setReady] = useState(false);
  const [sending, setSending] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<InquiryField, string>>>({});
  const [failed, setFailed] = useState<{ reason: keyof typeof FAILED; message: string } | null>(
    null,
  );
  const [sent, setSent] = useState<Inquiry | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const busy = useRef(false);
  // Isti podaci poslati ponovo nose isti ključ; izmenjeni podaci su nov upit.
  const attempt = useRef<{ id: string; key: string } | null>(null);

  // Dok se strana ne pokrene, dugme čeka: inače bi pregledač sam poslao obrazac.
  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (!sent) return;
    doneRef.current?.focus({ preventScroll: true });
    doneRef.current?.scrollIntoView({ block: "center" });
  }, [sent]);

  const input = (name: InquiryField) =>
    formRef.current?.elements.namedItem(name) as HTMLInputElement | null;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy.current) return;
    setFailed(null);
    // Čita se iz samih polja, pa važi i ono što je upisano pre nego što se strana pokrenula.
    const values = Object.fromEntries(
      INQUIRY_FIELDS.map((f) => [f, input(f)?.value ?? ""]),
    ) as Record<InquiryField, string>;
    const checked = checkInquiry(values);
    setErrors(checked.errors ?? {});
    if (!checked.data) {
      input(INQUIRY_FIELDS.find((f) => checked.errors[f])!)?.focus();
      return;
    }

    busy.current = true;
    setSending(true);
    const key = JSON.stringify(checked.data);
    if (attempt.current?.key !== key) attempt.current = { id: newId(), key };
    let result: Awaited<ReturnType<typeof send>>;
    try {
      result = await send({ data: { ...checked.data, id: attempt.current.id } });
    } catch {
      result = { ok: false, reason: "down" };
    }
    busy.current = false;
    setSending(false);
    if (result?.ok) {
      setSent(checked.data);
      track("generate_lead", { lead_type: "veleprodaja" });
    } else {
      setFailed({ reason: result?.reason ?? "down", message: inquiryMessage(checked.data) });
    }
  };

  const field = (name: InquiryField) => ({
    name,
    error: errors[name],
    onInput: () => errors[name] && setErrors((all) => ({ ...all, [name]: undefined })),
  });

  if (sent) {
    return (
      <div className="partner-card" role="status">
        <h2 ref={doneRef} tabIndex={-1}>
          Upit je primljen
        </h2>
        <p>
          Zvaćemo vas na <strong>{sent.phone}</strong> da se dogovorimo o modelima, bojama i
          brojevima za {sent.boutique}, {sent.city}.
        </p>
        <p>Ako ste pogrešili broj ili želite nešto da dodate, pišite nam.</p>
        <Messages message={inquiryMessage(sent)} />
      </div>
    );
  }

  return (
    <div className="partner-card">
      <h2>Pošaljite upit</h2>
      <p>Nalog vam nije potreban.</p>
      <form ref={formRef} method="post" onSubmit={onSubmit} noValidate aria-busy={sending}>
        <Field
          {...field("boutique")}
          label="Naziv butika"
          autoComplete="organization"
          enterKeyHint="next"
          maxLength={120}
        />
        <Field
          {...field("city")}
          label="Grad u kom je radnja"
          autoComplete="address-level2"
          enterKeyHint="next"
          maxLength={80}
        />
        <Field
          {...field("phone")}
          label="Telefon"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint="send"
          maxLength={40}
          onBlur={(e) => {
            e.target.value = prettyPhone(e.target.value);
          }}
        />
        {failed && (
          <div className="partner-failed" role="alert">
            <p>{FAILED[failed.reason]}</p>
            <a href={whatsappHref(failed.message)} target="_blank" rel="noreferrer">
              Pošalji ove podatke na WhatsApp
            </a>
          </div>
        )}
        <Button type="submit" disabled={!ready || sending} data-sending={sending || undefined}>
          {sending && <Loader2 className="animate-spin" aria-hidden="true" />}
          {sending ? "Šaljemo upit" : "Pošalji upit"}
        </Button>
        <p className="partner-small">
          Podatke koristimo samo da vam se javimo o saradnji. <Link to="/privatnost">Privatnost</Link>
        </p>
      </form>
      <div className="partner-direct">
        <p>
          Možete i da nam pišete ili pozovete <a href={phoneHref}>{BRAND.phoneLabel}</a>
        </p>
        <Messages message={inquiryMessage()} />
      </div>
    </div>
  );
}

function Messages({ message }: { message: string }) {
  return (
    <div className="partner-messages">
      <Button asChild variant="outline">
        <a href={whatsappHref(message)} target="_blank" rel="noreferrer">
          WhatsApp
        </a>
      </Button>
      <Button asChild variant="outline">
        <a href={viberHref}>Viber</a>
      </Button>
    </div>
  );
}

function Field({
  label,
  name,
  error,
  ...props
}: { label: string; name: InquiryField; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = `partner-${name}`;
  return (
    <div className="exit-field" data-invalid={error ? true : undefined}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        className="exit-input"
        aria-required
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...props}
      />
      {error && (
        <p id={`${id}-error`} className="exit-field-error">
          {error}
        </p>
      )}
    </div>
  );
}
