import { describe, expect, it } from "vitest";
import { mailChoice, memberCode } from "@/lib/member";
import { maxSaving, reminderCopy, shouldRemind } from "@/lib/member-mail";
import {
  MAX_PER_RUN,
  runReminders,
  unsubscribe,
  unsubscribeSignature,
  validSignature,
} from "@/lib/member-mail.server";

const createdAt = "2027-01-02T10:00:00Z";
const day = (n: number) => Date.parse(createdAt) + n * 86_400_000;
const base = {
  createdAt,
  confirmed: true,
  profile: null,
  metadata: mailChoice(true) as Record<string, unknown>,
  lastCycle: null,
};

describe("kome ide podsetnik za 20%", () => {
  it("tek od 30. dana i samo u prva tri dana ciklusa", () => {
    expect(shouldRemind({ ...base, now: day(0) })).toBe(false);
    expect(shouldRemind({ ...base, now: day(29.9) })).toBe(false);
    expect(shouldRemind({ ...base, now: day(30) })).toBe(true);
    expect(shouldRemind({ ...base, now: day(32.9) })).toBe(true);
    expect(shouldRemind({ ...base, now: day(33) })).toBe(false);
    expect(shouldRemind({ ...base, now: day(60) })).toBe(true);
  });
  it("jednom po ciklusu", () => {
    expect(shouldRemind({ ...base, lastCycle: 1, now: day(31) })).toBe(false);
    expect(shouldRemind({ ...base, lastCycle: 1, now: day(61) })).toBe(true);
  });
  it("ne ide bez potvrde, butiku, odjavljenom, starom nalogu ni uz neispravan datum", () => {
    const now = day(30);
    expect(shouldRemind({ ...base, now, confirmed: false })).toBe(false);
    expect(shouldRemind({ ...base, now, profile: { status: "approved" } })).toBe(false);
    expect(shouldRemind({ ...base, now, profile: { boutique_name: "X" } })).toBe(false);
    expect(shouldRemind({ ...base, now, metadata: { ...mailChoice(false) } })).toBe(false);
    expect(shouldRemind({ ...base, now, metadata: { mail_20: true } })).toBe(false);
    expect(shouldRemind({ ...base, now, metadata: null })).toBe(false);
    expect(shouldRemind({ ...base, now, createdAt: "x" })).toBe(false);
  });
});

it("ušteda je 20% najskupljeg aktivnog modela, a tekst nema crtica", () => {
  const products = [
    { retail: 6950, active: true },
    { retail: "8750", active: true },
    { retail: 9990, active: false },
  ];
  expect(maxSaving(products)).toBe(1750);
  expect(maxSaving([])).toBe(0);
  const copy = reminderCopy({ saving: 1750, price: 8750, until: "3.3." });
  expect(copy.lead).toContain("do 1.750 din manje po paru");
  expect(copy.lead).toContain("(8.750 din)");
  expect(copy.terms).toContain("ovog puta do 3.3. Ne sabira se");
  expect(Object.values(copy).join(" ")).not.toMatch(/[-–—]/);
});

// Mala zamena za Supabase: samo pozivi koje podsetnik koristi.
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
function fakeDb(count: number, opts: { setting?: unknown; settingError?: boolean } = {}) {
  const log: string[] = [];
  const users = Array.from({ length: count }, (_, n) => ({
    id: id(n),
    email: `k${n}@primer.rs`,
    created_at: createdAt,
    email_confirmed_at: createdAt,
    user_metadata: { ...mailChoice(true), ime: "Marko" } as Record<string, unknown>,
    app_metadata: { provider: "email" } as Record<string, unknown>,
  }));
  const orders: { user_id: string; promo_code: string }[] = [];
  const sb = {
    from(table: string) {
      const where: Record<string, unknown> = {};
      const rows = () => {
        if (table === "products_public") return [{ retail: 8750, active: true }];
        if (table === "customer_orders")
          return orders.filter((o) => o.user_id === where.user_id && o.promo_code === where.promo_code);
        return [];
      };
      const q: any = {
        select: () => q,
        order: () => q,
        neq: () => q,
        eq: (key: string, value: unknown) => ((where[key] = value), q),
        limit: async () => ({ data: rows(), error: null }),
        maybeSingle: async () =>
          table === "site_settings"
            ? {
                data: opts.setting === undefined ? null : { value: opts.setting },
                error: opts.settingError ? { message: "x" } : null,
              }
            : { data: null, error: null },
      };
      return q;
    },
    auth: {
      admin: {
        listUsers: async ({ page, perPage }: { page: number; perPage: number }) => {
          log.push(`strana ${page}`);
          return {
            data: { users: structuredClone(users.slice((page - 1) * perPage, page * perPage)) },
            error: null,
          };
        },
        getUserById: async (uid: string) => ({
          data: { user: structuredClone(users.find((u) => u.id === uid) ?? null) },
          error: null,
        }),
        updateUserById: async (uid: string, patch: Record<string, any>) => {
          log.push(`zapis ${JSON.stringify(patch.app_metadata?.mail_20_cycle)}`);
          Object.assign(users.find((u) => u.id === uid)!, patch);
          return { error: null };
        },
      },
    },
  };
  return { sb: sb as any, users, orders, log };
}
const secret = "tajna";
const now = day(30.5);

