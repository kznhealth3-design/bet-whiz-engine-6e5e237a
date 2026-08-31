/**
 * Last-known USD conversion rates used only while the live rate feed is
 * unavailable. Live rates remain authoritative whenever they are present.
 */
export const FX_FALLBACK_RATES: Readonly<Record<string, number>> = {
  USD: 1,
  ARS: 1513.0352,
  BOB: 11.674372,
  CLP: 927.577643,
  COP: 3170.241059,
  CRC: 453.350358,
  CUP: 24,
  DOP: 58.77617,
  EUR: 0.862295,
  XAF: 565.530516,
  GTQ: 7.629367,
  HNL: 26.831742,
  MXN: 17.030762,
  NIO: 36.769702,
  PAB: 1,
  PYG: 5922.03845,
  PEN: 3.350827,
  UYU: 40.195938,
  VES: 794.9917,
};

export const fallbackFxRate = (currency: string) => FX_FALLBACK_RATES[currency] ?? 1;