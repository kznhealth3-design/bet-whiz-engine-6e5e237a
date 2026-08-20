/** Bancos más populares por país (retiros). Solo se muestran los del país del usuario. */
export const BANKS_BY_COUNTRY: Record<string, string[]> = {
  AR: ["Banco Nación", "Banco Galicia", "Banco Santander Argentina", "BBVA Argentina", "Banco Macro", "Mercado Pago"],
  BO: ["Banco Nacional de Bolivia", "Banco Mercantil Santa Cruz", "Banco Unión", "Banco BISA", "Banco Ganadero"],
  CL: ["Banco de Chile", "BancoEstado", "Santander Chile", "BCI", "Scotiabank Chile"],
  CO: ["Bancolombia", "Banco de Bogotá", "Davivienda", "BBVA Colombia", "Nequi"],
  CR: ["Banco Nacional de Costa Rica", "Banco de Costa Rica", "BAC Credomatic", "Banco Popular", "Scotiabank Costa Rica"],
  CU: ["Banco Popular de Ahorro", "Banco Metropolitano", "BANDEC", "Banco Financiero Internacional", "Banco de Crédito y Comercio"],
  DO: ["Banco Popular Dominicano", "Banreservas", "BHD", "Scotiabank RD", "Banco Santa Cruz"],
  EC: ["Banco Pichincha", "Banco Guayaquil", "Produbanco", "Banco del Pacífico", "Banco Internacional"],
  SV: ["Banco Agrícola", "Banco Cuscatlán", "Davivienda El Salvador", "Banco Hipotecario", "Banco Promerica"],
  ES: ["Banco Santander", "BBVA", "CaixaBank", "Banco Sabadell", "Bankinter"],
  GQ: ["BANGE", "CCEI Bank", "BGFIBank Guinea Ecuatorial", "Ecobank Guinea Ecuatorial", "Société Générale GE"],
  GT: ["Banco Industrial", "Banrural", "BAM", "Banco G&T Continental", "BAC Guatemala"],
  HN: ["Banco Atlántida", "Banco Ficohsa", "BAC Honduras", "Banpaís", "Banco de Occidente"],
  MX: ["BBVA México", "Banorte", "Santander México", "Citibanamex", "HSBC México"],
  NI: ["BAC Nicaragua", "Banpro", "Lafise Bancentro", "Banco Ficohsa Nicaragua", "Banco Avanz"],
  PA: ["Banco General", "Banistmo", "BAC Panamá", "Global Bank", "Banco Nacional de Panamá"],
  PY: ["Banco Itaú Paraguay", "Banco Continental", "Banco GNB", "Sudameris Bank", "Banco Familiar"],
  PE: ["BCP", "BBVA Perú", "Interbank", "Scotiabank Perú", "Banco de la Nación"],
  PR: ["Banco Popular de Puerto Rico", "FirstBank", "Oriental Bank", "Banco Santander PR", "Citibank PR"],
  UY: ["Banco República (BROU)", "Itaú Uruguay", "Santander Uruguay", "BBVA Uruguay", "Scotiabank Uruguay"],
  VE: ["Banesco", "Banco de Venezuela", "Mercantil", "BBVA Provincial", "Banco Nacional de Crédito"],
};

const FALLBACK = ["Banco local", "Transferencia internacional", "Cripto (USDT)"];

export const banksOf = (country?: string | null): string[] =>
  (country && BANKS_BY_COUNTRY[country]) || FALLBACK;

/** Retiro mínimo expresado en USD. */
export const MIN_WITHDRAW_USD = 3000;

export const SUPPORT_WHATSAPP = "https://wa.me/584120000000";
