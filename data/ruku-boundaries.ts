import boundariesData from './ruku-boundaries.json';

export interface RukuRange {
  ruku: number;
  startAyat: number;
  endAyat: number;
}

interface SurahRukus {
  surah: number;
  rukus: RukuRange[];
}

interface RukuBoundariesData {
  source: string;
  license: string;
  sourceUrl: string;
  totalRukus: number;
  surahs: SurahRukus[];
}

const DATA = boundariesData as RukuBoundariesData;

export const RUKU_BOUNDARIES_SOURCE = DATA.source;
export const RUKU_BOUNDARIES_LICENSE = DATA.license;
export const TOTAL_RUKUS = DATA.totalRukus;

export function getRukuRange(surah: number, ruku: number): RukuRange {
  const surahRukus = DATA.surahs[surah - 1];
  if (!surahRukus || surahRukus.surah !== surah) {
    throw new Error(`No ruku boundary data for Surah ${surah}.`);
  }
  const range = surahRukus.rukus[ruku - 1];
  if (!range || range.ruku !== ruku) {
    throw new Error(`No ruku ${ruku} boundary data for Surah ${surah}.`);
  }
  return range;
}

export function getAllRukuRanges(): SurahRukus[] {
  return DATA.surahs;
}
