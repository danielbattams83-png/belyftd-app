import catalogSnapshot from '../models/course-catalog.json';
import {AudioTrack} from '../models/app.models';
import {tier1AudioStoragePath} from './course-assets';
import {productionMentorForLabel} from './production-mentors';

interface Tier1Voice {
  languageCode: string;
  language: string;
  mentorName: string;
}

// Live Tier 1 Modules 1–5 audio: audio/modules/module-XX/unit-YY/{lang}.mp3
const TIER1_VOICES: readonly Tier1Voice[] = [
  {languageCode: 'en', language: 'English', mentorName: 'Hannah'},
  {languageCode: 'es-419', language: 'Spanish', mentorName: 'Hannah'},
  {languageCode: 'fr', language: 'French', mentorName: 'Steve'},
  {languageCode: 'zh-CN', language: 'Mandarin', mentorName: 'Liam'},
  {languageCode: 'yue-HK', language: 'Cantonese', mentorName: 'Sophie'},
  {languageCode: 'sw', language: 'Swahili', mentorName: 'Omari'},
  {languageCode: 'pt-BR', language: 'Portuguese', mentorName: 'Omari'},
  {languageCode: 'pcm', language: 'Nigerian Pidgin', mentorName: 'Amara'},
  {languageCode: 'id', language: 'Indonesian', mentorName: 'Budi'},
  {languageCode: 'ms-MY', language: 'Malaysian', mentorName: 'Budi'},
  {languageCode: 'ja', language: 'Japanese', mentorName: 'Kenji'},
  {languageCode: 'ja', language: 'Japanese', mentorName: 'Aoi'},
  {languageCode: 'hi', language: 'Hindi', mentorName: 'Vikram'},
  {languageCode: 'ta', language: 'Tamil', mentorName: 'Vikram'},
  {languageCode: 'it', language: 'Italian', mentorName: 'Elena'},
  {languageCode: 'el', language: 'Greek', mentorName: 'Mateo'},
  {languageCode: 'ru', language: 'Russian', mentorName: 'Alexei'},
];

const TIER1_MODULES = catalogSnapshot.filter(module => {
  const number = Number(String(module.id).replace(/^module-/, ''));
  return number >= 1 && number <= 5;
});

export function isTier1CourseModule(moduleId: string): boolean {
  const number = Number(String(moduleId).replace(/^module-/, ''));
  return number >= 1 && number <= 5;
}

export function tier1RecordingsForUnit(moduleId: string, unitId: string): AudioTrack[] {
  const moduleNumber = String(moduleId).replace(/^module-/, '').padStart(2, '0');
  const unitNumber = String(unitId).replace(/^unit-/, '').padStart(2, '0');
  return VERIFIED_MENTOR_RECORDINGS.filter(track =>
    track.audioUrl?.includes(`/module-${moduleNumber}/unit-${unitNumber}/`));
}

export const VERIFIED_MENTOR_RECORDINGS: AudioTrack[] = TIER1_MODULES.flatMap(module => {
  const moduleNumber = Number(module.id.replace(/^module-/, ''));
  return module.units.flatMap(unit => {
    const unitNumber = Number(unit.id.replace(/^unit-/, ''));
    return TIER1_VOICES.map(voice => {
      const path = tier1AudioStoragePath(moduleNumber, unitNumber, voice.languageCode);
      return {
        id: `${path}#${voice.mentorName}`,
        audioUrl: path,
        title: unit.title,
        speaker: `${voice.mentorName} - ${voice.language}`,
        mentorName: voice.mentorName,
        language: voice.language,
        languageCode: voice.languageCode,
        speakerRole: 'Course mentor',
        speakerAvatar: productionMentorForLabel(voice.mentorName)?.avatar || '/logo.png',
        category: 'Mindset' as const,
        duration: 'Listen',
        durationSec: 0,
        transcript: '',
        moodTags: [],
        likes: 0,
        isFavorite: false,
      };
    });
  });
});
