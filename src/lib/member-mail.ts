// Mejl podsetnik za 20% uz nalog: kome se šalje, kada i šta piše. Čista pravila, bez baze i slanja
// (to je u member-mail.server.ts). Isti tekst koriste mejl i pregled u administraciji.

import {
  isRetailAccount,
  MEMBER_CYCLE_DAYS,
  MEMBER_PCT,
  memberCycle,
  type MemberProfile,
} from "@/lib/member";

/** Ključ prekidača u tabeli site_settings. Bez reda u tabeli slanje je isključeno. */
export const REMINDER_SETTING = "mail_podsetnik_20";
/** Poslednji ciklus za koji je podsetnik poslat (app_metadata: menja ga samo server). */
export const REMINDER_CYCLE_KEY = "mail_20_cycle";

const DAY_MS = 86_400_000;
/** Šalje se samo u prva tri dana ciklusa, pa kasno uključivanje ne šalje zaostale podsetnike. */
export const REMINDER_WINDOW_DAYS = 3;

export type ReminderInput = {
  createdAt: string;
  confirmed: boolean;
  profile: MemberProfile;
  /** user_metadata naloga. */
  metadata: Record<string, unknown> | null | undefined;
  lastCycle: number | null | undefined;
  now?: number;
};

/** Kupac koji je ostavio uključen podsetnik. Nalozi bez tog podatka ga ne dobijaju. */
export const reminderTicked = (metadata: ReminderInput["metadata"]) =>
  metadata?.kind === "kupac" && metadata?.mail_20 === true;

export function shouldRemind(input: ReminderInput): boolean {
  const now = input.now ?? Date.now();
  const age = now - Date.parse(input.createdAt);
  if (!Number.isFinite(age)) return false;
  if (!input.confirmed || !isRetailAccount(input.profile)) return false;
  if (!reminderTicked(input.metadata)) return false;
  const cycle = memberCycle(input.createdAt, now);
  if (cycle < 1 || input.lastCycle === cycle) return false;
  return age - cycle * MEMBER_CYCLE_DAYS * DAY_MS < REMINDER_WINDOW_DAYS * DAY_MS;
}

type Priced = { retail: number | string | null; active?: boolean | null };
/** Cena najskupljeg aktivnog modela; 0 kad nema nijednog. */
export const highestPrice = (products: Priced[]) =>
  Math.max(0, ...products.filter((p) => p.active !== false).map((p) => Number(p.retail) || 0));
/** Najveća ušteda po paru, zaokružena na 10 din kao popust u korpi: 8.750 → 1.750. */
export const maxSaving = (products: Priced[]) =>
  Math.round((highestPrice(products) * MEMBER_PCT) / 100 / 10) * 10;

export const REMINDER_SUBJECT = `Tvojih ${MEMBER_PCT}% ponovo važi`;
export const REMINDER_URL = "https://www.exit.fashion/nalog?nazad=/katalog";

const din = (n: number) => `${Math.round(n).toLocaleString("sr-RS")} din`;
/** Ceo tekst mejla. `until` je datum u obliku "3.3." (tačka je već u njemu). */
export const reminderCopy = (d: { saving: number; price: number; until: string }) => ({
  title: REMINDER_SUBJECT,
  lead: `Popust od ${MEMBER_PCT}% na celu korpu ponovo ti je na raspolaganju. To je do ${din(d.saving)} manje po paru, računato od najskupljeg modela (${din(d.price)}).`,
  terms: `Važi za jednu kupovinu u ${MEMBER_CYCLE_DAYS} dana, ovog puta do ${d.until} Ne sabira se sa paketima: važi ono što je povoljnije.`,
  button: `Iskoristi ${MEMBER_PCT}%`,
  reason: `Dobijaš ovaj mejl jer je na tvom nalogu uključen podsetnik za ${MEMBER_PCT}%.`,
  unsubscribe: "Odjavi me sa podsetnika",
});
