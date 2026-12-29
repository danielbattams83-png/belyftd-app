import {AudioTrack} from '../models/app.models';
import {parseCourseAudioPath, parseMentorLabel} from './course-assets';
import {languageCodeFor, TIER1_LANGUAGE_MENTORS} from './mentor-voices';

export type UnitAudioTrack = Record<string, string | undefined>;

export interface MentorAudioUnit {
  moduleId: string;
  unitId: string;
  audioTracks: UnitAudioTrack;
}

export function hasDualLanguageAudio(audio: UnitAudioTrack | undefined, mentorId: string): boolean {
  if (!audio) return false;
  const codes = TIER1_LANGUAGE_MENTORS.filter(voice => voice.mentorId === mentorId.toLowerCase()).map(voice => voice.code === 'pt-BR' ? 'pt' : voice.code === 'zh-CN' ? 'zh' : voice.code === 'yue-HK' ? 'yue' : voice.code === 'es-419' ? 'es' : voice.code === 'ms-MY' ? 'ms' : voice.code);
  const present = codes.filter(code => !!audio[code]?.trim());
  return codes.length > 1 ? present.length >= 2 : present.length === 1;
}

// Only group real course paths; languages from different units or mentors never form a pair.
export function mentorAudioUnits(tracks: readonly AudioTrack[], mentorId: string): MentorAudioUnit[] {
  const units = new Map<string, MentorAudioUnit>();
  for (const track of tracks) {
    const mentor = track.mentorName ?? parseMentorLabel(track.speaker).mentorName;
    if (mentor.toLowerCase() !== mentorId.toLowerCase()) continue;
    const parsed = parseCourseAudioPath(track.audioUrl);
    const language = languageCodeFor(track.language ?? parseMentorLabel(track.speaker).language);
    if (!parsed || !language) continue;
    const key = `${parsed.moduleId}/${parsed.unitId}`;
    const unit = units.get(key) ?? {moduleId: parsed.moduleId, unitId: parsed.unitId, audioTracks: {}};
    unit.audioTracks[language] = parsed.storagePath;
    units.set(key, unit);
  }
  return [...units.values()].sort((a, b) => a.moduleId.localeCompare(b.moduleId, undefined, {numeric: true})
    || a.unitId.localeCompare(b.unitId, undefined, {numeric: true}));
}

export function getDefaultUnitForMentor(mentorId: string, tracks: readonly AudioTrack[]): MentorAudioUnit | undefined {
  const units = mentorAudioUnits(tracks, mentorId);
  return units.find(unit => hasDualLanguageAudio(unit.audioTracks, mentorId)) ?? units[0];
}
