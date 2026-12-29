import {TestBed} from '@angular/core/testing';
import {signal} from '@angular/core';
import {FirebaseService} from './firebase.service';
import {APP_LANGUAGES, UserPreferencesService} from './user-preferences.service';

describe('UserPreferencesService profile preferences', () => {
  const profile = signal<any>(null);
  const savePreferenceFields = vi.fn().mockResolvedValue(true);

  beforeEach(() => {
    profile.set(null);
    savePreferenceFields.mockClear();
    localStorage.clear();
    TestBed.configureTestingModule({providers: [{provide: FirebaseService, useValue: {userProfile: profile, savePreferenceFields}}]});
  });

  it('offers the 16 course languages and persists primary, secondary, and birthday choices', async () => {
    const preferences = TestBed.inject(UserPreferencesService);
    expect(APP_LANGUAGES).toHaveLength(16);
    expect(APP_LANGUAGES.some(language => language.code === 'ru' && language.name === 'Russian')).toBe(true);
    expect(preferences.primaryLanguageCode()).toBe('');
    expect(preferences.primaryLanguageChosen()).toBe(false);
    await preferences.setPrimaryLanguage('sw');
    expect(preferences.primaryLanguage()).toBe('Swahili');
    expect(preferences.primaryLanguageCode()).toBe('sw');
    await preferences.setPrimaryLanguage('Indonesian');
    await preferences.setSecondaryLanguage('ms-MY');
    await preferences.setPrimaryLanguage('ru');
    expect(preferences.primaryLanguage()).toBe('Russian');
    expect(preferences.primaryLanguageCode()).toBe('ru');
    await preferences.setPrimaryLanguage('Indonesian');
    await preferences.setBirthday(7, 12);
    expect(preferences.primaryLanguage()).toBe('Indonesian');
    expect(preferences.secondaryLanguage()).toBe('Malay');
    expect(savePreferenceFields).toHaveBeenLastCalledWith({birthdayMonth: 7, birthdayDay: 12});
    expect(preferences.saveFeedback()).toContain('Saved');
  });

  it('normalizes legacy language names and shows today usage against the daily quota', () => {
    localStorage.setItem('belyftd_primary_language', 'Malaysian');
    const preferences = TestBed.inject(UserPreferencesService);
    expect(preferences.primaryLanguage()).toBe('Malay');
    expect(preferences.dailyMessageQuota).toBe(1);
    expect(preferences.dailyMessagesUsedToday()).toBe(0);
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    preferences.markDailyMessageRead(date);
    expect(preferences.dailyMessagesUsedToday()).toBe(1);
    expect(savePreferenceFields).toHaveBeenCalledWith({dailyMessageReadDates: [date]});
  });

  it('does not claim a cloud save when Firestore rejects the preference write', async () => {
    savePreferenceFields.mockResolvedValueOnce(false);
    const preferences = TestBed.inject(UserPreferencesService);
    await preferences.setPrimaryLanguage('sw');
    expect(preferences.saveFeedback()).toContain('Could not save to your profile');
    expect(preferences.saveFeedback()).not.toContain('Saved to your profile');
  });

  it('rehydrates language and birthday from the saved profile after a reopen', () => {
    const preferences = TestBed.inject(UserPreferencesService);
    preferences.hydrateFromProfile({preferredLanguage: 'Russian', secondaryLanguage: 'Cantonese', birthdayMonth: 4, birthdayDay: 3});
    expect(preferences.primaryLanguageCode()).toBe('ru');
    expect(preferences.secondaryLanguageCode()).toBe('yue-HK');
    expect(preferences.birthdayMonth()).toBe(4);
    expect(preferences.birthdayDay()).toBe(3);
  });
});
