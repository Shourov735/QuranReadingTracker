import type { DailyHadith } from '../types/hadith';

export function dailyHadithIndex(dateKey: string, totalItems: number): number {
  if (totalItems <= 0) {
    return 0;
  }
  let hash = 0;
  for (let index = 0; index < dateKey.length; index += 1) {
    hash = (hash * 31 + dateKey.charCodeAt(index)) >>> 0;
  }
  return hash % totalItems;
}

export function parseHadithResponse(payload: unknown, dateKey: string): DailyHadith | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return null;
  }
  const raw = payload as Record<string, unknown>;
  const id = typeof raw.id === 'string' || typeof raw.id === 'number' ? String(raw.id) : null;
  if (
    id === null ||
    typeof raw.title !== 'string' ||
    typeof raw.hadeeth !== 'string' ||
    raw.hadeeth.trim().length === 0
  ) {
    return null;
  }
  return {
    id,
    date: dateKey,
    title: raw.title.trim(),
    hadeeth: raw.hadeeth.trim(),
    attribution: typeof raw.attribution === 'string' ? raw.attribution.trim() : '',
    grade: typeof raw.grade === 'string' ? raw.grade.trim() : '',
    explanation: typeof raw.explanation === 'string' ? raw.explanation.trim() : '',
  };
}

export function parseHadithListMeta(payload: unknown): { totalItems: number } | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return null;
  }
  const meta = (payload as Record<string, unknown>).meta;
  if (typeof meta !== 'object' || meta === null || Array.isArray(meta)) {
    return null;
  }
  const total = (meta as Record<string, unknown>).total_items;
  const totalItems = typeof total === 'number' ? total : Number(total);
  return Number.isInteger(totalItems) && totalItems > 0 ? { totalItems } : null;
}

export function parseHadithListFirstId(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
    return null;
  }
  const data = (payload as Record<string, unknown>).data;
  if (!Array.isArray(data) || data.length === 0) {
    return null;
  }
  const first = data[0];
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    return null;
  }
  const id = (first as Record<string, unknown>).id;
  return typeof id === 'string' || typeof id === 'number' ? String(id) : null;
}

export function isDailyHadith(value: unknown, dateKey: string): value is DailyHadith {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    candidate.date === dateKey &&
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    typeof candidate.hadeeth === 'string' &&
    candidate.hadeeth.length > 0 &&
    typeof candidate.attribution === 'string' &&
    typeof candidate.grade === 'string' &&
    typeof candidate.explanation === 'string'
  );
}
