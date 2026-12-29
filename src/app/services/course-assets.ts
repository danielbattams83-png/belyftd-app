import {canonicalMentorLanguage, tier1MentorForLanguage} from './mentor-voices';
import {productionMentorForLabel} from './production-mentors';
export type CourseMediaType = 'audio' | 'video';

export function buildCourseMediaStoragePath(
  moduleId: string,
  unitId: string,
  mediaType: CourseMediaType,
  avatarId: string,
  extension: string
): string {
  const pathSegments = [moduleId, unitId, avatarId];
  if (pathSegments.some(segment =>
    !segment || segment === '.' || segment === '..' || !/^[A-Za-z0-9_.-]+$/.test(segment)
  )) {
    throw new Error('Course media path identifiers must be non-empty path segments.');
  }
  const normalizedExtension = extension.replace(/^\./, '');
  if (!/^[a-zA-Z0-9]+$/.test(normalizedExtension)) {
    throw new Error('Course media extension must contain only letters and numbers.');
  }

  return `course-content/${moduleId}/${unitId}/${mediaType}/${avatarId}.${normalizedExtension}`;
}

/** Normalize ingested labels without inventing a mentor or language. */
export function parseMentorLabel(label: string): {mentorName: string; language: string} {
  const match = label.trim().match(/^(.+?)\s*(?:\(([^)]+)\)| - (.+))$/);
  const mentorName = productionMentorForLabel(label)?.name ?? (match?.[1] ?? label).trim();
  const rawLanguage = (match?.[2] ?? match?.[3] ?? (mentorName === 'Hannah' ? 'English' : mentorName === 'Steve' ? 'French' : '')).trim();
  const language = rawLanguage ? canonicalMentorLanguage(rawLanguage) : 'Language not specified';
  return {mentorName, language};
}

export function isProductionMentorVariant(label: string): boolean {
  const parsed = parseMentorLabel(label);
  const assignment = tier1MentorForLanguage(parsed.language);
  const mentor = productionMentorForLabel(label);
  if (!mentor) return false;
  if (mentor.id === 'aoi') return parsed.language === 'Japanese';
  return !!assignment || mentor.languages.includes(parsed.language);
}

export interface CourseAudioPath {
  moduleId: string;
  unitId: string;
  storagePath: string;
  languageCode?: string;
}

const LEGACY_AUDIO_PATH = /^course-content\/(module-[1-9][0-9]*)\/(unit-[1-9][0-9]*)\/audio\/[^/]+\.mp3$/;
const TIER1_AUDIO_PATH = /^audio\/modules\/module-(\d{2})\/unit-(\d{2})\/([A-Za-z0-9-]+)\.mp3$/;

export function padCourseNumber(value: number): string {
  return String(value).padStart(2, '0');
}

export function tier1AudioStoragePath(moduleNumber: number, unitNumber: number, languageCode: string): string {
  return `audio/modules/module-${padCourseNumber(moduleNumber)}/unit-${padCourseNumber(unitNumber)}/${languageCode}.mp3`;
}

export function parseCourseAudioPath(path: string | undefined): CourseAudioPath | null {
  const storagePath = path?.trim() ?? '';
  const legacy = LEGACY_AUDIO_PATH.exec(storagePath);
  if (legacy) return {moduleId: legacy[1], unitId: legacy[2], storagePath};
  const tier1 = TIER1_AUDIO_PATH.exec(storagePath);
  if (!tier1) return null;
  const moduleNumber = Number(tier1[1]);
  const unitNumber = Number(tier1[2]);
  if (moduleNumber < 1 || moduleNumber > 5 || unitNumber < 1) return null;
  return {moduleId: `module-${moduleNumber}`, unitId: `unit-${unitNumber}`, storagePath, languageCode: tier1[3]};
}
