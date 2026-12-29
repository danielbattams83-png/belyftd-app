import {MENTOR_VOICES} from './mentor-voices';

export interface CourseReadingLanguage {
  code: string;
  label: string;
  folder: string;
}

export const COURSE_READING_LANGUAGES: readonly CourseReadingLanguage[] = [
  {folder: 'english-master', code: 'en', label: 'English'},
  {folder: 'zh-Hans_Mandarin', code: 'zh-CN', label: 'Mandarin'},
  {folder: 'yue-Hant-HK_Cantonese', code: 'yue-HK', label: 'Cantonese'},
  {folder: 'sw_Swahili', code: 'sw', label: 'Swahili'},
  {folder: 'pt-BR_Portuguese', code: 'pt-BR', label: 'Portuguese'},
  {folder: 'es-419_Spanish', code: 'es-419', label: 'Spanish'},
  {folder: 'fr_French', code: 'fr', label: 'French'},
  {folder: 'pcm_Nigerian-Pidgin', code: 'pcm', label: 'Nigerian Pidgin'},
  {folder: 'id_Indonesian', code: 'id', label: 'Indonesian'},
  {folder: 'ms-MY_Malay', code: 'ms-MY', label: 'Malay'},
  {folder: 'ja_Japanese', code: 'ja', label: 'Japanese'},
  {folder: 'hi_Hindi', code: 'hi', label: 'Hindi'},
  {folder: 'ta_Tamil', code: 'ta', label: 'Tamil'},
  {folder: 'it_Italian', code: 'it', label: 'Italian'},
  {folder: 'el_Greek', code: 'el', label: 'Greek'},
  {folder: 'ru_Russian', code: 'ru', label: 'Russian'},
];

const LANGUAGE_LABELS: Record<string, string> = {
  English: 'English', 'English (Indian)': 'English', Mandarin: 'Mandarin', Cantonese: 'Cantonese',
  Swahili: 'Swahili', Portuguese: 'Portuguese', Spanish: 'Spanish', French: 'French',
  'Nigerian Pidgin': 'Nigerian Pidgin', Indonesian: 'Indonesian', 'Bahasa Indonesia': 'Indonesian',
  Malaysian: 'Malay', Malay: 'Malay', Japanese: 'Japanese', Hindi: 'Hindi', Tamil: 'Tamil', Italian: 'Italian', Greek: 'Greek',
  Russian: 'Russian',
};

export function courseReadingLanguageForCode(code: string): CourseReadingLanguage | undefined {
  const normalized = code.toLowerCase();
  return COURSE_READING_LANGUAGES.find(language => language.code.toLowerCase() === normalized ||
    (language.code === 'en' && normalized.startsWith('en-')) ||
    (language.code === 'zh-CN' && ['zh', 'zh-hans', 'cmn', 'mandarin'].includes(normalized)));
}

export function courseReadingLanguageForLabel(label: string): CourseReadingLanguage | undefined {
  const canonical = LANGUAGE_LABELS[label] ?? label;
  return COURSE_READING_LANGUAGES.find(language => language.label === canonical);
}

export function mentorReadingLanguages(mentorIds: readonly string[], preferredCodes: readonly string[] = []): CourseReadingLanguage[] {
  const mentors = new Set(mentorIds.map(id => id.toLowerCase()));
  const voices = MENTOR_VOICES.filter(voice => !mentors.size || mentors.has(voice.mentorId));
  const available = new Set(voices.map(voice => courseReadingLanguageForLabel(voice.language)?.code).filter((code): code is string => !!code));
  const languages = COURSE_READING_LANGUAGES.filter(language => available.has(language.code));
  if (!preferredCodes.length) return languages;
  const preferred = preferredCodes
    .map(code => languages.find(language => language.code === code))
    .filter((language): language is CourseReadingLanguage => !!language);
  const preferredSet = new Set(preferred.map(language => language.code));
  return [...preferred, ...languages.filter(language => !preferredSet.has(language.code))];
}