describe("dnevno slanje", () => {
  it("isključeno bez reda, uz false, uz grešku i uz vrednost koja nije true: ne čita ni naloge", async () => {
    for (const opts of [{}, { setting: false }, { setting: "true" }, { setting: true, settingError: true }]) {
      const db = fakeDb(1, opts);
      const send = async () => {
        throw new Error("ne sme da se pozove");
      };
      expect(await runReminders({ sb: db.sb, secret, send, mailReady: true, now })).toEqual({
        ukljuceno: false,
      });
      expect(db.log).toEqual([]);
    }
  });

  it("zapis pre slanja, zaglavlja za odjavu, drugi poziv ne šalje ponovo", async () => {
    const db = fakeDb(1, { setting: true });
    const sent: any[] = [];
    const send = async (_t: string, to: string, options: any) => {
      db.log.push("slanje");
      sent.push({ to, ...options });
      return { sent: true as const };
    };
    const run = () => runReminders({ sb: db.sb, secret, send, mailReady: true, now });
    expect(await run()).toEqual({ ukljuceno: true, poslato: 1, preskoceno: 0, neuspelo: 0 });
    expect(db.log).toEqual(["strana 1", "zapis 1", "slanje"]);
    expect(db.users[0].app_metadata).toEqual({ provider: "email", mail_20_cycle: 1 });
    expect(sent[0].idempotencyKey).toBe(`podsetnik-20-${id(0)}-c1`);
    expect(sent[0].templateData).toMatchObject({ price: 8750, saving: 1750 });
    expect(sent[0].templateData.until).toBe("2027-03-03T10:00:00.000Z");
    expect(sent[0].headers["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const link = new URL(sent[0].headers["List-Unsubscribe"].slice(1, -1));
    expect(validSignature(link.searchParams.get("u")!, link.searchParams.get("k")!, secret)).toBe(true);
    expect((await run()).poslato).toBe(0);
    expect(sent).toHaveLength(1);
  });

  it("preskače onoga ko je popust već iskoristio u ovom ciklusu", async () => {
    const db = fakeDb(2, { setting: true });
    db.orders.push({ user_id: id(0), promo_code: memberCode(1) });
    const to: string[] = [];
    const send = async (_t: string, address: string) => (to.push(address), { sent: true as const });
    const run = await runReminders({ sb: db.sb, secret, send, mailReady: true, now });
    expect(run).toMatchObject({ poslato: 1, preskoceno: 1 });
    expect(to).toEqual(["k1@primer.rs"]);
  });

  it("lista sve strane, najviše 100 po pokretanju, ostatak sledeći put", async () => {
    const db = fakeDb(250, { setting: true });
    const to = new Set<string>();
    const send = async (_t: string, address: string) => (to.add(address), { sent: true as const });
    const run = () => runReminders({ sb: db.sb, secret, send, mailReady: true, now });
    expect((await run()).poslato).toBe(MAX_PER_RUN);
    expect(db.log).toContain("strana 2");
    expect((await run()).poslato).toBe(100);
    expect((await run()).poslato).toBe(50);
    expect(to.size).toBe(250);
  });

  it("odbijen mejl se vraća na red, nepoznat ishod ne, a tri greške zaredom prekidaju", async () => {
    const fail = (status: number) => async () => {
      throw Object.assign(new Error("x"), { status });
    };
    const rejected = fakeDb(5, { setting: true });
    const a = await runReminders({ sb: rejected.sb, secret, send: fail(422), mailReady: true, now });
    expect(a).toMatchObject({ poslato: 0, neuspelo: 3 });
    expect(rejected.users[0].app_metadata.mail_20_cycle).toBeNull();
    const unknown = fakeDb(1, { setting: true });
    await runReminders({ sb: unknown.sb, secret, send: fail(500), mailReady: true, now });
    expect(unknown.users[0].app_metadata.mail_20_cycle).toBe(1);
  });

  it("bez podešenog e-maila ništa ne zapisuje", async () => {
    const db = fakeDb(1, { setting: true });
    const send = async () => ({ sent: true as const });
    await runReminders({ sb: db.sb, secret, send, mailReady: false, now });
    expect(db.log).toEqual([]);
  });
});

describe("odjava", () => {
  it("ispravan potpis isključuje podsetnik i čuva ostale podatke", async () => {
    const db = fakeDb(1);
    expect(await unsubscribe(db.sb, secret, id(0), unsubscribeSignature(id(0), secret))).toBe("ok");
    expect(db.users[0].user_metadata).toMatchObject({ kind: "kupac", ime: "Marko", mail_20: false });
  });
  it("tuđ, prazan ili izmenjen potpis ne menja ništa", async () => {
    const db = fakeDb(2);
    for (const k of ["", "x", unsubscribeSignature(id(1), secret), unsubscribeSignature(id(0), "druga")])
      expect(await unsubscribe(db.sb, secret, id(0), k)).toBe("neispravno");
    expect(db.log).toEqual([]);
  });
});
