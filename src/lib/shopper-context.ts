// Šta kupac radi na sajtu, zapamćeno samo na njegovom uređaju: koje je modele otvarao
// (recent.ts) i koji broj je izabrao. Paketi EXIT DUO / EXIT TRIO i preporuke u korpi iz toga
// sami predlažu kroj koji gleda, u njegovom broju, a stranica modela sama bira njegov broj
// (vlasnik, 15. 12. 2026: „uđe, vidi, svidi mu se, kupi“). Ništa se ne šalje serveru.
import { readViewed } from "@/lib/recent";

const SIZE_KEY = "exit_size_v1";

/** Broj koji je kupac poslednji put sam izabrao (dugme broja ili „Izaberi broj“ u savetniku). */
export function readSize(): string | null {
  try {
    const value = localStorage.getItem(SIZE_KEY);
    return value && /^\d{2}$/.test(value) ? value : null;
  } catch {
    return null;
  }
}

export function rememberSize(size: string): void {
  if (!/^\d{2}$/.test(size)) return;
  try {
    localStorage.setItem(SIZE_KEY, size);
  } catch {
    /* privatni režim ili pun prostor: bez pamćenja */
  }
}

export type ShopperContext = { viewed: string[]; size: string | null };

export function readShopperContext(): ShopperContext {
  return { viewed: readViewed(), size: readSize() };
}
