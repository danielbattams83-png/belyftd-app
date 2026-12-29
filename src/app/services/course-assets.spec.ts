import {buildCourseMediaStoragePath, parseMentorLabel, isProductionMentorVariant} from './course-assets';

describe('buildCourseMediaStoragePath', () => {
  it('builds the expected course-content path for audio and video assets', () => {
    expect(buildCourseMediaStoragePath('hope', 'identity', 'audio', 'hannah', '.mp3'))
      .toBe('course-content/hope/identity/audio/hannah.mp3');
    expect(buildCourseMediaStoragePath('hope', 'identity', 'video', 'hannah', 'mp4'))
      .toBe('course-content/hope/identity/video/hannah.mp4');
  });

  it('rejects identifiers that could escape their path segment', () => {
    expect(() => buildCourseMediaStoragePath('hope', '../identity', 'audio', 'hannah', 'mp3'))
      .toThrow('Course media path identifiers must be non-empty path segments.');
  });
});

describe('production mentor labels', () => {
  it('uses the confirmed language for Hannah and Steve', () => {
    expect(parseMentorLabel('Hannah')).toEqual({mentorName: 'Hannah', language: 'English'});
    expect(parseMentorLabel('Steve')).toEqual({mentorName: 'Steve', language: 'French'});
  });
  it('normalizes all multilingual mentor variants', () => {
    expect(parseMentorLabel('Sophie (english)')).toEqual({mentorName: 'Sophie', language: 'English'});
    expect(parseMentorLabel('Sophie (chinese)')).toEqual({mentorName: 'Sophie', language: 'Mandarin'});
    expect(parseMentorLabel('Omari (swahili)')).toEqual({mentorName: 'Omari', language: 'Swahili'});
    expect(parseMentorLabel('Omari - English')).toEqual({mentorName: 'Omari', language: 'English'});
  });
});

it('rejects placeholder mentors and unsupported production languages', () => {
  expect(isProductionMentorVariant('Marcus (English)')).toBe(false);
  expect(isProductionMentorVariant('Sophie (Swahili)')).toBe(true);
  expect(isProductionMentorVariant('Omari (Chinese)')).toBe(true);
  expect(isProductionMentorVariant('Sophie (EN)')).toBe(true);
  expect(isProductionMentorVariant('Sophie (english)')).toBe(true);
  for (const label of ['Hannah', 'Steve', 'Sophie (Cantonese)', 'Omari (SW)', 'Omari (Portuguese)']) {
    expect(isProductionMentorVariant(label)).toBe(true);
  }
});
