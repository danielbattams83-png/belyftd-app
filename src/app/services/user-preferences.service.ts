import {Injectable, computed, effect, inject, signal, untracked} from '@angular/core';
import {FirebaseService} from './firebase.service';
import {countCompletedLifeLessons} from './curriculum.service';

export interface AppLanguage {
  code: string;
  name: string;
  codes: readonly string[];
}

/** Spoken-language options. `codes` are the BCP-47 tags a caption track may use. */
export const APP_LANGUAGES: readonly AppLanguage[] = [
  {code: 'en', name: 'English', codes: ['en', 'en-us', 'en-gb', 'en-au']},
  {code: 'zh-CN', name: 'Mandarin', codes: ['zh', 'zh-hans', 'zh-cn', 'cmn']},
  {code: 'yue-HK', name: 'Cantonese', codes: ['yue', 'zh-hk', 'zh-yue']},
  {code: 'sw', name: 'Swahili', codes: ['sw', 'sw-ke', 'sw-tz']},
  {code: 'pt-BR', name: 'Portuguese', codes: ['pt', 'pt-br', 'pt-pt']},
  {code: 'es-419', name: 'Spanish', codes: ['es', 'es-es', 'es-mx', 'es-419']},
  {code: 'fr', name: 'French', codes: ['fr', 'fr-fr', 'fr-ca']},
  {code: 'pcm', name: 'Nigerian Pidgin', codes: ['pcm']},
  {code: 'id', name: 'Indonesian', codes: ['id', 'id-id']},
  {code: 'ms-MY', name: 'Malay', codes: ['ms', 'ms-my']},
  {code: 'ja', name: 'Japanese', codes: ['ja', 'ja-jp']},
  {code: 'hi', name: 'Hindi', codes: ['hi', 'hi-in']},
  {code: 'ta', name: 'Tamil', codes: ['ta', 'ta-in']},
  {code: 'it', name: 'Italian', codes: ['it', 'it-it']},
  {code: 'el', name: 'Greek', codes: ['el', 'el-gr']},
  {code: 'ru', name: 'Russian', codes: ['ru', 'ru-ru']},
];

export const BIRTHDAY_MONTHS = [
  {value: 1, label: 'January', days: 31},
  {value: 2, label: 'February', days: 29},
  {value: 3, label: 'March', days: 31},
  {value: 4, label: 'April', days: 30},
  {value: 5, label: 'May', days: 31},
  {value: 6, label: 'June', days: 30},
  {value: 7, label: 'July', days: 31},
  {value: 8, label: 'August', days: 31},
  {value: 9, label: 'September', days: 30},
  {value: 10, label: 'October', days: 31},
  {value: 11, label: 'November', days: 30},
  {value: 12, label: 'December', days: 31},
] as const;

const PRIMARY_KEY = 'belyftd_primary_language';
const SECONDARY_KEY = 'belyftd_secondary_language';
const BIRTHDAY_KEY = 'belyftd_birthday';
const VIEWED_LESSONS_KEY = 'belyftd_life_lessons_viewed';
const DAILY_READS_KEY = 'belyftd_daily_messages_read';
const SAVED_MESSAGES_KEY = 'belyftd_saved_daily_messages';

const languageNames = new Set(APP_LANGUAGES.map(language => language.name));
const LEGACY_LANGUAGE_NAMES: Record<string, string> = {'Malaysian': 'Malay', 'Bahasa Gaul': 'Indonesian'};

function knownLanguage(value: string | null | undefined): string {
  if (!value) return 'English';
  const byCode = APP_LANGUAGES.find(language => language.code.toLowerCase() === value.toLowerCase());
  if (byCode) return byCode.name;
  const normalized = LEGACY_LANGUAGE_NAMES[value] ?? value;
  return languageNames.has(normalized) ? normalized : 'English';
}

function localDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function readList(key: string): string[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

function writeList(key: string, values: readonly string[]): void {
  if (typeof localStorage === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(values));
}

function normalizeSavedDays(values: readonly unknown[]): number[] {
  const days = values
    .map(value => typeof value === 'number' ? value : Number(value))
    .filter(day => Number.isInteger(day) && day >= 1 && day <= 366);
  return [...new Set(days)].sort((left, right) => left - right);
}

function sameDays(left: readonly number[], right: readonly number[]): boolean {
  return left.length === right.length && left.every((day, index) => day === right[index]);
}

function lifeLessonKey(value: string): string | null {
  return value.match(/life-\d+/)?.[0] ?? null;
}

/** Profile language, birthday, caption language, and the counts behind the progress cards. */
@Injectable({providedIn: 'root'})
export class UserPreferencesService {
  private readonly firebase = inject(FirebaseService);
  private readonly watchedVideos = new WeakSet<HTMLVideoElement>();

  readonly languages = APP_LANGUAGES;
  readonly months = BIRTHDAY_MONTHS;
  readonly saving = signal(false);
  readonly saveFeedback = signal('');
  readonly primaryLanguage = signal('English');
  readonly primaryLanguageChosen = signal(false);
  readonly secondaryLanguage = signal('');
  readonly birthdayMonth = signal<number | null>(null);
  readonly birthdayDay = signal<number | null>(null);
  readonly viewedLifeLessons = signal<string[]>([]);
  readonly dailyMessageReads = signal<string[]>([]);
  readonly savedDailyMessages = signal<number[]>([]);
  private appliedRemoteSaved: string | null = null;

  readonly birthdayDayOptions = computed(() => {
    const month = this.months.find(item => item.value === this.birthdayMonth());
    const days = month?.days ?? 31;
    return Array.from({length: days}, (_, index) => index + 1);
  });

  readonly lifeLessonsCompleted = computed(() => countCompletedLifeLessons(new Set(this.firebase.userProfile()?.completedCourses ?? [])));

  readonly lifeLessonsViewed = computed(() => {
    const completed = (this.firebase.userProfile()?.completedCourses ?? [])
      .map(lifeLessonKey)
      .filter((id): id is string => id !== null);
    return new Set([...this.viewedLifeLessons(), ...completed]).size;
  });

  readonly dailyMessageQuota = 1;
  readonly dailyMessagesUsedToday = computed(() => this.dailyMessageReads().includes(localDateKey()) ? 1 : 0);
  readonly dailyMessagesRead = this.dailyMessagesUsedToday;
  readonly primaryLanguageCode = computed(() => {
    const profileLanguage = this.firebase.userProfile()?.preferredLanguage;
    if (!this.primaryLanguageChosen() && !profileLanguage) return '';
    const name = this.primaryLanguageChosen() ? this.primaryLanguage() : knownLanguage(profileLanguage);
    return this.languages.find(language => language.name === name)?.code ?? '';
  });
  readonly secondaryLanguageCode = computed(() => this.languages.find(language => language.name === this.secondaryLanguage())?.code ?? '');

  readonly dailyMessageStreak = computed(() => {
    const profile = this.firebase.userProfile();
    return profile?.streak ?? profile?.streakDays ?? 0;
  });

  constructor() {
    if (typeof window !== 'undefined') {
      this.primaryLanguage.set(knownLanguage(localStorage.getItem(PRIMARY_KEY)));
      this.primaryLanguageChosen.set(localStorage.getItem(PRIMARY_KEY) !== null);
      const secondary = localStorage.getItem(SECONDARY_KEY) || '';
      this.secondaryLanguage.set(languageNames.has(secondary) ? secondary : '');
      const birthday = localStorage.getItem(BIRTHDAY_KEY) || '';
      const [month, day] = birthday.split('-').map(part => Number(part));
      if (month >= 1 && month <= 12) this.birthdayMonth.set(month);
      if (day >= 1 && day <= 31) this.birthdayDay.set(day);
      this.viewedLifeLessons.set(readList(VIEWED_LESSONS_KEY));
      this.dailyMessageReads.set(readList(DAILY_READS_KEY));
      this.savedDailyMessages.set(normalizeSavedDays(readList(SAVED_MESSAGES_KEY)));
      document.addEventListener('loadedmetadata', event => {
        if (event.target instanceof HTMLVideoElement) this.applyCaptions(event.target);
      }, true);
    }

    effect(() => {
      const profile = this.firebase.userProfile();
      if (!profile) return;
      const remote = normalizeSavedDays(profile.savedDailyMessages ?? []);
      const stamp = remote.join(',');
      if (stamp === this.appliedRemoteSaved) return;
      this.appliedRemoteSaved = stamp;
      const local = untracked(() => this.savedDailyMessages());
      const merged = normalizeSavedDays([...local, ...remote]);
      if (!sameDays(merged, local)) {
        this.savedDailyMessages.set(merged);
        writeList(SAVED_MESSAGES_KEY, merged.map(String));
      }
      if (!sameDays(merged, remote)) {
        void this.firebase.savePreferenceFields({savedDailyMessages: merged});
      }
    });

    effect(() => {
      const profile = this.firebase.userProfile();
      if (!profile || typeof localStorage === 'undefined') return;
      if (Array.isArray(profile.dailyMessageReadDates)) {
        const localReads = untracked(() => this.dailyMessageReads());
        const remoteReads = profile.dailyMessageReadDates.filter((date): date is string => typeof date === 'string');
        const sortedRemoteReads = [...remoteReads].sort();
        const mergedReads = [...new Set([...localReads, ...remoteReads])].sort();
        if (mergedReads.length !== localReads.length || mergedReads.some((date, index) => date !== localReads[index])) {
          this.dailyMessageReads.set(mergedReads);
          writeList(DAILY_READS_KEY, mergedReads);
        }
        if (mergedReads.length !== sortedRemoteReads.length || mergedReads.some((date, index) => date !== sortedRemoteReads[index])) {
          void this.firebase.savePreferenceFields({dailyMessageReadDates: mergedReads});
        }
      }
      this.hydrateFromProfile(profile);
    });

    effect(() => {
      this.primaryLanguage();
      if (typeof document === 'undefined') return;
      const language = this.languages.find(item => item.name === this.primaryLanguage()) ?? this.languages[0];
      document.documentElement.lang = language.codes[0];
      document.documentElement.dataset['captionLanguage'] = language.name;
      document.querySelectorAll('video').forEach(video => this.applyCaptions(video));
    });
  }

  setPrimaryLanguage(language: string): Promise<void> {
    const next = language ? knownLanguage(language) : '';
    this.primaryLanguage.set(next || 'English');
    this.primaryLanguageChosen.set(!!next);
    if (typeof localStorage !== 'undefined') {
      if (next) localStorage.setItem(PRIMARY_KEY, next);
      else localStorage.removeItem(PRIMARY_KEY);
    }
    if (!next || this.secondaryLanguage() === next) {
      this.secondaryLanguage.set('');
      if (typeof localStorage !== 'undefined') localStorage.removeItem(SECONDARY_KEY);
    }
    return this.persistPreferenceFields({preferredLanguage: next, ...(this.secondaryLanguage() === '' ? {secondaryLanguage: ''} : {})});
  }

  setSecondaryLanguage(language: string): Promise<void> {
    const normalized = knownLanguage(language);
    const next = language && normalized !== this.primaryLanguage() ? normalized : '';
    this.secondaryLanguage.set(next);
    if (typeof localStorage !== 'undefined') localStorage.setItem(SECONDARY_KEY, next);
    return this.persistPreferenceFields({secondaryLanguage: next});
  }

  setBirthday(month: number | null, day: number | null): Promise<void> {
    const validMonth = this.months.find(item => item.value === month) ?? null;
    const nextMonth = validMonth?.value ?? null;
    const maxDay = validMonth?.days ?? 0;
    const nextDay = nextMonth && day && day >= 1 && day <= maxDay ? day : null;
    this.setBirthdayState(nextMonth, nextDay);
    return this.persistPreferenceFields({birthdayMonth: nextMonth, birthdayDay: nextDay});
  }

  markLifeLessonViewed(id: string): void {
    const key = lifeLessonKey(id);
    if (!key || this.viewedLifeLessons().includes(key)) return;
    const next = [...this.viewedLifeLessons(), key];
    this.viewedLifeLessons.set(next);
    writeList(VIEWED_LESSONS_KEY, next);
  }

  toggleSavedDailyMessage(day: number): void {
    if (!Number.isInteger(day) || day < 1) return;
    const current = this.savedDailyMessages();
    const next = current.includes(day)
      ? current.filter(item => item !== day)
      : [...current, day].sort((left, right) => left - right);
    this.savedDailyMessages.set(next);
    this.appliedRemoteSaved = next.join(',');
    writeList(SAVED_MESSAGES_KEY, next.map(String));
    void this.persistPreferenceFields({savedDailyMessages: next});
  }

  markDailyMessageRead(date = localDateKey()): void {
    if (this.dailyMessageReads().includes(date)) return;
    const next = [...this.dailyMessageReads(), date];
    this.dailyMessageReads.set(next);
    writeList(DAILY_READS_KEY, next);
    void this.persistPreferenceFields({dailyMessageReadDates: next});
  }

  private saveSequence = 0;

  private setBirthdayState(month: number | null, day: number | null): void {
    const validMonth = this.months.find(item => item.value === month) ?? null;
    const maxDay = validMonth?.days ?? 0;
    const nextDay = validMonth && day && day >= 1 && day <= maxDay ? day : null;
    this.birthdayMonth.set(validMonth?.value ?? null);
    this.birthdayDay.set(nextDay);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(BIRTHDAY_KEY, validMonth && nextDay
        ? `${String(validMonth.value).padStart(2, '0')}-${String(nextDay).padStart(2, '0')}` : '');
    }
  }

  async saveCurrentPreferences(): Promise<void> {
    await this.persistPreferenceFields({
      preferredLanguage: this.primaryLanguageChosen() ? this.primaryLanguage() : '',
      secondaryLanguage: this.secondaryLanguage(),
      birthdayMonth: this.birthdayMonth(),
      birthdayDay: this.birthdayDay(),
    });
  }

  hydrateFromProfile(profile: {preferredLanguage?: string; secondaryLanguage?: string; birthdayMonth?: number | null; birthdayDay?: number | null} | null): void {
    if (!profile) return;
    if (profile.preferredLanguage) {
      const primary = knownLanguage(profile.preferredLanguage);
      this.primaryLanguage.set(primary);
      this.primaryLanguageChosen.set(true);
      if (typeof localStorage !== 'undefined') localStorage.setItem(PRIMARY_KEY, primary);
    }
    if (typeof profile.secondaryLanguage === 'string') {
      const secondary = profile.secondaryLanguage ? knownLanguage(profile.secondaryLanguage) : '';
      const next = secondary === this.primaryLanguage() ? '' : secondary;
      this.secondaryLanguage.set(next);
      if (typeof localStorage !== 'undefined') localStorage.setItem(SECONDARY_KEY, next);
    }
    if (profile.birthdayMonth !== undefined || profile.birthdayDay !== undefined) {
      this.setBirthdayState(profile.birthdayMonth ?? null, profile.birthdayDay ?? null);
    }
  }

  private async persistPreferenceFields(fields: Parameters<FirebaseService['savePreferenceFields']>[0]): Promise<void> {
    const sequence = ++this.saveSequence;
    this.saving.set(true);
    this.saveFeedback.set('Saving…');
    let synced = false;
    try { synced = await this.firebase.savePreferenceFields(fields); }
    catch { synced = false; }
    if (sequence !== this.saveSequence) return;
    this.saving.set(false);
    this.saveFeedback.set(synced ? 'Saved to your profile.' : 'Could not save to your profile. Check your connection and try again.');
  }

  /** Show the caption track for the primary language, or English when that track is missing. */
  applyCaptions(video: HTMLVideoElement): void {
    const language = this.languages.find(item => item.name === this.primaryLanguage()) ?? this.languages[0];
    video.lang = language.codes[0];
    if (!this.watchedVideos.has(video) && typeof video.textTracks?.addEventListener === 'function') {
      this.watchedVideos.add(video);
      video.textTracks.addEventListener('addtrack', () => this.applyCaptions(video));
    }
    const tracks = [...video.textTracks].filter(track => track.kind === 'subtitles' || track.kind === 'captions');
    if (!tracks.length) return;
    const chosen = tracks.find(track => this.trackMatches(track, this.primaryLanguage()))
      ?? tracks.find(track => this.trackMatches(track, 'English'));
    for (const track of tracks) track.mode = track === chosen ? 'showing' : 'disabled';
  }

  private trackMatches(track: TextTrack, languageName: string): boolean {
    const language = this.languages.find(item => item.name === languageName);
    if (!language) return false;
    const code = track.language.toLowerCase();
    const label = track.label.toLowerCase();
    if (label === language.name.toLowerCase()) return true;
    if (language.codes.includes(code)) return true;
    const base = language.codes[0];
    if (base.includes('-')) return false;
    return code.startsWith(`${base}-`) && !APP_LANGUAGES.some(other => other.name !== language.name && other.codes.includes(code));
  }
}
