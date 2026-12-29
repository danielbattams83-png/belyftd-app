import {TestBed} from '@angular/core/testing';
import {signal} from '@angular/core';
import {provideRouter} from '@angular/router';
import {ProfileModalComponent} from './profile-modal.component';
import {FirebaseService} from '../services/firebase.service';
import {MentorshipDataService} from '../services/mentorship-data.service';
import {ThemeAccessibilityService} from '../services/theme-accessibility.service';
import {DailyMessageSchedulerService} from '../services/daily-message-scheduler.service';
import {CurriculumService} from '../services/curriculum.service';
import {UserPreferencesService} from '../services/user-preferences.service';
import {APP_LANGUAGES} from '../services/user-preferences.service';

describe('ProfileModalComponent close behavior', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [ProfileModalComponent],
    providers: [
      provideRouter([]),
      {provide: FirebaseService, useValue: {userProfile: signal(null), currentUser: () => null, subscriptionTier: signal(null), hasActiveSession: () => false, loadUserProfileForSession: vi.fn().mockResolvedValue(null)}},
      {provide: MentorshipDataService, useValue: {userProfile: signal({name: 'Learner', avatar: '', gradeOrAge: 'Adult', country: 'Australia', role: 'student', streakDays: 0, focusAreas: []}), mentors: signal([])}},
      {provide: ThemeAccessibilityService, useValue: {theme: signal('light'), highContrast: signal(false), fontSize: signal('normal'), saveFeedback: signal(''), toggleTheme: vi.fn(), toggleHighContrast: vi.fn(), setFontSize: vi.fn(), announce: vi.fn()}},
      {provide: DailyMessageSchedulerService, useValue: {notificationsEnabled: signal(false), notificationStatus: signal(null), saving: signal(false), toggleNotifications: vi.fn()}},
      {provide: CurriculumService, useValue: {modules: signal([]), isCompleted: vi.fn(() => false)}},
      {provide: UserPreferencesService, useValue: {languages: APP_LANGUAGES, primaryLanguage: signal('Russian'), primaryLanguageCode: signal('ru'), primaryLanguageChosen: signal(true), secondaryLanguage: signal('Cantonese'), secondaryLanguageCode: signal('yue-HK'), saveFeedback: signal(''), saving: signal(false), lifeLessonsViewed: signal(0), lifeLessonsCompleted: signal(0), dailyMessagesUsedToday: signal(0), dailyMessageQuota: 1, birthdayDay: signal(3), birthdayMonth: signal(4), birthdayDayOptions: () => [1, 2, 3, 4], months: [{value: 4, label: 'April', days: 30}], setPrimaryLanguage: vi.fn(), setSecondaryLanguage: vi.fn(), setBirthday: vi.fn(), hydrateFromProfile: vi.fn(), saveCurrentPreferences: vi.fn()}},
    ],
  }));

  it('closes only when the backdrop itself is clicked and closes on Escape', () => {
    const component = TestBed.createComponent(ProfileModalComponent).componentInstance;
    const close = vi.fn(); component.closeModal.subscribe(close);
    const backdrop = document.createElement('div');
    component.closeFromBackdrop({target: document.createElement('button'), currentTarget: backdrop} as unknown as MouseEvent);
    expect(close).not.toHaveBeenCalled();
    component.closeFromBackdrop({target: backdrop, currentTarget: backdrop} as unknown as MouseEvent);
    component.onEscape();
    expect(close).toHaveBeenCalledTimes(2);
  });

  it('renders all profile language options as primitive codes with readable labels', () => {
    const fixture = TestBed.createComponent(ProfileModalComponent);
    fixture.detectChanges();
    const primary = fixture.nativeElement.querySelector('#profile-language') as HTMLSelectElement;
    const secondary = fixture.nativeElement.querySelector('#profile-language-secondary') as HTMLSelectElement;
    const expectedCodes = ['en', 'zh-CN', 'yue-HK', 'sw', 'pt-BR', 'es-419', 'fr', 'pcm', 'id', 'ms-MY', 'ja', 'hi', 'ta', 'it', 'el', 'ru'];
    expect(Array.from(primary.options).slice(1).map(option => option.value)).toEqual(expectedCodes);
    expect(Array.from(secondary.options).slice(1).map(option => option.value)).toEqual(expectedCodes);
    expect(Array.from(primary.options).some(option => option.text.includes('[object Object]'))).toBe(false);
    expect(secondary.disabled).toBe(false);
  });

  it('shows saved language and birthday values in the Settings selects after reopen', () => {
    const first = TestBed.createComponent(ProfileModalComponent);
    first.detectChanges();
    first.destroy();
    const second = TestBed.createComponent(ProfileModalComponent);
    second.detectChanges();
    const primary = second.nativeElement.querySelector('#profile-language') as HTMLSelectElement;
    const secondary = second.nativeElement.querySelector('#profile-language-secondary') as HTMLSelectElement;
    const month = second.nativeElement.querySelector('#profile-birthday-month') as HTMLSelectElement;
    const day = second.nativeElement.querySelector('#profile-birthday-day') as HTMLSelectElement;
    expect(primary.value).toBe('ru');
    expect(primary.selectedOptions[0]?.textContent).toContain('Russian');
    expect(secondary.value).toBe('yue-HK');
    expect(secondary.selectedOptions[0]?.textContent).toContain('Cantonese');
    expect(month.value).toBe('4');
    expect(day.value).toBe('3');
  });
});
