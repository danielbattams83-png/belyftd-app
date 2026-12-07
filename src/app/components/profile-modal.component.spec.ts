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

describe('ProfileModalComponent close behavior', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [ProfileModalComponent],
    providers: [
      provideRouter([]),
      {provide: FirebaseService, useValue: {userProfile: signal(null), currentUser: () => null, hasActiveSession: () => false, loadUserProfileForSession: vi.fn()}},
      {provide: MentorshipDataService, useValue: {userProfile: signal({name: 'Learner'}), mentors: signal([])}},
      {provide: ThemeAccessibilityService, useValue: {}},
      {provide: DailyMessageSchedulerService, useValue: {}},
      {provide: CurriculumService, useValue: {}},
      {provide: UserPreferencesService, useValue: {}},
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
});
