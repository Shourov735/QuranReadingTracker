export type TranslationKey =
  | 'bengali_zakaria'
  | 'bengali_rwwad'
  | 'bengali_mokhtasar';

export interface TranslationInfo {
  key: TranslationKey;
  label: string;
  version: string;
  attribution: string;
}

export const TRANSLATIONS: TranslationInfo[] = [
  {
    key: 'bengali_zakaria',
    label: 'আবু বকর যাকারিয়া',
    version: '1.1.1',
    attribution: 'বাংলা অনুবাদ - আবু বকর যাকারিয়া, সংস্করণ 1.1.1। উৎস: QuranEnc.com',
  },
  {
    key: 'bengali_rwwad',
    label: 'রোওয়াদ ট্রান্সলেশন সেন্টার',
    version: '1.1.4',
    attribution: 'বাংলা অনুবাদ - রোওয়াদ ট্রান্সলেশন সেন্টার, সংস্করণ 1.1.4। উৎস: QuranEnc.com',
  },
  {
    key: 'bengali_mokhtasar',
    label: 'আল-মুখতাসার (তাফসীর)',
    version: '1.0.0',
    attribution:
      'আল-মুখতাসার, তাফসীর সেন্টার ফর কুরআনিক স্টাডিজ, সংস্করণ 1.0.0। QuranEnc.com থেকে নেওয়া',
  },
];

export const DEFAULT_TRANSLATION_KEY: TranslationKey = 'bengali_zakaria';

export function getTranslationInfo(key: TranslationKey): TranslationInfo {
  const info = TRANSLATIONS.find((translation) => translation.key === key);
  return info ?? TRANSLATIONS[0];
}

export function isTranslationKey(value: unknown): value is TranslationKey {
  return TRANSLATIONS.some((translation) => translation.key === value);
}

export interface AyatContent {
  sura: number;
  aya: number;
  arabicText: string;
  translation: string;
  footnotes: string | null;
}

export interface SurahContent {
  translationKey: TranslationKey;
  version: string;
  surah: number;
  fetchedAt: string;
  ayat: AyatContent[];
}
