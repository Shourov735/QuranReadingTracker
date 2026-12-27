import { describe, expect, it } from 'vitest';
import {
  isValidSurahContent,
  normalizeAyat,
  parseSurahResponse,
  stripHtmlMarkup,
} from '../domain/translation-logic';
import {
  DEFAULT_TRANSLATION_KEY,
  TRANSLATIONS,
  getTranslationInfo,
  isTranslationKey,
} from '../types/translation';

function surahOnePayload() {
  return {
    result: Array.from({ length: 7 }, (_, index) => ({
      id: index + 1,
      sura: 1,
      aya: index + 1,
      arabic_text: `arabic-${index + 1}`,
      translation: `translation-${index + 1}`,
      footnotes: index === 0 ? '<b>note</b> text' : null,
    })),
  };
}

describe('translation registry', () => {
  it('defaults to Zakaria with Abdullah attribution format', () => {
    expect(DEFAULT_TRANSLATION_KEY).toBe('bengali_zakaria');
    expect(getTranslationInfo('bengali_zakaria').attribution).toBe(
      'বাংলা অনুবাদ - আবু বকর যাকারিয়া, সংস্করণ 1.1.1। উৎস: QuranEnc.com',
    );
    expect(getTranslationInfo('bengali_mokhtasar').attribution).toContain('1.0.0');
    expect(TRANSLATIONS).toHaveLength(3);
    expect(isTranslationKey('bengali_rwwad')).toBe(true);
    expect(isTranslationKey('english_saheeh')).toBe(false);
  });
});

describe('stripHtmlMarkup', () => {
  it('removes tags without changing words', () => {
    expect(stripHtmlMarkup('<b> সূরার নাম: </b> আল-ফাতিহা')).toBe('সূরার নাম: আল-ফাতিহা');
    expect(stripHtmlMarkup('line<br>next &amp; more')).toBe('line\nnext & more');
  });
});

describe('normalizeAyat', () => {
  it('moves the Al-Kahf 18:32 Zakaria translation out of footnotes verbatim', () => {
    const normalized = normalizeAyat('bengali_zakaria', {
      id: '2172',
      sura: '18',
      aya: '32',
      arabic_text: 'arabic',
      translation: '<b> পঞ্চম রুকু’ </b>',
      footnotes: 'আর আপনি তাদের কাছে পেশ করুন দু’ব্যক্তির উপমা',
    });
    expect(normalized?.translation).toBe('আর আপনি তাদের কাছে পেশ করুন দু’ব্যক্তির উপমা');
    expect(normalized?.footnotes).toBeNull();
  });

  it('does not apply the 18:32 fix to other translations or ayat', () => {
    const other = normalizeAyat('bengali_rwwad', {
      sura: 18,
      aya: 32,
      arabic_text: 'arabic',
      translation: 'real translation',
      footnotes: 'a note',
    });
    expect(other?.translation).toBe('real translation');
    expect(other?.footnotes).toBe('a note');
  });

  it('rejects malformed ayat records', () => {
    expect(normalizeAyat('bengali_zakaria', { sura: 1, aya: 1 })).toBeNull();
    expect(
      normalizeAyat('bengali_zakaria', {
        sura: 'x',
        aya: 1,
        arabic_text: 'a',
        translation: 't',
      }),
    ).toBeNull();
  });
});

describe('parseSurahResponse', () => {
  it('accepts a complete surah in order', () => {
    const content = parseSurahResponse('bengali_zakaria', 1, surahOnePayload());
    expect(content?.ayat).toHaveLength(7);
    expect(content?.version).toBe('1.1.1');
    expect(content?.ayat[0].footnotes).toBe('note text');
    expect(content && isValidSurahContent(content, 'bengali_zakaria', 1)).toBe(true);
  });

  it('rejects incomplete, out-of-order, or wrong-surah responses', () => {
    const incomplete = surahOnePayload();
    incomplete.result.pop();
    expect(parseSurahResponse('bengali_zakaria', 1, incomplete)).toBeNull();

    const shuffled = surahOnePayload();
    [shuffled.result[0], shuffled.result[1]] = [shuffled.result[1], shuffled.result[0]];
    expect(parseSurahResponse('bengali_zakaria', 1, shuffled)).toBeNull();

    expect(parseSurahResponse('bengali_zakaria', 2, surahOnePayload())).toBeNull();
    expect(parseSurahResponse('bengali_zakaria', 1, { result: 'nope' })).toBeNull();
    expect(parseSurahResponse('bengali_zakaria', 1, null)).toBeNull();
  });

  it('rejects cached content from an older translation version', () => {
    const content = parseSurahResponse('bengali_zakaria', 1, surahOnePayload());
    expect(content).not.toBeNull();
    if (content) {
      expect(isValidSurahContent({ ...content, version: '1.0.0' }, 'bengali_zakaria', 1)).toBe(
        false,
      );
      expect(isValidSurahContent(content, 'bengali_rwwad', 1)).toBe(false);
    }
  });
});
