// Serverske veze ka Supabase-u. Samo za server: nikad ne uvoziti iz koda za pregledač.
//
// Zašto (Vercel, 8–12. 12. 2026): čitanje kataloga je 196 puta isteklo za oko 186 posetilaca,
// a Supabase je u istom periodu odgovarao za 60–700 ms. Serverska funkcija se između poseta
// zamrzne; posle toga stare veze u zajedničkom bazenu umeju da budu mrtve, a zahtev poslat
// kroz mrtvu vezu čeka do isteka roka. Globalni fetch ponovljeni pokušaj može da pošalje
// opet kroz staru vezu.
//
// Zato:
//   * posle tišine duže od IDLE_RESET_MS prvi zahtev ide kroz nov bazen veza,
//   * ponovljeni pokušaj (fresh) uvek ide kroz nov bazen,
//   * stari bazen se zatvara tek kad završi zahteve koji su već u toku.
import { Agent, fetch as undiciFetch } from "undici";
import type { FetchTransport } from "./env";

const AGENT_OPTIONS = {
  keepAliveTimeout: 10_000,
  keepAliveMaxTimeout: 30_000,
  connect: { timeout: 2_500 },
} as const;

/** Posle ovoliko tišine instanca je verovatno bila zamrznuta: stare veze se ne koriste. */
export const IDLE_RESET_MS = 30_000;

let agent = new Agent(AGENT_OPTIONS);
let lastUsedAt = 0;

function replaceAgent() {
  const old = agent;
  agent = new Agent(AGENT_OPTIONS);
  old.close().catch(() => {});
}

export const serverTransport: FetchTransport = (input, init, fresh) => {
  const now = Date.now();
  if (fresh || now - lastUsedAt > IDLE_RESET_MS) replaceAgent();
  lastUsedAt = now;
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  return undiciFetch(url, {
    ...(init as Parameters<typeof undiciFetch>[1]),
    dispatcher: agent,
  }) as unknown as Promise<Response>;
};
