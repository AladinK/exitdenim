/**
 * Izbor u katalogu (filteri, redosled) zapamćen uz stavku istorije, samo dok je strana otvorena.
 * „Nazad“ sa modela tako vraća istu listu na istom mestu; nov ulazak u katalog počinje od početka.
 */
const memory = new Map<string, unknown>();

const entry = (): string | undefined =>
  typeof window === "undefined" ? undefined : window.history.state?.__TSR_key;

export const recall = <T>() => memory.get(entry() ?? "") as T | undefined;
export const keep = (value: unknown) => {
  const key = entry();
  if (key) memory.set(key, value);
};
