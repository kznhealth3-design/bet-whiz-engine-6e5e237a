const DEFAULT_DEPOSIT_METHODS = ["Transferencia", "Cripto (USDT)", "Cripto (BTC)"] as const;
const CHIVO_DEPOSIT_METHODS = ["Chivo"] as const;

export function depositMethodsForCountry(country: string | null | undefined): readonly string[] {
  return country === "SV" ? CHIVO_DEPOSIT_METHODS : DEFAULT_DEPOSIT_METHODS;
}

export function selectedDepositMethod(country: string | null | undefined, selected: string): string {
  const methods = depositMethodsForCountry(country);
  return methods.includes(selected) ? selected : methods[0] ?? "Transferencia";
}