import { expect, it } from "vitest";
import {
  clock,
  secondPairCode,
  secondPairLeft,
  secondPairOpen,
  secondPairPrice,
} from "@/lib/second-pair";
import { discountLabel } from "@/lib/discounts";
import { makeCode } from "@/lib/promo";

const at = Date.parse("2026-12-29T18:00:00Z");
const order = (o = {}) => ({
  created_at: "2026-12-29T18:00:00Z",
  status: "pending",
  promo_code: null as string | null,
  customer_order_items: [{ quantity: 1 }],
  ...o,
});
it("rok je 4:59 i stvarno ističe", () => {
  expect(clock(secondPairLeft(order(), at))).toBe("4:59");
  expect(secondPairLeft(order(), at + 298_000)).toBe(1);
  expect(secondPairLeft(order(), at + 299_000)).toBe(0);
  expect(secondPairOpen(order(), at + 310_000)).toBe(true);
  expect(secondPairOpen(order(), at + 320_000)).toBe(false);
});
it("samo uz jedan par i samo jednom", () => {
  expect(secondPairLeft(order({ customer_order_items: [{ quantity: 2 }] }), at)).toBe(0);
  expect(secondPairLeft(order({ status: "cancelled" }), at)).toBe(0);
  expect(secondPairLeft(order({ promo_code: secondPairCode("X1") }), at)).toBe(0);
});
it("cena i nazivi popusta", () => {
  expect(secondPairPrice(5990)).toBe(5000);
  expect(discountLabel(secondPairCode("X1"))).toBe("Drugi par uz porudžbinu X1");
  expect(discountLabel(makeCode(10, "POPUST"))).toMatch(/^Popust 10%/);
});
