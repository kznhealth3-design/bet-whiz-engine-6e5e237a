/** Formatea un monto mientras el usuario escribe: 1,000.00 */
export function formatAmountInput(raw: string): string {
  let s = String(raw).replace(/[^\d.]/g, "");
  const first = s.indexOf(".");
  if (first !== -1) s = s.slice(0, first + 1) + s.slice(first + 1).replace(/\./g, "");
  const [rawInt = "", dec] = s.split(".");
  const int = rawInt.replace(/^0+(?=\d)/, "");
  const grouped = int ? Number(int).toLocaleString("en-US") : "";
  if (dec === undefined) return grouped;
  return `${grouped || "0"}.${dec.slice(0, 2)}`;
}

/** Convierte "1,234.50" -> 1234.5 */
export const parseAmount = (s: string) => Number(String(s).replace(/,/g, "")) || 0;
