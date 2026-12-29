import {PRODUCTION_MENTORS} from '../services/production-mentors';

export interface MentorIntroVideo {
  lang: string;
  mentorId: string;
  videoUrl: string;
  storagePath: string;
  poster: string;
  languageLabel: string;
}

const BUCKET = 'belyft-d-app.firebasestorage.app';

const INTRO_SEEDS: readonly {lang: string; mentorId: string; languageLabel: string}[] = [
  {lang: 'en', mentorId: 'hannah', languageLabel: 'English'},
  {lang: 'es-419', mentorId: 'hannah', languageLabel: 'Spanish'},
  {lang: 'fr', mentorId: 'steve', languageLabel: 'French'},
  {lang: 'it', mentorId: 'elena', languageLabel: 'Italian'},
  {lang: 'pcm', mentorId: 'amara', languageLabel: 'Nigerian Pidgin'},
  {lang: 'pt-BR', mentorId: 'omari', languageLabel: 'Portuguese'},
  {lang: 'ru', mentorId: 'alexei', languageLabel: 'Russian'},
  {lang: 'sw', mentorId: 'omari', languageLabel: 'Swahili'},
  {lang: 'el', mentorId: 'mateo', languageLabel: 'Greek'},
  {lang: 'hi', mentorId: 'vikram', languageLabel: 'Hindi'},
  {lang: 'ta', mentorId: 'vikram', languageLabel: 'Tamil'},
  {lang: 'id', mentorId: 'budi', languageLabel: 'Indonesian'},
  {lang: 'ms-MY', mentorId: 'budi', languageLabel: 'Malay'},
  {lang: 'ja', mentorId: 'kenji', languageLabel: 'Japanese'},
  {lang: 'zh-CN', mentorId: 'liam', languageLabel: 'Mandarin'},
  {lang: 'yue-HK', mentorId: 'sophie', languageLabel: 'Cantonese'},
];

const INTRO_CACHE_VERSION: Record<string, string> = {
  'pt-BR': '2',
  sw: '2',
};

export function mentorIntroPublicUrl(storagePath: string): string {
  const lang = storagePath.match(/mentor-intros\/([^/]+)\.mp4$/)?.[1];
  const version = lang ? INTRO_CACHE_VERSION[lang] : undefined;
  return `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(storagePath)}?alt=media${version ? `&v=${version}` : ''}`;
}

function posterForMentor(mentorId: string): string {
  return PRODUCTION_MENTORS.find(mentor => mentor.id === mentorId)?.avatar ?? `/assets/mentors/${mentorId}.webp`;
}

export const MENTOR_INTRO_VIDEOS: readonly MentorIntroVideo[] = INTRO_SEEDS.map(seed => {
  const storagePath = `App_Videos/mentor-intros/${seed.lang}.mp4`;
  return {
    lang: seed.lang,
    mentorId: seed.mentorId,
    storagePath,
    videoUrl: mentorIntroPublicUrl(storagePath),
    poster: posterForMentor(seed.mentorId),
    languageLabel: seed.languageLabel,
  };
});

const INTRO_BY_LANG = new Map(MENTOR_INTRO_VIDEOS.map(video => [video.lang, video]));

export function mentorIntroForLanguage(languageCode: string | null | undefined): MentorIntroVideo {
  const code = languageCode?.trim() || 'en';
  return INTRO_BY_LANG.get(code) ?? INTRO_BY_LANG.get('en')!;
}

export function mentorIntrosForMentor(mentorId: string): MentorIntroVideo[] {
  return MENTOR_INTRO_VIDEOS.filter(video => video.mentorId === mentorId);
}

export function defaultMentorIntro(mentorId: string, languageCode: string | null | undefined): MentorIntroVideo | undefined {
  const intros = mentorIntrosForMentor(mentorId);
  if (!intros.length) return undefined;
  const code = languageCode?.trim() || 'en';
  return intros.find(video => video.lang === code) ?? intros[0];
}
