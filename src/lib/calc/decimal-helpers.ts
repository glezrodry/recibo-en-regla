import Decimal from 'decimal.js';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export function d(value: number | string | Decimal): Decimal {
  if (value instanceof Decimal) return value;
  const num = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(num)) return new Decimal(0);
  return new Decimal(num);
}

export function roundArs(value: Decimal): number {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export function pctOf(amount: Decimal, percent: number | Decimal): Decimal {
  return amount.mul(d(percent)).div(100);
}

const arsFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const arsRoundedFormatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

export function formatArs(value: number, includeDecimals = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  return includeDecimals ? arsFormatter.format(safe) : arsRoundedFormatter.format(safe);
}

export function formatSignedArs(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const prefix = safe > 0 ? '+' : '';
  return `${prefix}${arsRoundedFormatter.format(safe)}`;
}

export function formatPct(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  const prefix = safe > 0 ? '+' : '';
  return `${prefix}${safe.toFixed(decimals).replace('.', ',')}%`;
}
