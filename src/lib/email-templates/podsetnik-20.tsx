import * as React from "react";
import { REMINDER_SUBJECT, REMINDER_URL, reminderCopy } from "@/lib/member-mail";
import type { TemplateEntry } from "./registry";
import { din, shortDate } from "./format";
import { PREVIEW_REMINDER } from "./preview-data";
import { Button, C, Footer, Header, Hero, Section, Shell } from "./ui";

// E-mail kupcu kad mu na početku novog ciklusa od 30 dana ponovo važi 20% uz nalog.

interface Props {
  /** Cena najskupljeg aktivnog modela i 20% od nje. */
  price?: number;
  saving?: number;
  /** Do kada važi u ovom ciklusu (ISO). */
  until?: string;
  unsubscribeUrl?: string;
}

function Podsetnik20({ price = 0, saving = 0, until, unsubscribeUrl }: Props) {
  const copy = reminderCopy({ price, saving, until: shortDate(until) });
  return (
    <Shell preview={`Do ${din(saving)} manje po paru, na celu korpu.`}>
      <Header campaign="podsetnik-20" />
      <Hero title={copy.title} lead={copy.lead} meta={copy.terms} />
      <Section pad="28px 32px 0">
        <Button href={REMINDER_URL}>{copy.button}</Button>
      </Section>
      <Footer
        campaign="podsetnik-20"
        reason={
          <>
            {copy.reason}{" "}
            <a
              href={unsubscribeUrl}
              className="x-mute"
              style={{ color: C.mute, textDecoration: "underline" }}
            >
              {copy.unsubscribe}
            </a>
          </>
        }
      />
    </Shell>
  );
}

export const template = {
  component: Podsetnik20,
  subject: REMINDER_SUBJECT,
  displayName: "Podsetnik za 20% uz nalog",
  previewData: PREVIEW_REMINDER,
} satisfies TemplateEntry;
