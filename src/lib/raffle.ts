export const RAFFLE_ID = "noel-2026";
export function isEventDay(date = new Date()) {
  const day = new Intl.DateTimeFormat("en-CA", {timeZone: "Europe/Paris", year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
  return day === "2026-12-23";
}
export function normalizeName(value: string) {
  return value.trim().replace(/\s+/g," ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("fr-FR");
}
export function validName(value: string) {
  return value.length >= 2 && value.length <= 80 && /^[\p{L}][\p{L}\p{M} '\-]*$/u.test(value);
}
