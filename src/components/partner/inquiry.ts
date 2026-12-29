import { z } from "zod";
import { isValidPhone } from "@/lib/cart-helpers";

/** Upit butika sa /postani-partner: šta se traži, kako se zapisuje i kako stiže vlasniku. */

const text = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : v), schema);

export const inquirySchema = z.object({
  boutique: text(z.string().min(2, "Upišite naziv butika").max(120, "Naziv je predugačak")),
  city: text(
    z.string().min(2, "Upišite grad u kom je radnja").max(80, "Naziv grada je predugačak"),
  ),
  phone: text(
    z
      .string()
      .min(1, "Upišite broj telefona")
      .max(40, "Proverite broj, na primer 064 123 4567")
      .refine(isValidPhone, "Proverite broj, na primer 064 123 4567"),
  ),
});

export type Inquiry = z.infer<typeof inquirySchema>;
export type InquiryField = keyof Inquiry;
export const INQUIRY_FIELDS: InquiryField[] = ["boutique", "city", "phone"];

/** Prva greška za svako polje, ili ispravni podaci. */
export function checkInquiry(
  input: Record<InquiryField, string>,
): { data: Inquiry; errors: null } | { data: null; errors: Partial<Record<InquiryField, string>> } {
  const parsed = inquirySchema.safeParse(input);
  if (parsed.success) return { data: parsed.data, errors: null };
  const errors: Partial<Record<InquiryField, string>> = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0] as InquiryField;
    errors[field] ??= issue.message;
  }
  return { data: null, errors };
}

/** Poruka za WhatsApp; sadrži samo ono što je butik već upisao. */
export function inquiryMessage(input: Partial<Record<InquiryField, string>> = {}): string {
  return [
    "Zdravo, zanima me saradnja sa EXIT-om za moj butik.",
    input.boutique?.trim() && `Butik: ${input.boutique.trim()}`,
    input.city?.trim() && `Grad: ${input.city.trim()}`,
    input.phone?.trim() && `Telefon: ${input.phone.trim()}`,
  ]
    .filter(Boolean)
    .join("\n");
}

const NOT_SAVED = "Upit nije upisan u bazu. Sačuvajte ovu poruku.";

export function ownerNotice(q: Inquiry, saved: boolean) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = [`Butik: ${q.boutique}`, `Grad: ${q.city}`, `Telefon: ${q.phone}`];
  if (!saved) lines.push("", NOT_SAVED);
  return {
    subject: `Upit butika: ${q.boutique}, ${q.city}`,
    text: ["Nov upit za veleprodaju sa sajta", "", ...lines].join("\n"),
    telegram: ["🏬 <b>Nov upit za veleprodaju</b>", "", ...lines.map(esc)].join("\n"),
  };
}

export type InquiryPorts = {
  /** Upisuje upit; ponovljen isti upit ne pravi nov red, već javlja da li je vlasnik obavešten. */
  save: () => Promise<{ alreadyNotified: boolean }>;
  /** Kanali ka vlasniku; svaki vraća true samo ako je poruka stvarno otišla. */
  notify: ((saved: boolean) => Promise<boolean>)[];
  markNotified: () => Promise<void>;
  log: (message: string, error?: unknown) => void;
};

/**
 * Prvo upis, pa obaveštenje. Neuspelo obaveštenje ne poništava upisan upit, a neuspeo upis ne
 * sprečava obaveštenje. Butik vidi „primljeno“ samo ako je bar jedno od toga uspelo.
 */
export async function deliverInquiry(ports: InquiryPorts): Promise<boolean> {
  let saved = false;
  try {
    const { alreadyNotified } = await ports.save();
    saved = true;
    if (alreadyNotified) return true;
  } catch (error) {
    ports.log("upit nije upisan u bazu", error);
  }

  const outcomes = await Promise.allSettled(ports.notify.map(async (send) => send(saved)));
  for (const o of outcomes) {
    if (o.status === "rejected") ports.log("obaveštenje nije poslato", o.reason);
  }
  const notified = outcomes.some((o) => o.status === "fulfilled" && o.value);

  if (!notified) {
    ports.log(
      saved
        ? "VLASNIK NIJE OBAVEŠTEN, upit čeka u tabeli partner_inquiries"
        : "UPIT NIJE PRIMLJEN: ni upis ni obaveštenje nisu uspeli",
    );
  } else if (saved) {
    try {
      await ports.markNotified();
    } catch (error) {
      ports.log("vreme obaveštenja nije upisano", error);
    }
  }
  return saved || notified;
}
