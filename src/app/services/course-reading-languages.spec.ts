import {describe, expect, it} from 'vitest';
import {courseReadingLanguageForCode, courseReadingLanguageForLabel, mentorReadingLanguages} from './course-reading-languages';

describe('translated course language roster', () => {
  it('maps the imported locale codes and labels', () => {
    expect(courseReadingLanguageForCode('es-419')?.label).toBe('Spanish');
    expect(courseReadingLanguageForCode('zh-CN')?.folder).toBe('zh-Hans_Mandarin');
    expect(courseReadingLanguageForCode('yue-HK')?.folder).toBe('yue-Hant-HK_Cantonese');
    expect(courseReadingLanguageForLabel('Malaysian')?.code).toBe('ms-MY');
    expect(courseReadingLanguageForLabel('Malay')?.label).toBe('Malay');
    expect(courseReadingLanguageForCode('ru')?.label).toBe('Russian');
    expect(courseReadingLanguageForLabel('Russian')?.code).toBe('ru');
  });

  it('limits course reading languages to each mentor’s supported voice roster', () => {
    expect(mentorReadingLanguages(['budi']).map(language => language.code)).toEqual(['id', 'ms-MY']);
    expect(mentorReadingLanguages(['kenji']).map(language => language.code)).toEqual(['en', 'ja']);
    expect(mentorReadingLanguages(['alexei']).map(language => language.code)).toEqual(['ru']);
  });

  it('puts the learner primary and second languages ahead of the catalog order', () => {
    expect(mentorReadingLanguages(['alexei', 'sophie']).map(language => language.code)).toEqual(['zh-CN', 'yue-HK', 'ru']);
    expect(mentorReadingLanguages(['alexei', 'sophie'], ['ru', 'yue-HK']).map(language => language.code)).toEqual(['ru', 'yue-HK', 'zh-CN']);
  });
});
