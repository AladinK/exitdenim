import { describe, expect, it } from "vitest";
import { isMemberCode, memberCode, memberStatus } from "@/lib/member";

const createdAt = "2027-01-02T10:00:00Z";
const day = (n: number) => Date.parse(createdAt) + n * 86_400_000;
const base = { createdAt, confirmed: true, profile: null, orders: [] };

describe("20% uz nalog", () => {
  it("važi jednom u 30 dana od dana kad je nalog napravljen", () => {
    const used = [{ promo_code: memberCode(0), status: "pending" }];
    expect(memberStatus({ ...base, now: day(1) }).pct).toBe(20);
    expect(memberStatus({ ...base, orders: used, now: day(29) }).pct).toBe(0);
    expect(memberStatus({ ...base, orders: used, now: day(30) }).pct).toBe(20);
    expect(memberStatus({ ...base, now: day(31) }).renewsAt).toBe("2027-03-03T10:00:00.000Z");
  });
  it("otkazana porudžbina i drugi popusti ga ne troše", () => {
    const orders = [
      { promo_code: memberCode(0), status: "cancelled" },
      { promo_code: "EXIT DUO", status: "pending" },
    ];
    expect(memberStatus({ ...base, orders, now: day(2) }).pct).toBe(20);
  });
  it("nema ga bez potvrđenog e-maila ni za butike", () => {
    expect(memberStatus({ ...base, confirmed: false }).pct).toBe(0);
    expect(memberStatus({ ...base, profile: { status: "approved" } }).pct).toBe(0);
    expect(memberStatus({ ...base, profile: { status: "pending", boutique_name: "X" } }).pct).toBe(0);
    expect(isMemberCode("TOCAK-15-AB12")).toBe(false);
  });
});
