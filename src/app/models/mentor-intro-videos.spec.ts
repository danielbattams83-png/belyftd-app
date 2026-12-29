import {PRODUCTION_MENTORS} from '../services/production-mentors';
import {
  MENTOR_INTRO_VIDEOS,
  defaultMentorIntro,
  mentorIntroForLanguage,
  mentorIntrosForMentor,
} from './mentor-intro-videos';

describe('mentor intro videos', () => {
  it('maps all 16 Tier 1 languages to public App_Videos URLs and mentor posters', () => {
    expect(MENTOR_INTRO_VIDEOS).toHaveLength(16);
    expect(MENTOR_INTRO_VIDEOS.map(video => video.lang)).toEqual([
      'en', 'es-419', 'fr', 'it', 'pcm', 'pt-BR', 'ru', 'sw', 'el', 'hi', 'ta', 'id', 'ms-MY', 'ja', 'zh-CN', 'yue-HK',
    ]);
    for (const video of MENTOR_INTRO_VIDEOS) {
      const mentor = PRODUCTION_MENTORS.find(item => item.id === video.mentorId);
      expect(video.storagePath).toBe(`App_Videos/mentor-intros/${video.lang}.mp4`);
      expect(video.videoUrl).toContain(`App_Videos%2Fmentor-intros%2F${video.lang}.mp4`);
      expect(video.poster).toBe(mentor?.avatar);
    }
  });

  it('falls back to the English Hannah intro when the language is unmapped', () => {
    expect(mentorIntroForLanguage('').mentorId).toBe('hannah');
    expect(mentorIntroForLanguage('de').lang).toBe('en');
    expect(mentorIntroForLanguage('fr').mentorId).toBe('steve');
  });

  it('defaults bilingual mentor cards to the active language when it matches', () => {
    expect(mentorIntrosForMentor('hannah').map(video => video.lang)).toEqual(['en', 'es-419']);
    expect(defaultMentorIntro('hannah', 'es-419')?.lang).toBe('es-419');
    expect(defaultMentorIntro('omari', 'sw')?.lang).toBe('sw');
    expect(defaultMentorIntro('budi', 'ms-MY')?.lang).toBe('ms-MY');
    expect(defaultMentorIntro('vikram', 'ta')?.lang).toBe('ta');
    expect(defaultMentorIntro('hannah', 'fr')?.lang).toBe('en');
    expect(defaultMentorIntro('aoi', 'ja')).toBeUndefined();
  });
});
