import { describe, expect, it } from 'vitest';
import { getAllSurahs } from '../data/quran-metadata';
import {
  TOTAL_RUKUS,
  getAllRukuRanges,
  getRukuRange,
} from '../data/ruku-boundaries';
import {
  dailyHadithIndex,
  isDailyHadith,
  parseHadithListFirstId,
  parseHadithListMeta,
  parseHadithResponse,
} from '../domain/hadith-logic';

describe('ruku boundaries', () => {
  it('covers all 556 rukus with per-surah counts matching metadata', () => {
    expect(TOTAL_RUKUS).toBe(556);
    const all = getAllRukuRanges();
    expect(all).toHaveLength(114);
    expect(all.reduce((sum, surah) => sum + surah.rukus.length, 0)).toBe(556);
    const surahs = getAllSurahs();
    all.forEach((surahRukus, index) => {
      expect(surahRukus.surah).toBe(index + 1);
      expect(surahRukus.rukus).toHaveLength(surahs[index].totalRuku);
    });
  });

  it('partitions every surah ayat exactly once, in order', () => {
    const surahs = getAllSurahs();
    for (const surahRukus of getAllRukuRanges()) {
      const totalAyat = surahs[surahRukus.surah - 1].totalAyat;
      expect(surahRukus.rukus[0].startAyat).toBe(1);
      expect(surahRukus.rukus[surahRukus.rukus.length - 1].endAyat).toBe(totalAyat);
      surahRukus.rukus.forEach((range, index) => {
        expect(range.ruku).toBe(index + 1);
        expect(range.endAyat).toBeGreaterThanOrEqual(range.startAyat);
        if (index > 0) {
          expect(range.startAyat).toBe(surahRukus.rukus[index - 1].endAyat + 1);
        }
      });
    }
  });

  it('returns known ranges and rejects unknown ones', () => {
    expect(getRukuRange(1, 1)).toEqual({ ruku: 1, startAyat: 1, endAyat: 7 });
    expect(getRukuRange(2, 1).startAyat).toBe(1);
    expect(getRukuRange(2, 2).startAyat).toBe(8);
    expect(getRukuRange(114, 1)).toEqual({ ruku: 1, startAyat: 1, endAyat: 6 });
    expect(() => getRukuRange(1, 2)).toThrow();
    expect(() => getRukuRange(115, 1)).toThrow();
  });
});

describe('hadith logic', () => {
  it('seeds a stable daily index within range', () => {
    const first = dailyHadithIndex('2026-12-27', 689);
    expect(first).toBe(dailyHadithIndex('2026-12-27', 689));
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(689);
    expect(dailyHadithIndex('2026-12-28', 689)).not.toBe(first);
    expect(dailyHadithIndex('2026-12-27', 0)).toBe(0);
  });

  it('parses list meta and first id', () => {
    const payload = {
      data: [{ id: '5907', title: 't' }],
      meta: { current_page: '1', last_page: 689, total_items: 689, per_page: '1' },
    };
    expect(parseHadithListMeta(payload)).toEqual({ totalItems: 689 });
    expect(parseHadithListFirstId(payload)).toBe('5907');
    expect(parseHadithListMeta({ meta: {} })).toBeNull();
    expect(parseHadithListFirstId({ data: [] })).toBeNull();
  });

  it('parses a hadith and rejects malformed payloads', () => {
    const hadith = parseHadithResponse(
      {
        id: '5907',
        title: 'title',
        hadeeth: 'text',
        attribution: 'সহীহ বুখারী ও মুসলিম',
        grade: 'সহীহ',
        explanation: 'why',
      },
      '2026-12-27',
    );
    expect(hadith?.attribution).toBe('সহীহ বুখারী ও মুসলিম');
    expect(hadith && isDailyHadith(hadith, '2026-12-27')).toBe(true);
    expect(hadith && isDailyHadith(hadith, '2026-12-28')).toBe(false);
    expect(parseHadithResponse({ id: '1', title: 't', hadeeth: '' }, '2026-12-27')).toBeNull();
    expect(parseHadithResponse(null, '2026-12-27')).toBeNull();
  });
});
