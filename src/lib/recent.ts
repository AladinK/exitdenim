// Nedavno gledani modeli: samo na uređaju kupca (localStorage), bez slanja bilo kome.
const KEY = "exit_recent_v1";
const MAX = 8;

export function readViewed(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value)
      ? value.filter((s): s is string => typeof s === "string").slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

export function rememberViewed(slug: string): void {
  try {
    const next = [slug, ...readViewed().filter((s) => s !== slug)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* privatni režim ili pun prostor: bez pamćenja */
  }
}
