import {ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, HostListener} from '@angular/core';
import {CommonModule} from '@angular/common';
import {MatIconModule} from '@angular/material/icon';
import {COUNTRY_OPTIONS, FirebaseService, UserOnboardingData, UserProfileDocument} from '../services/firebase.service';
import {MentorshipDataService} from '../services/mentorship-data.service';
import {UserPreferencesService} from '../services/user-preferences.service';
import {tier1MentorForLanguage} from '../services/mentor-voices';

interface AvatarOption {
  id: string;
  label: string;
  url: string;
}

function createAvatar(background: string, skin: string, hair: string, shirt: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="48" fill="${background}"/><circle cx="48" cy="47" r="35" fill="${background}"/><path d="M19 91c3-19 14-28 29-28s26 9 29 28" fill="${shirt}"/><path d="M31 39c0-14 7-23 18-23 12 0 19 9 19 23v11c0 13-8 22-19 22S31 63 31 50z" fill="${skin}"/><path d="M30 43c-3-18 4-30 18-30 13 0 21 9 21 27-5-2-9-7-11-12-7 8-16 12-28 12z" fill="${hair}"/><circle cx="41" cy="48" r="2" fill="#243047"/><circle cx="56" cy="48" r="2" fill="#243047"/><path d="M42 58c4 4 9 4 13 0" fill="none" stroke="#9d5147" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const AVATAR_OPTIONS: AvatarOption[] = [
  {id: 'sunrise', label: 'Sunrise', url: createAvatar('#f7cf9b', '#9b5c3f', '#302327', '#de795d')},
  {id: 'ocean', label: 'Ocean', url: createAvatar('#a8d9e9', '#e2ad83', '#51362b', '#357f9b')},
  {id: 'grove', label: 'Grove', url: createAvatar('#b8d8bd', '#754b39', '#201d20', '#4a8064')},
  {id: 'orchid', label: 'Orchid', url: createAvatar('#e5c7e8', '#f0c49d', '#633c50', '#a766a4')},
  {id: 'citrus', label: 'Citrus', url: createAvatar('#f1df9c', '#c77d57', '#30251f', '#c99a38')},
  {id: 'sky', label: 'Sky', url: createAvatar('#c6d7f2', '#e8b994', '#533832', '#657db6')},
];

const FOCUS_AREAS = [
  'Coding & Tech',
  'College Prep',
  'Confidence & Speaking',
  'Mindset',
  'Leadership',
  'Emotional Intelligence',
];

@Component({
  selector: 'app-post-auth-onboarding-wizard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="modal-backdrop fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-3 backdrop-blur-sm sm:p-5" role="presentation" (click)="closeWizard()">
      <section
        id="post-auth-onboarding-wizard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        (click)="$event.stopPropagation()"
        class="dialog-panel flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
      >
        <header class="border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-7">
          <div class="mb-3 flex items-center justify-between gap-3">
            <div>
              <p class="text-[0.6875rem] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Your Lyft'd Profile</p>
              <h1 id="onboarding-title" class="mt-1 text-xl font-bold font-display">A little about you</h1>
            </div>
            <div class="flex items-center gap-3"><span class="text-xs font-semibold text-slate-500 dark:text-slate-400" aria-live="polite" aria-atomic="true">Step {{ step() }} of 3</span><button type="button" (click)="closeWizard()" aria-label="Close profile setup" class="rounded-full p-2 hover:bg-slate-100 focus-accessible dark:hover:bg-slate-800"><mat-icon>close</mat-icon></button></div>
          </div>
          <div
            class="grid grid-cols-3 gap-1.5"
            role="progressbar"
            aria-label="Onboarding progress"
            aria-valuemin="1"
            aria-valuemax="3"
            [attr.aria-valuenow]="step()"
            [attr.aria-valuetext]="'Step ' + step() + ' of 3'"
          >
            @for (item of [1, 2, 3]; track item) {
              <span class="h-1.5" [class]="step() >= item ? 'bg-indigo-400' : 'bg-slate-200 dark:bg-slate-700'"></span>
            }
          </div>
        </header>

        <div class="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          @if (step() === 1) {
            <div class="space-y-5">
              <div>
                <h2 class="text-base font-bold">Demographics &amp; language</h2>
                <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Personalize the support and opportunities you see.</p>
              </div>

              <div class="grid gap-4 md:grid-cols-2">
                <label class="space-y-1.5 text-xs font-semibold order-1">
                  <span>Age bracket</span>
                  <select [value]="ageBracket()" (change)="setAgeBracket(readValue($event))" aria-required="true" [attr.aria-invalid]="statusMessage() && !ageBracket() ? 'true' : null" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800">
                    <option value="">Select age bracket</option>
                    @for (bracket of ageBrackets; track bracket) { <option [value]="bracket" [selected]="bracket === ageBracket()">{{ bracket }}</option> }
                  </select>
                </label>
                <label class="space-y-1.5 text-xs font-semibold order-2">
                  <span>Country</span>
                  <span class="relative block">
                    <select [value]="country()" (change)="setCountry(readValue($event))" aria-required="true" [attr.aria-invalid]="statusMessage() && !country() ? 'true' : null" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800">
                      <option value="">Select country</option>
                      @for (option of countries; track option.code) { <option [value]="option.name" [selected]="option.name === country()">{{ option.name }}</option> }
                    </select>
                  </span>
                </label>
                <label class="space-y-1.5 text-xs font-semibold order-3">
                  <span>Preferred language</span>
                  <select id="wizard-primary-language" [value]="preferredLanguageCode()" (change)="setPreferredLanguage(readValue($event))" aria-required="true" [attr.aria-invalid]="statusMessage() && !preferredLanguage() ? 'true' : null" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800">
                    <option value="" [selected]="!preferredLanguageCode()">Select language</option>
                    @for (language of languages; track language.code) { <option [value]="language.code" [selected]="language.code === preferredLanguageCode()">{{ language.name }}</option> }
                  </select>
                </label>
                <label class="space-y-1.5 text-xs font-semibold order-4" [attr.aria-disabled]="!preferredLanguage()">
                  <span>2nd language <span class="font-normal text-slate-500 dark:text-slate-300">(optional)</span></span>
                  <select id="wizard-secondary-language" [value]="secondaryLanguageCode()" (change)="setSecondaryLanguage(readValue($event))" [disabled]="!preferredLanguage()" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800"><option value="" [selected]="!secondaryLanguageCode()">None</option>@for (language of languages; track language.code) { <option [value]="language.code" [selected]="language.code === secondaryLanguageCode()" [disabled]="language.name === preferredLanguage()">{{ language.name }}</option> }</select>
                </label>
              </div>

              <fieldset class="space-y-2">
                <legend class="text-xs font-bold">Choose your avatar <span class="text-rose-600 dark:text-rose-300">(required)</span></legend>
                <div class="grid grid-cols-3 gap-2 md:grid-cols-6">
                  @if (socialAvatarUrl()) {
                    <button type="button" (click)="setAvatar(socialAvatarUrl()!)" [attr.aria-pressed]="avatarUrl() === socialAvatarUrl()" class="flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[0.625rem] font-semibold transition focus-accessible" [class.border-indigo-500]="avatarUrl() === socialAvatarUrl()" [class.bg-indigo-50]="avatarUrl() === socialAvatarUrl()" [class.dark:bg-indigo-950]="avatarUrl() === socialAvatarUrl()">
                      <img [src]="socialAvatarUrl()" alt="" class="h-12 w-12 rounded-full object-cover" />
                      <span>Google photo</span>
                    </button>
                  }
                  @for (avatar of avatars; track avatar.id) {
                    <button type="button" (click)="setAvatar(avatar.url)" [attr.aria-label]="avatar.label + ' avatar'" [attr.aria-pressed]="avatarUrl() === avatar.url" class="flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[0.625rem] font-semibold transition focus-accessible" [class.border-indigo-500]="avatarUrl() === avatar.url" [class.bg-indigo-50]="avatarUrl() === avatar.url" [class.dark:bg-indigo-950]="avatarUrl() === avatar.url">
                      <img [src]="avatar.url" alt="" class="h-12 w-12 rounded-full object-cover" />
                      <span>{{ avatar.label }}</span>
                    </button>
                  }
                </div>
              </fieldset>
            </div>
          } @else if (step() === 2) {
            <div class="space-y-5">
              <div>
                <h2 class="text-base font-bold">Focus areas &amp; goals</h2>
                <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Choose the areas you want to grow in. Select at least one.</p>
              </div>
              <div class="flex flex-wrap gap-2">
                @for (area of focusAreaOptions; track area) {
                  <button type="button" (click)="toggleFocusArea(area)" [attr.aria-pressed]="focusAreas().includes(area)" class="rounded-full border px-3.5 py-2 text-xs font-semibold transition focus-accessible" [class.border-indigo-600]="focusAreas().includes(area)" [class.bg-indigo-400]="focusAreas().includes(area)" [class.text-white]="focusAreas().includes(area)" [class.border-slate-300]="!focusAreas().includes(area)" [class.text-slate-700]="!focusAreas().includes(area)" [class.dark:border-slate-700]="!focusAreas().includes(area)" [class.dark:text-slate-200]="!focusAreas().includes(area)">
                    {{ area }}
                  </button>
                }
              </div>
            </div>
          } @else {
            <div class="space-y-5">
              <div>
                <h2 class="text-base font-bold">Choose your mentors</h2>
                <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">Pick one or two mentors. Recommendations match your languages and focus areas.</p>
              </div>
              <div class="grid gap-3 md:grid-cols-2">
                @for (item of matchedMentors(); track item.mentor.id) {
                  <button
                    type="button"
                    (click)="toggleMentor(item.mentor.id)"
                    [attr.aria-pressed]="selectedMentorIds().includes(item.mentor.id)"
                    class="flex h-full gap-3 border p-3 text-left transition focus-accessible"
                    [class.border-indigo-600]="selectedMentorIds().includes(item.mentor.id)"
                    [class.bg-indigo-50]="selectedMentorIds().includes(item.mentor.id)"
                    [class.border-slate-200]="!selectedMentorIds().includes(item.mentor.id)"
                    [class.dark:bg-indigo-950]="selectedMentorIds().includes(item.mentor.id)"
                    [class.dark:border-slate-800]="!selectedMentorIds().includes(item.mentor.id)"
                  >
                    <img [src]="item.mentor.avatar" [alt]="item.mentor.name" class="h-14 w-14 shrink-0 rounded-xl object-cover" />
                    <span class="min-w-0 flex-1">
                      <span class="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">{{ item.mentor.preferredNickname || item.mentor.name }}
                        @if (selectedMentorIds().includes(item.mentor.id)) { <mat-icon class="text-base text-indigo-600 dark:text-indigo-400">check_circle</mat-icon> }
                      </span>
                      <span class="mt-0.5 block text-[0.6875rem] text-slate-500 dark:text-slate-400">{{ item.mentor.title }}</span>
                      <span class="mt-1 block text-[0.625rem] text-slate-600 dark:text-slate-300">Speaks: {{ item.mentor.languages.join(', ') }}</span>
                      <span class="mt-1 flex flex-wrap gap-1">
                        @if (item.primaryMatch) { <span class="inline-flex whitespace-nowrap rounded-full bg-indigo-100 px-2 py-0.5 text-[0.625rem] font-bold text-indigo-800 dark:bg-indigo-900 dark:text-indigo-100">Primary · {{ preferredLanguage() }}</span> }
                        @if (item.secondaryMatch) { <span class="inline-flex whitespace-nowrap rounded-full bg-cyan-100 px-2 py-0.5 text-[0.625rem] font-bold text-cyan-900 dark:bg-cyan-900 dark:text-cyan-100">2nd · {{ secondaryLanguage() }}</span> }
                      </span>
                    </span>
                  </button>
                }
              </div>
              @if (otherMentors().length) {
                <p class="pt-2 text-[0.6875rem] font-bold uppercase tracking-wider text-slate-400">Other mentors</p>
                <div class="grid gap-3 md:grid-cols-2">
                  @for (item of otherMentors(); track item.mentor.id) {
                    <button
                      type="button"
                      (click)="toggleMentor(item.mentor.id)"
                      [attr.aria-pressed]="selectedMentorIds().includes(item.mentor.id)"
                      class="flex h-full gap-3 border p-3 text-left transition focus-accessible"
                      [class.border-indigo-600]="selectedMentorIds().includes(item.mentor.id)"
                      [class.bg-indigo-50]="selectedMentorIds().includes(item.mentor.id)"
                      [class.border-slate-200]="!selectedMentorIds().includes(item.mentor.id)"
                      [class.dark:bg-indigo-950]="selectedMentorIds().includes(item.mentor.id)"
                      [class.dark:border-slate-800]="!selectedMentorIds().includes(item.mentor.id)"
                    >
                      <img [src]="item.mentor.avatar" [alt]="item.mentor.name" class="h-14 w-14 shrink-0 rounded-xl object-cover" />
                      <span class="min-w-0 flex-1">
                        <span class="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">{{ item.mentor.preferredNickname || item.mentor.name }}
                          @if (selectedMentorIds().includes(item.mentor.id)) { <mat-icon class="text-base text-indigo-600 dark:text-indigo-400">check_circle</mat-icon> }
                        </span>
                        <span class="mt-0.5 block text-[0.6875rem] text-slate-500 dark:text-slate-400">{{ item.mentor.title }}</span>
                        <span class="mt-1 block text-[0.625rem] text-slate-600 dark:text-slate-300">Speaks: {{ item.mentor.languages.join(', ') }}</span>
                      </span>
                    </button>
                  }
                </div>
              }
              <p class="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">{{ selectedMentorIds().length }} of 2 mentors selected</p>
            </div>
          }

          @if (statusMessage()) {
            <p class="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-200" role="alert">{{ statusMessage() }}</p>
          }
          @if (draftStatus()) { <p class="text-xs text-slate-500 dark:text-slate-300" aria-live="polite">{{ draftStatus() }}</p> }
        </div>

        <footer class="flex items-center justify-between px-5 py-4 sm:px-7">
          <button type="button" (click)="previousStep()" [disabled]="step() === 1 || saving()" class="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-800">Back</button>
          @if (step() < 3) {
            <button type="button" (click)="nextStep()" [disabled]="saving()" class="rounded-xl bg-indigo-400 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 focus-accessible">Continue</button>
          } @else {
            <button type="button" (click)="completeOnboarding()" [disabled]="saving() || selectedMentorIds().length < 1" class="inline-flex items-center gap-2 rounded-xl bg-indigo-400 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60 focus-accessible">
              @if (saving()) { <span class="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"></span> }
              {{ saving() ? 'Saving profile…' : (editMode() ? 'Save changes' : 'Finish setup') }}
            </button>
          }
        </footer>
      </section>
    </div>
  `
})
export class PostAuthOnboardingWizardComponent {
  readonly editMode = input(false);
  readonly completed = output<void>();
  readonly closed = output<void>();
  readonly firebaseService = inject(FirebaseService);
  readonly dataService = inject(MentorshipDataService);
  readonly preferences = inject(UserPreferencesService);
  readonly ageBrackets = ['Under 18', '18-24', '25-34', '35+'];
  readonly languages = this.preferences.languages;
  readonly countries = COUNTRY_OPTIONS;
  readonly avatars = AVATAR_OPTIONS;
  readonly focusAreaOptions = FOCUS_AREAS;

  readonly step = signal<1 | 2 | 3>(1);
  readonly ageBracket = signal('');
  readonly country = signal('');
  readonly preferredLanguage = signal('');
  readonly secondaryLanguage = signal('');
  readonly preferredLanguageCode = computed(() => this.languages.find(language => language.name === this.preferredLanguage())?.code ?? '');
  readonly secondaryLanguageCode = computed(() => this.languages.find(language => language.name === this.secondaryLanguage())?.code ?? '');
  readonly avatarUrl = signal('');
  readonly focusAreas = signal<string[]>([]);
  readonly selectedMentorIds = signal<string[]>([]);
  private readonly userHasEdited = signal(false);
  readonly saving = signal(false);
  readonly statusMessage = signal<string | null>(null);
  readonly draftStatus = signal('');
  private draftQueue: Promise<void> = Promise.resolve();
  private readonly draftStorageKey = `lyftd_profile_setup_draft_${this.firebaseService.currentUser()?.uid || 'guest'}`;
  readonly socialAvatarUrl = signal<string | null>(this.firebaseService.currentUser()?.photoURL ?? null);
  readonly selectedCountryFlag = computed(() => this.country() ? (this.countries.find(option => option.name === this.country() || option.code === this.country())?.code ?? '') : '');

  readonly recommendedMentors = computed(() => {
    const selectedAreas = this.focusAreas();
    const bracket = this.ageBracket();
    const primaryId = tier1MentorForLanguage(this.preferredLanguage())?.mentorId;
    const secondaryId = this.secondaryLanguage() ? tier1MentorForLanguage(this.secondaryLanguage())?.mentorId : undefined;
    return this.dataService.mentors()
      .filter(mentor => !mentor.ageBrackets?.length || !bracket || mentor.ageBrackets.includes(bracket))
      .map((mentor, index) => ({
        mentor,
        index,
        matchCount: mentor.recommendedFor.filter(area => selectedAreas.includes(area)).length,
        primaryMatch: mentor.id === primaryId,
        secondaryMatch: !!secondaryId && mentor.id === secondaryId,
        languageScore: (mentor.id === primaryId ? 10 : 0) + (secondaryId && mentor.id === secondaryId ? 6 : 0)
      }))
      .sort((left, right) => right.languageScore - left.languageScore || right.matchCount - left.matchCount || left.index - right.index);
  });
  readonly matchedMentors = computed(() => this.recommendedMentors().filter(item => item.primaryMatch || item.secondaryMatch));
  readonly otherMentors = computed(() => this.recommendedMentors().filter(item => !item.primaryMatch && !item.secondaryMatch));
  private readonly mentorSelectionTouched = signal(false);

  constructor() {
    const localDraft = this.readLocalDraft();
    this.hydrateProfile(this.firebaseService.userProfile(), localDraft);
    effect(() => {
      const profile = this.firebaseService.userProfile();
      if (profile && !this.userHasEdited()) this.hydrateProfile(profile, this.readLocalDraft());
    });
    effect(() => {
      this.preferredLanguage();
      this.secondaryLanguage();
      if (!this.mentorSelectionTouched()) this.preselectMatchedMentors();
    });
  }

  private preselectMatchedMentors(): void {
    const ids = [...new Set(this.matchedMentors().map(item => item.mentor.id))].slice(0, 2);
    if (ids.length) this.selectedMentorIds.set(ids);
  }

  private normalizeCountry(value?: string): string {
    if (!value) return '';
    return this.countries.find(option => option.name === value || option.code.toLowerCase() === value.toLowerCase())?.name ?? value;
  }

  private normalizeLanguage(value?: string): string {
    if (!value) return '';
    const legacy: Record<string, string> = {'Malaysian': 'Malay', 'Bahasa Gaul': 'Indonesian', 'English (Indian)': 'English'};
    const normalized = legacy[value] || this.languages.find(language => language.code.toLowerCase() === value.toLowerCase())?.name || value;
    return this.languages.some(language => language.name === normalized) ? normalized : 'English';
  }

  private hydrateProfile(profile: UserProfileDocument | null, draft?: Partial<UserOnboardingData> | null): void {
    const text = (draftValue?: string, profileValue?: string) => draftValue?.trim() || profileValue || '';
    const list = (draftValue?: string[], profileValue?: string[]) => draftValue?.length ? draftValue : (profileValue ?? []);
    this.ageBracket.set(text(draft?.ageBracket, profile?.ageBracket));
    this.country.set(this.normalizeCountry(text(draft?.country, profile?.country)));
    this.preferredLanguage.set(this.normalizeLanguage(text(draft?.preferredLanguage, profile?.preferredLanguage || (this.preferences.primaryLanguageChosen() ? this.preferences.primaryLanguage() : ''))));
    const secondary = text(draft?.secondaryLanguage, profile?.secondaryLanguage || this.preferences.secondaryLanguage());
    this.secondaryLanguage.set(secondary ? this.normalizeLanguage(secondary) : '');
    this.avatarUrl.set(text(draft?.avatarUrl, profile?.avatarUrl ?? undefined) || this.socialAvatarUrl() || AVATAR_OPTIONS[0].url);
    this.focusAreas.set(list(draft?.focusAreas, profile?.focusAreas));
    this.selectedMentorIds.set(list(draft?.selectedMentorIds, profile?.selectedMentorIds).filter(id => this.dataService.mentors().some(mentor => mentor.id === id)));
  }

  @HostListener('document:keydown.escape') onEscape(): void { this.closeWizard(); }
  closeWizard(): void { this.closed.emit(); }
  private readLocalDraft(): Partial<UserOnboardingData> | null {
    if (typeof localStorage === 'undefined') return null;
    try { return JSON.parse(localStorage.getItem(this.draftStorageKey) || 'null') as Partial<UserOnboardingData> | null; }
    catch { return null; }
  }
  private persistDraft(): void {
    this.userHasEdited.set(true);
    const data: Partial<UserOnboardingData> = {ageBracket: this.ageBracket(), country: this.country(), preferredLanguage: this.preferredLanguage(), secondaryLanguage: this.secondaryLanguage(), avatarUrl: this.avatarUrl(), focusAreas: this.focusAreas(), selectedMentorIds: this.selectedMentorIds()};
    if (typeof localStorage !== 'undefined') localStorage.setItem(this.draftStorageKey, JSON.stringify(data));
    this.draftStatus.set('Saving profile changes…');
    this.draftQueue = this.draftQueue.then(() => this.firebaseService.saveUserOnboardingDraft(data)).then(() => {
      if (data.preferredLanguage) void this.preferences.setPrimaryLanguage(data.preferredLanguage);
      if (data.secondaryLanguage !== undefined) void this.preferences.setSecondaryLanguage(data.secondaryLanguage || '');
      this.draftStatus.set('Profile changes saved.');
    }).catch(() => this.draftStatus.set('Could not save profile changes. Check your connection and try again.'));
  }

  nextStep(): void {
    if (this.step() === 1 && !this.ageBracket()) {
      this.statusMessage.set('Choose an age bracket to continue.');
      return;
    }
    if (this.step() === 1 && !this.country()) {
      this.statusMessage.set('Choose a country to continue.');
      return;
    }
    if (this.step() === 1 && !this.preferredLanguage()) {
      this.statusMessage.set('Choose a preferred language to continue.');
      return;
    }
    if (this.step() === 1 && !this.avatarUrl()) {
      this.statusMessage.set('Choose an avatar to continue.');
      return;
    }
    if (this.step() === 2 && this.focusAreas().length === 0) {
      this.statusMessage.set('Choose at least one focus area to continue.');
      return;
    }
    this.statusMessage.set(null);
    this.step.update(step => Math.min(3, step + 1) as 1 | 2 | 3);
    if (this.step() === 3 && !this.mentorSelectionTouched()) this.preselectMatchedMentors();
  }

  previousStep(): void {
    this.statusMessage.set(null);
    this.step.update(step => Math.max(1, step - 1) as 1 | 2 | 3);
  }

  toggleFocusArea(area: string): void {
    this.focusAreas.update(areas => areas.includes(area) ? areas.filter(item => item !== area) : [...areas, area]);
    this.persistDraft();
    this.statusMessage.set(null);
  }

  toggleMentor(mentorId: string): void {
    this.mentorSelectionTouched.set(true);
    this.selectedMentorIds.update(ids => {
      if (ids.includes(mentorId)) {
        this.statusMessage.set(null);
        const next = ids.filter(id => id !== mentorId); queueMicrotask(() => this.persistDraft()); return next;
      }
      if (ids.length >= 2) {
        this.statusMessage.set('Choose no more than two mentors.');
        return ids;
      }
      this.statusMessage.set(null);
      const next = [...ids, mentorId]; queueMicrotask(() => this.persistDraft()); return next;
    });
  }

  readValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }

  setAgeBracket(value: string): void {
    this.ageBracket.set(value);
    this.persistDraft();
    this.statusMessage.set(null);
  }

  setCountry(value: string): void {
    this.country.set(value);
    this.persistDraft();
    this.statusMessage.set(null);
  }

  setPreferredLanguage(value: string): void {
    const selected = this.languages.find(language => language.code === value || language.name === value)?.name ?? '';
    this.preferredLanguage.set(selected);
    if (this.secondaryLanguage() === selected) this.secondaryLanguage.set('');
    this.persistDraft();
    this.statusMessage.set(null);
  }
  setSecondaryLanguage(value: string): void {
    const selected = this.languages.find(language => language.code === value || language.name === value)?.name ?? '';
    this.secondaryLanguage.set(selected !== this.preferredLanguage() ? selected : '');
    this.persistDraft();
  }
  setAvatar(value: string): void { this.avatarUrl.set(value); this.persistDraft(); }

  async completeOnboarding(): Promise<void> {
    if (this.selectedMentorIds().length < 1) {
      this.statusMessage.set('Choose at least one mentor to finish setup.');
      return;
    }

    const data: UserOnboardingData = {
      ageBracket: this.ageBracket(),
      country: this.country(),
      preferredLanguage: this.preferredLanguage(),
      secondaryLanguage: this.secondaryLanguage(),
      avatarUrl: this.avatarUrl(),
      focusAreas: this.focusAreas(),
      selectedMentorIds: this.selectedMentorIds()
    };

    this.saving.set(true);
    this.statusMessage.set(null);
    try {
      await this.firebaseService.completeUserOnboarding(data);
      await this.draftQueue;
      if (typeof localStorage !== 'undefined') localStorage.removeItem(this.draftStorageKey);
      this.dataService.userProfile.update(profile => ({
        ...profile,
        name: this.firebaseService.userProfile()?.fullName || profile.name,
        country: data.country,
        ageBracket: data.ageBracket,
        preferredLanguage: data.preferredLanguage,
        avatar: data.avatarUrl,
        focusAreas: data.focusAreas
      }));
      this.completed.emit();
    } catch (error) {
      console.error('[PostAuthOnboardingWizard] Could not save onboarding:', error);
      this.statusMessage.set('Your profile could not be saved. Check your connection and try again.');
    } finally {
      this.saving.set(false);
    }
  }
}
