import {TestBed} from '@angular/core/testing';
import {signal} from '@angular/core';
import {PostAuthOnboardingWizardComponent} from './post-auth-onboarding-wizard.component';
import {FirebaseService} from '../services/firebase.service';
import {MentorshipDataService} from '../services/mentorship-data.service';
import {APP_LANGUAGES, UserPreferencesService} from '../services/user-preferences.service';

describe('PostAuthOnboardingWizardComponent', () => {
  const mentors = signal<any[]>([
    {id: 'hannah', name: 'Hannah', title: 'Mentor', avatar: '', languages: ['English', 'Spanish'], recommendedFor: [], ageBrackets: []},
    {id: 'alexei', name: 'Alexei', title: 'Mentor', avatar: '', languages: ['Russian'], recommendedFor: [], ageBrackets: []},
    {id: 'sophie', name: 'Sophie', title: 'Mentor', avatar: '', languages: ['Cantonese'], recommendedFor: [], ageBrackets: []},
    {id: 'mateo', name: 'Mateo', title: 'Mentor', avatar: '', languages: ['Greek'], recommendedFor: [], ageBrackets: []},
    {id: 'elena', name: 'Elena', title: 'Mentor', avatar: '', languages: ['Italian'], recommendedFor: [], ageBrackets: []},
    {id: 'omari', name: 'Omari', title: 'Mentor', avatar: '', languages: ['Portuguese', 'Swahili'], recommendedFor: [], ageBrackets: []},
    {id: 'kenji', name: 'Kenji', title: 'Mentor', avatar: '', languages: ['Japanese'], recommendedFor: [], ageBrackets: []},
    {id: 'budi', name: 'Budi', title: 'Mentor', avatar: '', languages: ['Indonesian', 'Malay'], recommendedFor: [], ageBrackets: []},
    {id: 'steve', name: 'Steve', title: 'Mentor', avatar: '', languages: ['French'], recommendedFor: [], ageBrackets: []},
    {id: 'aoi', name: 'Aoi', title: 'Mentor', avatar: '', languages: ['Japanese'], recommendedFor: [], ageBrackets: []},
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
        {provide: UserPreferencesService, useValue: {languages: APP_LANGUAGES, primaryLanguage: signal(''), primaryLanguageChosen: signal(false), secondaryLanguage: signal(''), setPrimaryLanguage: vi.fn(), setSecondaryLanguage: vi.fn()}},
      ],
    });
  });

  it('steps forward and back, offers 16 languages, and prioritizes native and second-language mentors', () => {
    const fixture = TestBed.createComponent(PostAuthOnboardingWizardComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    const primarySelect = fixture.nativeElement.querySelector('#wizard-primary-language') as HTMLSelectElement;
    const secondSelect = fixture.nativeElement.querySelector('#wizard-secondary-language') as HTMLSelectElement;
    expect(Array.from(primarySelect.options).slice(1).map(option => option.value)).toEqual(['en', 'zh-CN', 'yue-HK', 'sw', 'pt-BR', 'es-419', 'fr', 'pcm', 'id', 'ms-MY', 'ja', 'hi', 'ta', 'it', 'el', 'ru']);
    expect(primarySelect.compareDocumentPosition(secondSelect) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(Array.from(primarySelect.options).some(option => option.text.includes('[object Object]'))).toBe(false);
    component.preferredLanguage.set('');
    component.secondaryLanguage.set('');
    fixture.detectChanges();
    expect(secondSelect.disabled).toBe(true);
    primarySelect.value = 'sw';
    primarySelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(component.preferredLanguage()).toBe('Swahili');
    expect(secondSelect.disabled).toBe(false);
    component.setSecondaryLanguage('sw');
    expect(component.secondaryLanguage()).toBe('');
    component.setPreferredLanguage('id');
    component.setSecondaryLanguage('ms-MY');
    component.setAgeBracket('18-24'); component.setCountry('Australia'); component.setAvatar('avatar');
    component.nextStep();
    expect(component.step()).toBe(2);
    component.toggleFocusArea('Mindset'); component.nextStep();
    expect(component.step()).toBe(3);
    expect(component.matchedMentors().map(item => item.mentor.id)).toEqual(['budi']);
    expect(component.selectedMentorIds()).toEqual(['budi']);
    component.previousStep();
    expect(component.step()).toBe(2);
    expect(component.languages.map(language => language.name)).toEqual(['English', 'Mandarin', 'Cantonese', 'Swahili', 'Portuguese', 'Spanish', 'French', 'Nigerian Pidgin', 'Indonesian', 'Malay', 'Japanese', 'Hindi', 'Tamil', 'Italian', 'Greek', 'Russian']);
  });

  it('emits close without leaving the wizard stuck', async () => {
    const component = TestBed.createComponent(PostAuthOnboardingWizardComponent).componentInstance;
    const closed = vi.fn(); component.closed.subscribe(closed);
    component.closeWizard();
    await Promise.resolve();
    expect(closed).toHaveBeenCalledOnce();
  });

  it('hydrates saved Step 1 preferences when the profile arrives after the wizard opens', () => {
    userProfile.set(null);
    const fixture = TestBed.createComponent(PostAuthOnboardingWizardComponent);
    fixture.detectChanges();
    userProfile.set({ageBracket: '25-34', country: 'Australia', preferredLanguage: 'sw', secondaryLanguage: 'en', avatarUrl: 'saved-avatar'});
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.ageBracket()).toBe('25-34');
    expect(component.country()).toBe('Australia');
    expect(component.country()).toBe('Australia');
    expect(component.preferredLanguage()).toBe('Swahili');
    expect(component.secondaryLanguage()).toBe('English');
    expect(component.avatarUrl()).toBe('saved-avatar');
  });

  it('normalizes a saved AU country code so Step 1 does not fall back to Select country', () => {
    userProfile.set({ageBracket: '25-34', country: 'AU', preferredLanguage: 'ru', secondaryLanguage: 'yue-HK', avatarUrl: 'saved-avatar'});
    const fixture = TestBed.createComponent(PostAuthOnboardingWizardComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(component.ageBracket()).toBe('25-34');
    expect(component.country()).toBe('Australia');
    expect(component.preferredLanguage()).toBe('Russian');
    expect(component.secondaryLanguage()).toBe('Cantonese');
    expect(component.country()).toBe('Australia');
  });

  it('rehydrates saved Step 1 to 3 fields when the Update modal is reopened', () => {
    userProfile.set({
      ageBracket: '35+', country: 'Australia', preferredLanguage: 'Russian', secondaryLanguage: 'Cantonese',
      avatarUrl: 'saved-avatar', focusAreas: ['Coding & Tech', 'Leadership'], selectedMentorIds: ['steve'],
    });
    const first = TestBed.createComponent(PostAuthOnboardingWizardComponent);
    first.detectChanges();
    expect(first.componentInstance.ageBracket()).toBe('35+');
    expect(first.componentInstance.country()).toBe('Australia');
    expect(first.componentInstance.preferredLanguage()).toBe('Russian');
    expect(first.componentInstance.secondaryLanguage()).toBe('Cantonese');
    expect(first.componentInstance.focusAreas()).toEqual(['Coding & Tech', 'Leadership']);
    first.destroy();

    const second = TestBed.createComponent(PostAuthOnboardingWizardComponent);
    second.componentRef.setInput('editMode', true);
    second.detectChanges();
    expect(second.componentInstance.ageBracket()).toBe('35+');
    expect(second.componentInstance.preferredLanguage()).toBe('Russian');
    expect(second.componentInstance.secondaryLanguage()).toBe('Cantonese');
    const age = second.nativeElement.querySelector('select') as HTMLSelectElement;
    const language = second.nativeElement.querySelector('#wizard-primary-language') as HTMLSelectElement;
    const secondary = second.nativeElement.querySelector('#wizard-secondary-language') as HTMLSelectElement;
    expect(age.value).toBe('35+');
    expect(language.selectedOptions[0]?.textContent).toContain('Russian');
    expect(secondary.selectedOptions[0]?.textContent).toContain('Cantonese');
    second.componentInstance.step.set(3);
    second.detectChanges();
    expect(second.nativeElement.textContent).toContain('Save changes');
  });

  it('matches, sorts, and preselects canonical language mentors on Step 3', () => {
    const fixture = TestBed.createComponent(PostAuthOnboardingWizardComponent);
    const component = fixture.componentInstance;
    component.setPreferredLanguage('ru');
    component.setSecondaryLanguage('yue-HK');
    component.step.set(3);
    fixture.detectChanges();
    expect(component.matchedMentors().map(item => item.mentor.id)).toEqual(['alexei', 'sophie']);
    expect(component.selectedMentorIds()).toEqual(['alexei', 'sophie']);
    expect(fixture.nativeElement.textContent).toContain('Primary · Russian');
    expect(fixture.nativeElement.textContent).toContain('2nd · Cantonese');
    expect(component.otherMentors().some(item => item.primaryMatch || item.secondaryMatch)).toBe(false);

    component.setPreferredLanguage('en');
    component.setSecondaryLanguage('el');
    fixture.detectChanges();
    expect(component.matchedMentors().map(item => item.mentor.id)).toEqual(['hannah', 'mateo']);
    expect(component.matchedMentors().some(item => item.mentor.id === 'elena' || item.mentor.id === 'aoi')).toBe(false);

    component.setPreferredLanguage('pt-BR');
    component.setSecondaryLanguage('sw');
    fixture.detectChanges();
    expect(component.matchedMentors().map(item => item.mentor.id)).toEqual(['omari']);
    expect(component.selectedMentorIds()).toEqual(['omari']);
    expect(fixture.nativeElement.textContent).toContain('Primary · Portuguese');
    expect(fixture.nativeElement.textContent).toContain('2nd · Swahili');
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

  it('reports local draft retention instead of claiming Firestore success when a save fails', async () => {
    saveDraft.mockRejectedValueOnce(new Error('offline'));
    const component = TestBed.createComponent(PostAuthOnboardingWizardComponent).componentInstance;
    component.setCountry('Australia');
    await vi.waitFor(() => expect(component.draftStatus()).toContain('Could not save profile changes'));
    expect(component.draftStatus()).not.toContain('Profile changes saved');
  });
});
