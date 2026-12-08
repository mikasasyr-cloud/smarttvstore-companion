import { isBlankOrPlaceholder } from './decimal';

export function normalizePanelCode(raw: string | null | undefined): string {
  if (isBlankOrPlaceholder(raw)) return '';
  return raw!
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase();
}

export function extractPanelMatchKeys(raw: string | null | undefined): string[] {
  if (isBlankOrPlaceholder(raw)) return [];
  const keys = new Set<string>();
  const exact = raw!.trim().toLowerCase().replace(/\s+/g, '');
  if (exact) keys.add(exact);

  const stripped = normalizePanelCode(raw);
  if (stripped) keys.add(stripped);

  const strippedRaw = raw!
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ');
  for (const seg of strippedRaw.split(/[,;|/\r\n]+/)) {
    const clean = seg.replace(/\s+/g, '').trim().toLowerCase();
    if (clean.length >= 3) keys.add(clean);
  }
  return Array.from(keys);
}

export function doPanelCodesMatch(
  tvPanel: string | null | undefined,
  panelId1: string | null | undefined,
  panelId2: string | null | undefined,
): boolean {
  const tvKeys = extractPanelMatchKeys(tvPanel);
  if (tvKeys.length === 0) return false;

  const targetKeys = new Set<string>([
    ...extractPanelMatchKeys(panelId1),
    ...extractPanelMatchKeys(panelId2),
  ]);
  if (targetKeys.size === 0) return false;

  return tvKeys.some((k) => targetKeys.has(k));
}
