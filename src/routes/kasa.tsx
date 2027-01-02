import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { Check, ChevronDown, Loader2, Plus, RefreshCcw } from "lucide-react";
import { Layout } from "@/components/Layout";
import { useCart, type CartItem } from "@/hooks/useCart";
import { useCartCatalog } from "@/hooks/useCartCatalog";
import { useInView } from "@/hooks/useInView";
import { createCustomerOrder } from "@/lib/customer-orders.functions";
import { useAuth } from "@/hooks/useAuth";
import { ecommerce } from "@/lib/analytics";
import { reportPurchaseConversion } from "@/lib/google-ads";
import { productsQuery } from "@/lib/product-queries";
import { orderMessage, phoneHref, whatsappHref } from "@/lib/contact";
import { BRAND, SIZE_EXCHANGE } from "@/lib/brand";
import {
  deliveryWindow,
  din,
  isValidPhone,
  itemsLabel,
  lineKey,
  prettyPhone,
  type LineInfo,
} from "@/lib/cart-helpers";
import { CartTotals, CheckoutSteps, DeliveryRoute, HelpLine } from "@/components/CartPerks";
import { CartThumb } from "@/components/CartLine";

const CheckoutHelp = lazy(() => import("@/components/CheckoutHelp"));

export const Route = createFileRoute("/kasa")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Kasa — EXIT Denim" },
      {
        property: "og:description",
        content: "Završite narudžbinu. Plaćanje pouzećem, brza dostava.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },

      { title: "Kasa — EXIT Denim" },
      { name: "description", content: "Završite narudžbinu. Plaćanje pouzećem, brza dostava." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CheckoutPage,
});

const schema = z.object({
  name: z.string().trim().min(2, "Upišite ime i prezime").max(120),
  phone: z
    .string()
    .trim()
    .min(1, "Upišite broj telefona")
    .max(40)
    .refine(isValidPhone, "Proverite broj, na primer 064 123 4567"),
  email: z
    .string()
    .trim()
    .max(255)
    .refine(
      (v) => v === "" || z.string().email().safeParse(v).success,
      "Proverite email ili ostavite polje prazno",
    ),
  address: z.string().trim().min(3, "Upišite ulicu i broj").max(200),
  city: z.string().trim().min(2, "Upišite grad ili mesto").max(80),
  postal: z.string().trim().max(12),
  country: z.string().trim().min(2, "Upišite državu").max(80),
  note: z.string().trim().max(500).optional(),
});
type Form = z.infer<typeof schema>;
type FieldKey = Exclude<keyof Form, "note">;
/** Redosled polja na stranici: prva greška u ovom redu dobija fokus. */
const FIELD_ORDER: FieldKey[] = ["name", "phone", "email", "address", "city", "postal", "country"];

const SAVED_KEY = "exit_checkout_v1";
/** Kupac je isključio pamćenje podataka na ovom uređaju. */
const NO_SAVE_KEY = "exit_checkout_nosave";
type Saved = Pick<Form, FieldKey> & { note?: string };

function readSaved(): Saved | null {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && typeof s === "object" ? (s as Saved) : null;
  } catch {
    return null;
  }
}

