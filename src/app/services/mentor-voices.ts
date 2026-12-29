import {AudioTrack} from '../models/app.models';

/** One speakable language for a mentor, and the ElevenLabs voice the selector must request. */
export interface MentorVoice {
  mentorId: string;
  language: string;
  languageCode: string;
  voiceId: string;
}

/**
 * Roster voice map. `languageCode` is the BCP-47 tag sent to ElevenLabs.
 * `voiceId` is the voice the generator must use for that mentor and language.
 */
/** Canonical Tier 1 language → primary mentor. Aoi is an optional Japanese co-host and is not listed here. */
export const TIER1_LANGUAGE_MENTORS: readonly {code: string; language: string; mentorId: string; mentorName: string}[] = [
  {code: 'en', language: 'English', mentorId: 'hannah', mentorName: 'Hannah'},
  {code: 'es-419', language: 'Spanish', mentorId: 'hannah', mentorName: 'Hannah'},
  {code: 'fr', language: 'French', mentorId: 'steve', mentorName: 'Steve'},
  {code: 'it', language: 'Italian', mentorId: 'elena', mentorName: 'Elena'},
  {code: 'pcm', language: 'Nigerian Pidgin', mentorId: 'amara', mentorName: 'Amara'},
  {code: 'pt-BR', language: 'Portuguese', mentorId: 'omari', mentorName: 'Omari'},
  {code: 'sw', language: 'Swahili', mentorId: 'omari', mentorName: 'Omari'},
  {code: 'ru', language: 'Russian', mentorId: 'alexei', mentorName: 'Alexei'},
  {code: 'el', language: 'Greek', mentorId: 'mateo', mentorName: 'Mateo'},
  {code: 'hi', language: 'Hindi', mentorId: 'vikram', mentorName: 'Vikram'},
  {code: 'ta', language: 'Tamil', mentorId: 'vikram', mentorName: 'Vikram'},
  {code: 'id', language: 'Indonesian', mentorId: 'budi', mentorName: 'Budi'},
  {code: 'ms-MY', language: 'Malay', mentorId: 'budi', mentorName: 'Budi'},
  {code: 'ja', language: 'Japanese', mentorId: 'kenji', mentorName: 'Kenji'},
  {code: 'zh-CN', language: 'Mandarin', mentorId: 'liam', mentorName: 'Liam'},
  {code: 'yue-HK', language: 'Cantonese', mentorId: 'sophie', mentorName: 'Sophie'},
];

export const MENTOR_VOICES: readonly MentorVoice[] = [
  {mentorId: 'hannah', language: 'English', languageCode: 'en', voiceId: 'hannah-en'},
  {mentorId: 'hannah', language: 'Spanish', languageCode: 'es', voiceId: 'hannah-es'},
  {mentorId: 'steve', language: 'French', languageCode: 'fr', voiceId: 'steve-fr'},
  {mentorId: 'elena', language: 'Italian', languageCode: 'it', voiceId: 'elena-it'},
  {mentorId: 'amara', language: 'Nigerian Pidgin', languageCode: 'pcm', voiceId: 'amara-pcm'},
  {mentorId: 'omari', language: 'Portuguese', languageCode: 'pt', voiceId: 'omari-pt'},
  {mentorId: 'omari', language: 'Swahili', languageCode: 'sw', voiceId: 'omari-sw'},
  {mentorId: 'alexei', language: 'Russian', languageCode: 'ru', voiceId: 'alexei-ru'},
  {mentorId: 'mateo', language: 'Greek', languageCode: 'el', voiceId: 'mateo-el'},
  {mentorId: 'vikram', language: 'Hindi', languageCode: 'hi', voiceId: 'vikram-hi'},
  {mentorId: 'vikram', language: 'Tamil', languageCode: 'ta', voiceId: 'vikram-ta'},
  {mentorId: 'budi', language: 'Indonesian', languageCode: 'id', voiceId: 'budi-id'},
  {mentorId: 'budi', language: 'Malay', languageCode: 'ms', voiceId: 'budi-ms'},
  {mentorId: 'kenji', language: 'Japanese', languageCode: 'ja', voiceId: 'kenji-ja'},
  {mentorId: 'liam', language: 'Mandarin', languageCode: 'zh', voiceId: 'liam-zh'},
  {mentorId: 'sophie', language: 'Cantonese', languageCode: 'yue', voiceId: 'sophie-yue'},
  {mentorId: 'aoi', language: 'Japanese', languageCode: 'ja', voiceId: 'aoi-ja'},
  // Legacy voice ids kept so older recordings can still resolve a playable voice.
  {mentorId: 'steve', language: 'English', languageCode: 'en', voiceId: 'steve-en'},
  {mentorId: 'sophie', language: 'Mandarin', languageCode: 'zh', voiceId: 'sophie-zh'},
  {mentorId: 'elena', language: 'Greek', languageCode: 'el', voiceId: 'elena-el'},
  {mentorId: 'elena', language: 'English', languageCode: 'en', voiceId: 'elena-en'},
  {mentorId: 'mateo', language: 'Spanish', languageCode: 'es', voiceId: 'mateo-es'},
  {mentorId: 'mateo', language: 'Italian', languageCode: 'it', voiceId: 'mateo-it'},
];

