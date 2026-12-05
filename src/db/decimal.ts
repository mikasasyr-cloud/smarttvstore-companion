import type { ContactLine } from './types';

export function parseDecimal(value: unknown, fallback = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

export function round4(value: number): number {
  const factor = 10000;
  const sign = value < 0 ? -1 : 1;
  return (sign * Math.round(Math.abs(value) * factor + 1e-9)) / factor;
}

export function formatMoney(value: number, decimals = 2): string {
  const rounded = round4(value);
  return rounded.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: Math.max(decimals, Math.abs(rounded % 1) > 0.001 ? 2 : decimals),
  });
}

export function parseDecimalStringCents(raw: unknown): number {
  const str = typeof raw === 'string' ? raw.trim() : String(raw ?? '0');
  if (!str || !/^-?\d+(\.\d+)?$/.test(str)) {
    return Math.round(parseDecimal(raw) * 10000);
  }
  const neg = str.startsWith('-');
  const unsigned = neg ? str.slice(1) : str;
  const [intPart, fracPart = ''] = unsigned.split('.');
  const padded = (fracPart + '00000').slice(0, 5);
  const base4 = Number(intPart) * 10000 + Number(padded.slice(0, 4));
  const roundUp = Number(padded[4]) >= 5 ? 1 : 0;
  return (neg ? -1 : 1) * (base4 + roundUp);
}

export function centsToNumber(cents4: number): number {
  return cents4 / 10000;
}

export function isBlankOrPlaceholder(value: string | null | undefined): boolean {
  if (!value) return true;
  const t = value.trim();
  return t === '' || t === '-' || t === '--' || t.toUpperCase() === 'N/A' || t.toUpperCase() === 'NULL';
}

export function parseContactLines(raw: string | null | undefined): ContactLine[] {
  if (!raw) return [];
  const lines = raw.split(/\r?\n/);
  const result: ContactLine[] = [];

  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) continue;

    let print = true;
    const noPrintMatch = line.match(/\s*\[noprint\]\s*$/i);
    if (noPrintMatch) {
      print = false;
      line = line.slice(0, noPrintMatch.index).trim();
    }

    let label: string | null = null;
    const labelMatch = line.match(/\s+\(([^()]+)\)\s*$/);
    if (labelMatch) {
      label = labelMatch[1].trim();
      line = line.slice(0, labelMatch.index).trim();
    }

    if (line) {
      result.push({ value: line, label, print });
    }
  }

  return result;
}
