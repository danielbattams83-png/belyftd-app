import {TestBed} from '@angular/core/testing';
import {signal} from '@angular/core';
import {PostAuthOnboardingWizardComponent} from './post-auth-onboarding-wizard.component';
import {FirebaseService} from '../services/firebase.service';
import {MentorshipDataService} from '../services/mentorship-data.service';
import {APP_LANGUAGES, UserPreferencesService} from '../services/user-preferences.service';

describe('PostAuthOnboardingWizardComponent', () => {
  const mentors = signal<any[]>([
    {id: 'kenji', name: 'Kenji', title: 'Mentor', avatar: '', languages: ['Japanese', 'English'], recommendedFor: [], ageBrackets: []},
    {id: 'budi', name: 'Budi', title: 'Mentor', avatar: '', languages: ['Indonesian', 'Malaysian'], recommendedFor: [], ageBrackets: []},
    {id: 'steve', name: 'Steve', title: 'Mentor', avatar: '', languages: ['English'], recommendedFor: [], ageBrackets: []},
  ]);
  const userProfile = signal<any>({preferredLanguage: 'Indonesian', secondaryLanguage: 'Malay'});
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PostAuthOnboardingWizardComponent],
      providers: [
        {provide: FirebaseService, useValue: {userProfile, currentUser: () => null, saveUserOnboardingDraft: vi.fn().mockResolvedValue(undefined)}},
        {provide: MentorshipDataService, useValue: {mentors, userProfile: signal({name: 'Learner'})}},
        {provide: UserPreferencesService, useValue: {languages: APP_LANGUAGES}},
      ],
    });
  });

  it('steps forward and back, offers 15 languages, and prioritizes native and second-language mentors', () => {
    const fixture = TestBed.createComponent(PostAuthOnboardingWizardComponent);
    const component = fixture.componentInstance;
    component.setAgeBracket('18-24'); component.setCountry('Australia'); component.setAvatar('avatar');
    component.nextStep();
    expect(component.step()).toBe(2);
    component.toggleFocusArea('Mindset'); component.nextStep();
    expect(component.step()).toBe(3);
    expect(component.recommendedMentors().slice(0, 2).map(item => item.mentor.id)).toEqual(['budi', 'kenji']);
    component.previousStep();
    expect(component.step()).toBe(2);
    expect(component.languages).toHaveLength(15);
  });

  it('emits close without leaving the wizard stuck', async () => {
    const component = TestBed.createComponent(PostAuthOnboardingWizardComponent).componentInstance;
    const closed = vi.fn(); component.closed.subscribe(closed);
    component.closeWizard();
    await Promise.resolve();
    expect(closed).toHaveBeenCalledOnce();
  });
});