const LANGUAGE_ALIASES: Record<string, string> = {
  en: 'English', english: 'English',
  fr: 'French', french: 'French',
  es: 'Spanish', spanish: 'Spanish',
  zh: 'Mandarin', chinese: 'Mandarin', mandarin: 'Mandarin',
  yue: 'Cantonese', cantonese: 'Cantonese',
  sw: 'Swahili', swahili: 'Swahili', kiswahili: 'Swahili',
  pt: 'Portuguese', portuguese: 'Portuguese',
  pcm: 'Nigerian Pidgin', pidgin: 'Nigerian Pidgin', 'nigerian pidgin': 'Nigerian Pidgin',
  id: 'Indonesian', indonesian: 'Indonesian',
  ms: 'Malay', malaysian: 'Malay', malay: 'Malay', 'ms-my': 'Malay', 'bahasa malaysia': 'Malay', 'bahasa melayu': 'Malay',
  'bahasa indonesia': 'Indonesian',
  'bahasa gaul': 'Indonesian', 'id-gaul': 'Indonesian',
  ja: 'Japanese', japanese: 'Japanese',
  hi: 'Hindi', hindi: 'Hindi',
  ta: 'Tamil', tamil: 'Tamil',
  it: 'Italian', italian: 'Italian',
  el: 'Greek', greek: 'Greek',
  ru: 'Russian', russian: 'Russian',
  'en-in': 'English (Indian)', 'english (indian)': 'English (Indian)',
};

export function mentorLanguages(mentorId: string): string[] {
  const assigned = TIER1_LANGUAGE_MENTORS.filter(item => item.mentorId === mentorId).map(item => item.language);
  return mentorId === 'aoi' ? ['Japanese'] : assigned;
}

export function tier1MentorForLanguage(language: string): {mentorId: string; mentorName: string; language: string; code: string} | undefined {
  const name = canonicalMentorLanguage(language);
  const code = language.trim().toLowerCase();
  return TIER1_LANGUAGE_MENTORS.find(item => item.language === name || item.code.toLowerCase() === code);
}

export function canonicalMentorLabel(language: string): string {
  const assignment = tier1MentorForLanguage(language);
  return assignment ? `${assignment.mentorName} - ${assignment.language}` : language;
}

export function canonicalMentorLanguage(value: string): string {
  const key = value.trim().toLowerCase();
  return LANGUAGE_ALIASES[key] ?? value.trim();
}

export function mentorVoice(mentorId: string, language: string): MentorVoice | undefined {
  const name = canonicalMentorLanguage(language);
  return MENTOR_VOICES.find(voice => voice.mentorId === mentorId.toLowerCase() && voice.language === name);
}

export function languageCodeFor(language: string): string | undefined {
  return MENTOR_VOICES.find(voice => voice.language === canonicalMentorLanguage(language))?.languageCode;
}

/** Attach the roster language code and ElevenLabs voice id for the selected mentor language. */
export function withMentorVoice(track: AudioTrack): AudioTrack {
  const voice = mentorVoice(track.mentorName ?? '', track.language ?? '');
  return voice ? {...track, language: voice.language, languageCode: voice.languageCode, voiceId: voice.voiceId} : track;
}
