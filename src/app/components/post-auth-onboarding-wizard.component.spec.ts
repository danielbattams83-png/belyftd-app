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
  const saveDraft = vi.fn().mockResolvedValue(undefined);
  beforeEach(() => {
    saveDraft.mockClear();
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [PostAuthOnboardingWizardComponent],
      providers: [
        {provide: FirebaseService, useValue: {userProfile, currentUser: () => ({uid: 'test-user'}), saveUserOnboardingDraft: saveDraft}},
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
    expect(component.languages.map(language => language.name)).toEqual(['English', 'Mandarin', 'Cantonese', 'Swahili', 'Portuguese', 'Spanish', 'French', 'Nigerian Pidgin', 'Indonesian', 'Malay', 'Japanese', 'Hindi', 'Tamil', 'Italian', 'Greek']);
  });

  it('emits close without leaving the wizard stuck', async () => {
    const component = TestBed.createComponent(PostAuthOnboardingWizardComponent).componentInstance;
    const closed = vi.fn(); component.closed.subscribe(closed);
    component.closeWizard();
    await Promise.resolve();
    expect(closed).toHaveBeenCalledOnce();
  });

  it('saves focus, mentor, and language changes as drafts', async () => {
    const component = TestBed.createComponent(PostAuthOnboardingWizardComponent).componentInstance;
    component.toggleFocusArea('Mindset');
    component.setPreferredLanguage('Japanese');
    component.setSecondaryLanguage('English');
    component.toggleMentor('kenji');
    await vi.waitFor(() => expect(saveDraft).toHaveBeenCalledTimes(4));
    expect(saveDraft).toHaveBeenCalledWith(expect.objectContaining({preferredLanguage: 'Japanese', secondaryLanguage: 'English'}));
    expect(saveDraft.mock.calls.some(([data]) => data.focusAreas?.includes('Mindset'))).toBe(true);
    expect(saveDraft.mock.calls.some(([data]) => data.selectedMentorIds?.includes('kenji'))).toBe(true);
  });
});
