import { describe, expect, it, vi } from "vitest";
import {
  checkInquiry,
  deliverInquiry,
  inquiryMessage,
  ownerNotice,
  type InquiryPorts,
} from "./inquiry";

const good = { boutique: "Butik  Marko ", city: "Čačak", phone: "064 123 4567" };

describe("provera upita", () => {
  it("sređuje razmake i prihvata strane brojeve", () => {
    expect(checkInquiry(good).data?.boutique).toBe("Butik Marko");
    expect(checkInquiry({ ...good, phone: "+387 65 123 456" }).errors).toBeNull();
  });
  it("javlja po jednu grešku za svako polje", () => {
    expect(checkInquiry({ boutique: " ", city: "", phone: "abc" }).errors).toEqual({
      boutique: "Upišite naziv butika",
      city: "Upišite grad u kom je radnja",
      phone: "Proverite broj, na primer 064 123 4567",
    });
    expect(checkInquiry({ ...good, phone: "" }).errors).toEqual({
      phone: "Upišite broj telefona",
    });
  });
});

describe("poruke", () => {
  it("WhatsApp poruka nosi samo upisano", () => {
    expect(inquiryMessage({ city: "Niš", phone: " " })).toBe(
      "Zdravo, zanima me saradnja sa EXIT-om za moj butik.\nGrad: Niš",
    );
  });
  it("Telegram poruka ne propušta HTML, a neupisan upit nosi upozorenje", () => {
    const q = { boutique: "<b>A&B", city: "Niš", phone: "0641234567" };
    expect(ownerNotice(q, true).telegram).toContain("&lt;b&gt;A&amp;B");
    expect(ownerNotice(q, true).text).not.toContain("nije upisan");
    expect(ownerNotice(q, false).text).toContain("nije upisan");
  });
});

describe("prijem upita", () => {
  const ports = (over: Partial<InquiryPorts> = {}) => ({
    save: vi.fn(async () => ({ alreadyNotified: false })),
    notify: [vi.fn(async () => true), vi.fn(async () => false)],
    markNotified: vi.fn(async () => {}),
    log: vi.fn(),
    ...over,
  });
  const boom = async () => {
    throw new Error("pad");
  };

  it("upisuje, obaveštava i beleži obaveštenje", async () => {
    const p = ports();
    expect(await deliverInquiry(p)).toBe(true);
    expect(p.markNotified).toHaveBeenCalledOnce();
  });
  it("pad obaveštenja ne gubi upisan upit", async () => {
    const p = ports({ notify: [boom, async () => false] });
    expect(await deliverInquiry(p)).toBe(true);
    expect(p.markNotified).not.toHaveBeenCalled();
    expect(p.log).toHaveBeenCalledWith(expect.stringContaining("VLASNIK NIJE OBAVEŠTEN"));
  });
  it("kad baza ne radi, upit stiže obaveštenjem", async () => {
    const send = vi.fn(async () => true);
    expect(await deliverInquiry(ports({ save: boom, notify: [send] }))).toBe(true);
    expect(send).toHaveBeenCalledWith(false);
  });
  it("ne tvrdi da je primljen kad ništa nije uspelo", async () => {
    expect(await deliverInquiry(ports({ save: boom, notify: [boom] }))).toBe(false);
  });
  it("ponovljen upit ne šalje drugo obaveštenje", async () => {
    const p = ports({ save: async () => ({ alreadyNotified: true }) });
    expect(await deliverInquiry(p)).toBe(true);
    expect(p.notify[0]).not.toHaveBeenCalled();
  });
});
