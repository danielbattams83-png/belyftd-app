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

  it('offers the 15 course languages and persists primary, secondary, and birthday choices', async () => {
    const preferences = TestBed.inject(UserPreferencesService);
    expect(APP_LANGUAGES).toHaveLength(15);
    await preferences.setPrimaryLanguage('Indonesian');
    await preferences.setSecondaryLanguage('Malay');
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
});
