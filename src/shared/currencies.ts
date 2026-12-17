export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
  rateFromUsd: number;
  decimals: number;
}

export interface ResidenceCountry {
  code: string;
  name: string;
  currencyCode: string;
  flagLabel: string;
}

export const CURRENCIES: Record<string, CurrencyInfo> = {
  RUB: { code: 'RUB', symbol: '₽', name: 'Российский рубль', rateFromUsd: 96.5, decimals: 0 },
  KZT: { code: 'KZT', symbol: '₸', name: 'Казахстанский тенге', rateFromUsd: 495.0, decimals: 0 },
  BYN: { code: 'BYN', symbol: 'Br', name: 'Белорусский рубль', rateFromUsd: 3.28, decimals: 0 },
  UZS: { code: 'UZS', symbol: 'сўм', name: 'Узбекский сум', rateFromUsd: 12800, decimals: 0 },
  EUR: { code: 'EUR', symbol: '€', name: 'Евро', rateFromUsd: 0.94, decimals: 0 },
  USD: { code: 'USD', symbol: '$', name: 'Доллар США', rateFromUsd: 1.0, decimals: 0 },
  GBP: { code: 'GBP', symbol: '£', name: 'Фунт стерлингов', rateFromUsd: 0.79, decimals: 0 },
  CHF: { code: 'CHF', symbol: 'CHF', name: 'Швейцарский франк', rateFromUsd: 0.88, decimals: 0 },
  TRY: { code: 'TRY', symbol: '₺', name: 'Турецкая лира', rateFromUsd: 34.5, decimals: 0 },
  AED: { code: 'AED', symbol: 'AED', name: 'Дирхам ОАЭ', rateFromUsd: 3.67, decimals: 0 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Японская иена', rateFromUsd: 153.0, decimals: 0 },
  NOK: { code: 'NOK', symbol: 'kr', name: 'Норвежская крона', rateFromUsd: 11.0, decimals: 0 },
  GEL: { code: 'GEL', symbol: '₾', name: 'Грузинский лари', rateFromUsd: 2.73, decimals: 0 },
  THB: { code: 'THB', symbol: '฿', name: 'Тайский бат', rateFromUsd: 34.8, decimals: 0 },
};

export const RESIDENCE_COUNTRIES: ResidenceCountry[] = [
  { code: 'RU', name: 'Россия', currencyCode: 'RUB', flagLabel: 'RU' },
  { code: 'KZ', name: 'Казахстан', currencyCode: 'KZT', flagLabel: 'KZ' },
  { code: 'BY', name: 'Беларусь', currencyCode: 'BYN', flagLabel: 'BY' },
  { code: 'UZ', name: 'Узбекистан', currencyCode: 'UZS', flagLabel: 'UZ' },
  { code: 'AE', name: 'ОАЭ', currencyCode: 'AED', flagLabel: 'AE' },
  { code: 'TR', name: 'Турция', currencyCode: 'TRY', flagLabel: 'TR' },
  { code: 'DE', name: 'Германия', currencyCode: 'EUR', flagLabel: 'DE' },
  { code: 'IT', name: 'Италия', currencyCode: 'EUR', flagLabel: 'IT' },
  { code: 'FR', name: 'Франция', currencyCode: 'EUR', flagLabel: 'FR' },
  { code: 'ES', name: 'Испания', currencyCode: 'EUR', flagLabel: 'ES' },
  { code: 'CH', name: 'Швейцария', currencyCode: 'CHF', flagLabel: 'CH' },
  { code: 'GB', name: 'Великобритания', currencyCode: 'GBP', flagLabel: 'GB' },
  { code: 'US', name: 'США', currencyCode: 'USD', flagLabel: 'US' },
  { code: 'JP', name: 'Япония', currencyCode: 'JPY', flagLabel: 'JP' },
  { code: 'NO', name: 'Норвегия', currencyCode: 'NOK', flagLabel: 'NO' },
  { code: 'GE', name: 'Грузия', currencyCode: 'GEL', flagLabel: 'GE' },
  { code: 'TH', name: 'Таиланд', currencyCode: 'THB', flagLabel: 'TH' },
];

export function getCurrencyForCountry(countryCode: string): CurrencyInfo {
  const country = RESIDENCE_COUNTRIES.find((c) => c.code === countryCode.toUpperCase());
  const currencyCode = country?.currencyCode || 'RUB';
  return CURRENCIES[currencyCode] || CURRENCIES.RUB;
}

export function convertUsdToLocal(amountUsd: number, currencyCode: string): number {
  const info = CURRENCIES[currencyCode] || CURRENCIES.USD;
  return Math.round(amountUsd * info.rateFromUsd);
}

export function formatMoney(amount: number, currencyCode: string): string {
  const info = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const formatted = new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: info.decimals,
  }).format(amount);
  return `${formatted} ${info.symbol}`;
}

export function formatFromUsd(amountUsd: number, currencyCode: string): string {
  return formatMoney(convertUsdToLocal(amountUsd, currencyCode), currencyCode);
}