const TRY_KEY = "exit_checkout_try";
const TRY_TTL_MS = 2 * 3600_000;
/** Otisak korpe i dostave: samo broj, bez ličnih podataka. */
function printOf(items: CartItem[], delivery: string): string {
  const source = items.map((i) => `${i.productId}:${i.size}:${i.quantity}`).join("|") + delivery;
  let hash = 5381;
  for (let i = 0; i < source.length; i++) hash = ((hash * 33) ^ source.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}
/**
 * Zabeleži slanje i javi da li je ista porudžbina već slata, a potvrda nije stigla (prekinuta veza,
 * zatvoren pregledač). Server tada vraća već upisanu porudžbinu umesto da upiše drugu.
 */
function markTry(print: string): boolean {
  try {
    const last = JSON.parse(localStorage.getItem(TRY_KEY) || "null");
    localStorage.setItem(TRY_KEY, JSON.stringify({ print, at: Date.now() }));
    return last?.print === print && Date.now() - Number(last.at) < TRY_TTL_MS;
  } catch {
    return false;
  }
}
function clearTry() {
  try {
    localStorage.removeItem(TRY_KEY);
  } catch {
    /* pregledač bez skladišta */
  }
}

// prettier-ignore
const POSTAL: Record<string, string> = {
  beograd: "11000", "novi sad": "21000", nis: "18000", kragujevac: "34000", subotica: "24000",
  zrenjanin: "23000", pancevo: "26000", cacak: "32000", "novi pazar": "36300", kraljevo: "36000",
  smederevo: "11300", leskovac: "16000", valjevo: "14000", krusevac: "37000", vranje: "17500",
  sabac: "15000", uzice: "31000", sombor: "25000", pozarevac: "12000", pirot: "18300",
  zajecar: "19000", kikinda: "23300", "sremska mitrovica": "22000", jagodina: "35000", vrsac: "26300",
  bor: "19210", prokuplje: "18400", loznica: "15300", "backa palanka": "21400", indjija: "22320",
  ruma: "22400", "stara pazova": "22300", paracin: "35250", cuprija: "35230", arandjelovac: "34300",
  "gornji milanovac": "32300", negotin: "19300", becej: "21220", vrbas: "21460", aleksinac: "18220",
  sjenica: "36310", tutin: "36320", prijepolje: "31300", priboj: "31330", "nova varos": "31320",
  ivanjica: "32250", raska: "36350", "vrnjacka banja": "36210", trstenik: "37240", obrenovac: "11500",
  lazarevac: "11550", mladenovac: "11400", zemun: "11080", "novi beograd": "11070", kula: "25230",
  apatin: "25260", senta: "24400", kanjiza: "24420", "smederevska palanka": "11420", velika_plana: "11320",
  "velika plana": "11320", svilajnac: "35210", despotovac: "35213", knjazevac: "19350", surdulica: "17530",
  bujanovac: "17520", presevo: "17523", "bela crkva": "26340", kovin: "26220", sid: "22240",
  temerin: "21235", futog: "21410", "petrovaradin": "21131", "sremski karlovci": "21205", lebane: "16230",
  vlasotince: "16210", topola: "34310", kosjeric: "31260", bajina_basta: "31250", "bajina basta": "31250",
  zlatibor: "31315", cajetina: "31310", lucani: "32240", ljig: "14240", ub: "14210", lajkovac: "14224",
};
const norm = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ");
function postalFor(city: string): string | undefined {
  return POSTAL[norm(city)];
}

/**
 * Kasa (vlasnik, 8.12.2026: korpa i kasa ne smeju da plaše novog kupca). Jedna kolona na telefonu:
 * šta poručuje (sažeto, otvara se), kontakt, adresa, kako stiže i kako se plaća, pa pregled sa
 * jednim dugmetom. Dugme i rečenica iznad njega jasno kažu da porudžbina znači plaćanje kuriru
 * (Zakon o zaštiti potrošača, „Sl. glasnik RS“ 35/2026, čl. 32), a kupac neposredno pre slanja
 * vidi modele, veličine, količine i ukupan iznos.
 */
function CheckoutPage() {
  const { items, ready, count, total, shipping, promo, clear, clearPromo, refreshMember } =
    useCart();
  const { info, blocking } = useCartCatalog(true);
  const { user } = useAuth();
  const navigate = useNavigate();
  const submit = useServerFn(createCustomerOrder);

  const [form, setForm] = useState<Form>({
    name: "",
    phone: "",
    email: user?.email ?? "",
    address: "",
    city: "",
    postal: "",
    country: "Srbija",
    note: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  // Tehnički neuspeh upisa (ne greška kupca): nudi se slanje iste porudžbine porukom.
  const [orderFailed, setOrderFailed] = useState(false);
  // Koliko puta obrazac nije prošao proveru (CheckoutHelp tada nudi pomoć).
  const [fails, setFails] = useState(0);
  const [remember, setRemember] = useState(true);
  const [eta, setEta] = useState<string | null>(null);
  const [countryOpen, setCountryOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  // Dok kupac kuca, lepljivo dugme se skloni: ne pokriva polja i ne skače iznad tastature.
  const [typing, setTyping] = useState(false);
  const typingTimer = useRef<number | undefined>(undefined);
  const refs = useRef<Partial<Record<FieldKey, HTMLInputElement | null>>>({});
  const restored = useRef(false);
  const started = useRef(false);
  const sending = useRef(false);
  const queryClient = useQueryClient();
  const submitRef = useRef<HTMLDivElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const submitVisible = useInView(submitRef, items.length > 0);

  // Podaci sa prošle kupovine (samo na ovom uređaju) popunjavaju prazna polja.
  useEffect(() => {
    setEta(deliveryWindow());
    try {
      if (localStorage.getItem(NO_SAVE_KEY) === "1") setRemember(false);
    } catch {
      /* pregledač bez skladišta (privatni režim): radi i bez pamćenja */
    }
    const saved = readSaved();
    if (saved) {
      setForm((f) => {
        const next = { ...f };
        for (const k of FIELD_ORDER) {
          const v = saved[k];
          if (typeof v === "string" && v && (!f[k] || (k === "country" && f[k] === "Srbija")))
            next[k] = v;
        }
        if (typeof saved.note === "string" && saved.note && !f.note) next.note = saved.note;
        return next;
      });
      if (saved.country && norm(saved.country) !== "srbija") setCountryOpen(true);
    }
    restored.current = true;
  }, []);

  useEffect(() => {
    if (user?.email && !form.email) setForm((f) => ({ ...f, email: user.email! }));
  }, [user]); // eslint-disable-line

  // Upisano se čuva dok kupac kuca, pa se ne gubi ako zatvori karticu ili ode po broj.
  useEffect(() => {
    if (!restored.current) return;
    const t = setTimeout(() => {
      try {
        if (remember) {
          const saved: Saved = {
            name: form.name,
            phone: form.phone,
            email: form.email,
            address: form.address,
            city: form.city,
            postal: form.postal,
            country: form.country,
            note: form.note,
          };
          localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
        } else {
          localStorage.removeItem(SAVED_KEY);
        }
      } catch {
        /* pregledač bez skladišta (privatni režim): radi i bez pamćenja */
      }
    }, 400);
    return () => clearTimeout(t);
  }, [form, remember]);

  useEffect(() => {
    // Čeka se da korpa bude pročitana iz pregledača: inače osvežavanje kase (ili povratak
    // na karticu koju je telefon ugasio) vraća kupca u korpu i briše mu upisane podatke.
    if (ready && items.length === 0 && !submitting) {
      navigate({ to: "/korpa" });
    }
  }, [ready, items.length, submitting]); // eslint-disable-line

  const gaItems = () =>
    items.map((i) => ({
      item_id: i.sku,
      item_name: i.name,
      item_variant: i.size,
      price: i.unitPrice,
      quantity: i.quantity,
    }));

  useEffect(() => {
    if (ready && items.length > 0) ecommerce.beginCheckout(gaItems(), total);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  // Greška pri slanju se vidi odmah, i na telefonu gde je dugme na dnu ekrana.
  useEffect(() => {
    if (serverError) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [serverError]);

  const markStarted = () => {
    if (started.current) return;
    started.current = true;
    ecommerce.checkoutForm(total);
  };

  const set = (k: keyof Form, v: string) => {
    markStarted();
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validateField = (k: FieldKey, value: string = form[k]) => {
    const r = schema.shape[k].safeParse(value);
    setErrors((e) => ({ ...e, [k]: r.success ? undefined : r.error.issues[0]?.message }));
  };

  const onCity = (v: string) => {
    markStarted();
    setForm((f) => {
      const code = postalFor(v);
      const prevAuto = postalFor(f.city);
      const keep = f.postal && f.postal !== prevAuto;
      return {
        ...f,
        city: v,
        postal: keep ? f.postal : (code ?? (f.postal === prevAuto ? "" : f.postal)),
      };
    });
    if (errors.city) setErrors((e) => ({ ...e, city: undefined }));
  };

  const focusFirstError = (fe: Partial<Record<keyof Form, string>>) => {
    const first = FIELD_ORDER.find((k) => fe[k]);
    if (first === "country") setCountryOpen(true);
    window.setTimeout(() => {
      const el = first ? refs.current[first] : null;
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus({ preventScroll: true });
    }, 0);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending.current) return;
    setServerError(null);
    setOrderFailed(false);
    if (blocking) {
      ecommerce.checkoutError("rasprodato u korpi", total);
      setServerError(
        "U korpi je veličina koje više nema. Promenite je ili uklonite model u korpi, pa pošaljite porudžbinu.",
      );
      return;
    }
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const fe: Partial<Record<keyof Form, string>> = {};
      parsed.error.issues.forEach((iss) => {
        const k = iss.path[0] as keyof Form | undefined;
        if (k && !fe[k]) fe[k] = iss.message;
      });
      setErrors(fe);
      setFails((n) => n + 1);
      ecommerce.checkoutError(`polja: ${Object.keys(fe).join(", ")}`, total);
      setTouched(Object.fromEntries(FIELD_ORDER.map((k) => [k, true])));
      focusFirstError(fe);
      return;
    }
    setErrors({});
    ecommerce.addShippingInfo(gaItems(), total);
    ecommerce.addPaymentInfo(gaItems(), total);
    sending.current = true;
    setSubmitting(true);
    const again = markTry(
      printOf(
        items,
        [parsed.data.phone, parsed.data.address, parsed.data.city, parsed.data.name].join("|"),
      ),
    );
    const email = parsed.data.email;
    try {
      const res = await submit({
        data: {
          items: items.map((i) => ({ productId: i.productId, size: i.size, quantity: i.quantity })),
          contact: { email, name: parsed.data.name, phone: parsed.data.phone },
          shipping: {
            address: parsed.data.address,
            city: parsed.data.city,
            postal: parsed.data.postal,
            country: parsed.data.country,
          },
          note: parsed.data.note || null,
          // Server bira veći popust (paket EXIT DUO / EXIT TRIO, točak sreće ili 20% uz nalog), isto kao korpa.
          promo: promo ? { code: promo.code, pct: promo.pct } : null,
          // Iznos koji kupac vidi na dugmetu i u zbiru; server ne naplaćuje više od toga.
          shownTotal: total,
          retry: again,
        },
      });
      ecommerce.purchase(res.orderNumber, gaItems(), res.total ?? total, shipping);
      void reportPurchaseConversion(res.orderNumber, res.total ?? total);
      // Stranica potvrde čita porudžbinu sa ovim podacima; email i telefon ne idu u adresu stranice.
      try {
        sessionStorage.setItem(
          "exit_last_order",
          JSON.stringify({ number: res.orderNumber, email, phone: parsed.data.phone }),
        );
      } catch {
        /* pregledač bez skladišta (privatni režim): radi i bez pamćenja */
      }
      clearTry();
      clear();
      clearPromo();
      navigate({ to: "/porudzbina/$number", params: { number: res.orderNumber } });
    } catch (err: unknown) {
      const raw = (err as { message?: unknown } | null)?.message;
      const message = typeof raw === "string" ? raw : "";
      // Poruke o artiklu i podacima su namenjene kupcu; tehničke greške se ne prikazuju doslovno.
      const forCustomer = /^(Veličina|Artikal|Telefon|Email|Iznos|Popust)/.test(message);
      setServerError(
        forCustomer
          ? message
          : "Nismo dobili potvrdu da je porudžbina stigla. Vaši podaci su sačuvani. Pošaljite ponovo: ako je prva već upisana, druga se neće napraviti.",
      );
      ecommerce.checkoutError(forCustomer ? message.split(" ")[0] : "upis nije uspeo", total);
      setOrderFailed(!forCustomer);
      // Server je odbio porudžbinu, pa ništa nije upisano; stanje i cene se čitaju ponovo.
      if (forCustomer) {
        clearTry();
        void queryClient.invalidateQueries({ queryKey: productsQuery().queryKey });
        // Popust uz nalog je možda iskorišćen u drugoj kartici: zbir odmah pokazuje novi iznos.
        refreshMember();
      }
      sending.current = false;
      setSubmitting(false);
    }
  };

  // Dok se korpa ne pročita iz pregledača (i u HTML-u sa servera) vidi se gde je kupac.
  if (!ready)
    return (
      <Layout footer="compact">
        <section className="exit-checkout container-x" aria-busy="true">
          <CheckoutSteps current={2} />
          <header className="exit-checkout-head">
            <h1>Podaci za dostavu</h1>
            <p>Bez naloga i bez kartice. Plaćate kuriru kad stigne paket.</p>
          </header>
          <div className="min-h-[60vh]" />
        </section>
      </Layout>
    );
  if (items.length === 0) return null;

  // Enter u polju vodi na sledeće polje. Porudžbina se šalje samo dugmetom, pored koga piše iznos.
  const onEnter = (e: React.KeyboardEvent) => {
    const el = e.target;
    if (e.key !== "Enter" || !(el instanceof HTMLInputElement) || el.type === "checkbox") return;
    e.preventDefault();
    const next = FIELD_ORDER.slice(FIELD_ORDER.indexOf(el.name as FieldKey) + 1)
      .map((k) => refs.current[k])
      .find((f) => f && f.offsetParent !== null);
    if (next) next.focus();
    else el.blur();
  };

  const fieldProps = (k: FieldKey) => ({
    name: k,
    value: form[k],
    error: errors[k],
    valid:
      !!touched[k] &&
      !errors[k] &&
      form[k].trim() !== "" &&
      schema.shape[k].safeParse(form[k]).success,
    inputRef: (el: HTMLInputElement | null) => {
      refs.current[k] = el;
    },
    onBlur: () => {
      let value = form[k];
      if (k === "phone") {
        value = prettyPhone(value);
        if (value !== form.phone) setForm((f) => ({ ...f, phone: value }));
      }
      if (value.trim()) {
        setTouched((t) => ({ ...t, [k]: true }));
        validateField(k, value);
      }
    },
  });

  // Ista porudžbina kao poruka: kad upis ne uspe i kad je kupcu lakše da piše ili pozove.
  const byMessage = orderMessage(
    items.map((i) => ({
      name: i.name,
      sku: i.sku,
      size: i.size,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
    })),
    total,
    {
      name: form.name,
      phone: form.phone,
      address: form.address,
      city: form.city,
      postal: form.postal,
      note: form.note,
    },
  );

  const payLabel = "Poruči — plaćam pouzećem";
  const isField = (el: EventTarget) =>
    el instanceof HTMLElement &&
    /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) &&
    (el as HTMLInputElement).type !== "checkbox";
  const onFocusIn = (e: React.FocusEvent) => {
    if (!isField(e.target)) return;
    window.clearTimeout(typingTimer.current);
    setTyping(true);
  };
  const onFocusOut = (e: React.FocusEvent) => {
    if (!isField(e.target)) return;
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => setTyping(false), 150);
  };

  return (
    <Layout footer="compact">
      <section className="exit-checkout container-x">
        <CheckoutSteps current={2} />
        <header className="exit-checkout-head">
          <h1>Podaci za dostavu</h1>
          <p>Bez naloga i bez kartice. Plaćate kuriru kad stigne paket.</p>
        </header>

        <form
          id="kasa-form"
          onSubmit={onSubmit}
          onKeyDown={onEnter}
          onFocus={onFocusIn}
          onBlur={onFocusOut}
          noValidate
          className="exit-checkout-grid"
        >
          {/* Telefon: šta se poručuje, sažeto; dodir otvara stavke i zbir. */}
          <div className="exit-co-mobile-summary lg:hidden">
            <button
              type="button"
              className="exit-co-summary-toggle"
              aria-expanded={summaryOpen}
              aria-controls="kasa-stavke"
              onClick={() => setSummaryOpen((o) => !o)}
            >
              <span className="exit-co-thumbs" aria-hidden="true">
                {items.slice(0, 3).map((it) => (
                  <span key={lineKey(it)}>
                    <CartThumb src={it.image} sizes="40px" />
                  </span>
                ))}
              </span>
              <span className="exit-co-summary-label">
                <b>Vaša porudžbina</b>
                <span>
                  {itemsLabel(count)} · {summaryOpen ? "sakrij" : "prikaži"}
                </span>
              </span>
              <span className="exit-co-summary-total">{din(total)}</span>
              <ChevronDown aria-hidden="true" data-open={summaryOpen || undefined} />
            </button>
            {summaryOpen && (
              <div id="kasa-stavke" className="exit-co-summary-body">
                <SummaryLines items={items} info={info} />
                <CartTotals detailed showCode={false} />
                <Link to="/korpa" className="exit-text-link mt-3">
                  Izmeni korpu
                </Link>
              </div>
            )}
          </div>

          <div className="exit-co-form">
            <section aria-labelledby="kasa-kontakt" className="exit-co-section">
              <div className="exit-co-section-head">
                <h2 id="kasa-kontakt">Kontakt</h2>
              </div>
              <Field
                label="Ime i prezime"
                {...fieldProps("name")}
                onChange={(v) => set("name", v)}
                autoComplete="name"
              />
              <Field
                label="Telefon"
                hint="Za isporuku i pitanja o porudžbini"
                {...fieldProps("phone")}
                onChange={(v) => set("phone", v)}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="064 123 4567"
              />
              <Field
                label="Email"
                optional
                hint="Šaljemo potvrdu i javljamo kad paket krene"
                {...fieldProps("email")}
                onChange={(v) => set("email", v)}
                type="email"
                inputMode="email"
                autoComplete="email"
              />
            </section>

            <section aria-labelledby="kasa-adresa" className="exit-co-section">
              <div className="exit-co-section-head">
                <h2 id="kasa-adresa">Adresa za dostavu</h2>
              </div>
              <Field
                label="Ulica i broj"
                {...fieldProps("address")}
                onChange={(v) => set("address", v)}
                autoComplete="street-address"
                placeholder="npr. Njegoševa 12, stan 4"
                hint={
                  touched.address &&
                  form.address.trim().length > 2 &&
                  !/\d|\bbb\b/i.test(form.address)
                    ? "Fali broj? Dodajte ga ili upišite „bb“, da vas kurir lakše nađe."
                    : undefined
                }
              />
              <div className="exit-co-row">
                <Field
                  label="Grad ili mesto"
                  {...fieldProps("city")}
                  onChange={onCity}
                  autoComplete="address-level2"
                />
                <Field
                  label="Poštanski broj"
                  required={false}
                  {...fieldProps("postal")}
                  onChange={(v) => set("postal", v)}
                  inputMode="numeric"
                  autoComplete="postal-code"
                />
              </div>
              {countryOpen ? (
                <Field
                  label="Država"
                  {...fieldProps("country")}
                  onChange={(v) => set("country", v)}
                  autoComplete="country-name"
                />
              ) : (
                <p className="exit-co-country">
                  Država: {form.country}
                  <button type="button" onClick={() => setCountryOpen(true)}>
                    Promeni
                  </button>
                </p>
              )}
              {noteOpen ? (
                <div className="exit-field">
                  <label htmlFor="note">
                    Napomena za kurira <span className="exit-field-optional">(nije obavezno)</span>
                  </label>
                  <textarea
                    id="note"
                    value={form.note}
                    onChange={(e) => set("note", e.target.value)}
                    rows={3}
                    maxLength={500}
                    className="exit-input exit-textarea"
                    placeholder="Sprat, interfon, kada ste kod kuće…"
                    autoFocus
                  />
                </div>
              ) : (
                <button
                  type="button"
                  className="exit-co-add-note"
                  onClick={() => setNoteOpen(true)}
                >
                  <Plus aria-hidden="true" /> Napomena za kurira
                </button>
              )}
              <label className="exit-co-remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => {
                    setRemember(e.target.checked);
                    try {
                      if (e.target.checked) localStorage.removeItem(NO_SAVE_KEY);
                      else localStorage.setItem(NO_SAVE_KEY, "1");
                    } catch {
                      /* pregledač bez skladišta (privatni režim): radi i bez pamćenja */
                    }
                  }}
                />
                <span>Zapamti moje podatke na ovom uređaju</span>
              </label>
            </section>

            <section aria-labelledby="kasa-placanje" className="exit-co-section">
              <div className="exit-co-section-head">
                <h2 id="kasa-placanje">Dostava i plaćanje</h2>
              </div>
              <DeliveryRoute eta={eta} />
              <p className="exit-co-exchange">
                <RefreshCcw aria-hidden="true" />
                Veličina ne odgovara? Zamena je besplatna {SIZE_EXCHANGE.days} dana.
              </p>
            </section>
          </div>

          <aside className="exit-co-aside" aria-label="Pregled porudžbine">
            <div className="exit-co-summary hidden lg:block">
              <div className="exit-co-summary-head">
                <h2>Vaša porudžbina</h2>
                <Link to="/korpa" className="exit-text-link">
                  Izmeni
                </Link>
              </div>
              <SummaryLines items={items} info={info} />
            </div>

            <div className="exit-co-review">
              <h2 className="exit-co-review-title lg:hidden">Pregled porudžbine</h2>
              <ul className="exit-co-review-lines lg:hidden">
                {items.map((it) => (
                  <li key={lineKey(it)}>
                    <span>
                      {it.quantity} × {it.name}, veličina {it.size}
                    </span>
                    <span className="tabular-nums">{din(it.unitPrice * it.quantity)}</span>
                  </li>
                ))}
              </ul>
              <CartTotals detailed showCode={false} />
              {blocking && (
                <p role="alert" className="exit-cart-problem mt-4">
                  Promenite veličinu ili uklonite označeni model u{" "}
                  <Link to="/korpa" className="underline">
                    korpi
                  </Link>
                  .
                </p>
              )}
              {serverError && (
                <div ref={errorRef} role="alert" className="exit-co-error">
                  {serverError}
                  {!orderFailed && (
                    <Link to="/korpa" className="mt-2 block underline underline-offset-4">
                      Otvori korpu
                    </Link>
                  )}
                </div>
              )}
              {orderFailed && (
                <div className="exit-co-fallback">
                  <p className="font-medium">Pošaljite porudžbinu porukom</p>
                  <p>
                    Poruka je već popunjena modelima i vašim podacima. Potvrdićemo je čim je vidimo.
                  </p>
                  <div className="exit-co-fallback-actions">
                    <a
                      className="btn-primary"
                      href={whatsappHref(byMessage)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Pošalji na WhatsApp
                    </a>
                    <a className="btn-outline" href={phoneHref}>
                      {BRAND.phoneLabel}
                    </a>
                  </div>
                </div>
              )}
              <p className="exit-co-pay-note">
                Plaćate <b>{din(total)}</b> kuriru kad preuzmete paket.
              </p>
              <div ref={submitRef}>
                <button
                  type="submit"
                  disabled={submitting || blocking}
                  className="exit-cta"
                  aria-busy={submitting || undefined}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="exit-spin" aria-hidden="true" /> Šaljemo porudžbinu…
                    </>
                  ) : (
                    payLabel
                  )}
                </button>
              </div>
              <p className="exit-co-legal">
                Slanjem porudžbine prihvatate <Link to="/uslovi-kupovine">uslove kupovine</Link>.
              </p>
              <HelpLine label="Pitanja" className="mt-4" />
            </div>
          </aside>

          {/* Telefon: dugme ostaje pri ruci dok se popunjava obrazac, a skloni se kad se vidi pravo. */}
          <div
            className="exit-sticky-cta lg:hidden"
            data-show={(!submitVisible && !typing) || undefined}
            aria-hidden={submitVisible || typing}
          >
            <div className="exit-sticky-total">
              <span>Ukupno</span>
              <b>{din(total)}</b>
            </div>
            <button
              type="submit"
              disabled={submitting || blocking}
              className="exit-cta"
              tabIndex={submitVisible || typing ? -1 : undefined}
            >
              {submitting ? "Šaljemo…" : payLabel}
            </button>
          </div>
        </form>
      </section>
      <Suspense fallback={null}>
        <CheckoutHelp
          message={byMessage}
          fails={fails}
          paused={submitting || orderFailed || blocking}
        />
      </Suspense>
    </Layout>
  );
}

/** Stavke porudžbine u kasi: fotografija, naziv, veličina i količina, iznos. */
function SummaryLines({ items, info }: { items: CartItem[]; info: Map<string, LineInfo | null> }) {
  return (
    <ul className="exit-co-lines">
      {items.map((it) => {
        const status = info.get(lineKey(it))?.status;
        return (
          <li key={lineKey(it)}>
            <span className="exit-co-line-photo">
              <CartThumb src={it.image} sizes="56px" />
              {it.quantity > 1 && <span className="exit-co-line-qty">{it.quantity}</span>}
            </span>
            <span className="exit-co-line-text">
              <span className="exit-co-line-name">{it.name}</span>
              <span className="exit-co-line-meta">
                Veličina {it.size} · {it.quantity} kom
              </span>
              {status === "soldOut" && (
                <span className="exit-co-line-problem">Veličina je rasprodata</span>
              )}
              {status === "unavailable" && (
                <span className="exit-co-line-problem">Model više nije u ponudi</span>
              )}
            </span>
            <span className="exit-co-line-price">{din(it.unitPrice * it.quantity)}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Field({
  label,
  optional,
  required = !optional,
  hint,
  name,
  value,
  onChange,
  onBlur,
  error,
  valid,
  type = "text",
  autoComplete,
  inputMode,
  placeholder,
  inputRef,
}: {
  label: string;
  /** Pored naziva piše „(nije obavezno)“. */
  optional?: boolean;
  required?: boolean;
  hint?: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  error?: string;
  valid?: boolean;
  type?: string;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  placeholder?: string;
  inputRef?: (el: HTMLInputElement | null) => void;
}) {
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;
  const describedBy = error ? errorId : hint ? hintId : undefined;
  return (
    <div className="exit-field" data-invalid={error ? true : undefined}>
      <label htmlFor={name}>
        {label}
        {optional && <span className="exit-field-optional"> (nije obavezno)</span>}
      </label>
      <div className="exit-field-control">
        <input
          ref={inputRef}
          id={name}
          name={name}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          autoComplete={autoComplete}
          inputMode={inputMode}
          placeholder={placeholder}
          enterKeyHint="next"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          aria-required={required || undefined}
          className="exit-input"
        />
        {valid && !error && <Check className="exit-field-ok" aria-hidden="true" />}
      </div>
      {error ? (
        <p id={errorId} className="exit-field-error">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="exit-field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
