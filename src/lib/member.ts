// Popust od 20% uz nalog kupca (vlasnik, 2. 1. 2027): važi na celu korpu, za jednu kupovinu u
// svakom ciklusu od 30 dana, a ciklus teče od dana kad je nalog napravljen. Ne sabira se sa paketom
// ni sa drugim popustom: važi veći iznos (discounts.ts). Računa i proverava ga server iz naloga;
// pregledač ga samo prikazuje. Veleprodajni partneri ga nemaju.

export const MEMBER_PCT = 20;
export const MEMBER_CYCLE_DAYS = 30;
const CYCLE_MS = MEMBER_CYCLE_DAYS * 86_400_000;

/** Koji je po redu ciklus od 30 dana, od 0. */
export const memberCycle = (createdAt: string, now = Date.now()) =>
  Math.max(0, Math.floor((now - Date.parse(createdAt)) / CYCLE_MS));
/** Kad počinje sledeći ciklus (popust ponovo važi). */
export const memberRenewsAt = (createdAt: string, now = Date.now()) =>
  new Date(Date.parse(createdAt) + (memberCycle(createdAt, now) + 1) * CYCLE_MS);

const PREFIX = `NALOG-${MEMBER_PCT}-C`;
/** Kod uz porudžbinu. Broj ciklusa je u njemu, pa baza ne prima dve porudžbine u istom ciklusu. */
export const memberCode = (cycle: number) => `${PREFIX}${cycle}`;
export const isMemberCode = (code: string | null | undefined) => !!code?.startsWith(PREFIX);

export type MemberProfile = { status?: string | null; boutique_name?: string | null } | null;
/** Nalog butika (i onaj koji čeka odobrenje) je veleprodajni: bez popusta za kupce. */
export const isRetailAccount = (profile: MemberProfile) =>
  profile?.status !== "approved" && !profile?.boutique_name?.trim();

export type Member = {
  /** Nalog kupca sa potvrđenim e-mailom. */
  retail: boolean;
  /** 20 kad popust sada važi, inače 0. */
  pct: number;
  cycle: number;
  renewsAt: string;
};

export function memberStatus(input: {
  createdAt: string;
  confirmed: boolean;
  profile: MemberProfile;
  orders: { promo_code: string | null; status: string | null }[];
  now?: number;
}): Member {
  const now = input.now ?? Date.now();
  const cycle = memberCycle(input.createdAt, now);
  const retail = input.confirmed && isRetailAccount(input.profile);
  // Otkazana porudžbina ne troši popust.
  const used = input.orders.some(
    (o) => o.promo_code === memberCode(cycle) && o.status !== "cancelled",
  );
  return {
    retail,
    pct: retail && !used ? MEMBER_PCT : 0,
    cycle,
    renewsAt: memberRenewsAt(input.createdAt, now).toISOString(),
  };
}

/**
 * Izbor za mejl podsetnik, u podacima naloga (user_metadata) kod Supabase-a. Kvadratić je pri
 * pravljenju naloga unapred štikliran (odluka vlasnika, 2. 1. 2027); pamti se šta je ostalo i kada.
 * Bez ovih podataka (stari nalozi) mejl se ne šalje.
 */
export type MailChoice = {
  /** Nalog napravljen na strani za kupce /nalog. */
  kind: "kupac";
  mail_20: boolean;
  mail_20_at: string;
};
export const mailChoice = (on: boolean, now = new Date()): MailChoice => ({
  kind: "kupac",
  mail_20: on,
  mail_20_at: now.toISOString(),
});
