import {CoursesCurriculumComponent} from './components/courses-curriculum.component';
import {CoursesOverviewComponent} from './components/courses-overview.component';
import {CurriculumService} from './services/curriculum.service';
import {canAccessModule} from './services/tier.service';
import {UpgradeModalComponent} from './components/upgrade-modal.component';
import {SmartSearchComponent} from './components/smart-search/smart-search.component';
import {MentorRecordingPickerComponent} from './components/mentor-recording-picker.component';
import {productionMentorForLabel} from './services/production-mentors';
import {MentorWelcomeComponent} from './components/mentor-welcome.component';
import {MentorCardIntroComponent} from './components/mentor-card-intro.component';
import {parseCourseAudioPath} from './services/course-assets';
import {withMentorVoice} from './services/mentor-voices';
import {BackButtonComponent} from './components/back-button.component';
import {HomeMentorCarouselComponent} from './components/home-mentor-carousel.component';
import {ExploreStackComponent} from './components/explore-stack/explore-stack.component';
import {VideoCarouselComponent} from './components/video-carousel/video-carousel.component';
import {HOME_CAROUSEL_START, HOME_CAROUSEL_VIDEOS} from './components/video-carousel/video-carousel.videos';
import {DASHBOARD_BENTO_CARDS, mentorBentoCards} from './components/spotlight-bento/spotlight-bento.cards';
import {LIFE_LESSON_CARDS} from './components/spotlight-bento/life-lesson.cards';
import {MENTOR_MESSAGE_FALLBACK, MESSAGE_TOPICS, MentorMessage, filterMentorMessages, loadMentorMessageCatalog, loadMentorMessageForDate, messageDateLabel, messageTopic} from './models/mentor-message';
import {NavigationService} from './services/navigation.service';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {afterNextRender, DestroyRef, ElementRef, viewChild, ChangeDetectionStrategy, Component, computed, inject, signal, effect} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule, ReactiveFormsModule, FormControl, FormGroup, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {NavigationStart, NavigationEnd, Router, RouterLink, RouterOutlet} from '@angular/router';
import {AudioPlayerService} from './services/audio-player.service';
import {MentorshipDataService} from './services/mentorship-data.service';
import {ThemeAccessibilityService} from './services/theme-accessibility.service';
import {AiMentorService} from './services/ai-mentor.service';
import {FirebaseService} from './services/firebase.service';
import {PwaInstallService} from './services/pwa-install.service';
import {DailyMessageSchedulerService} from './services/daily-message-scheduler.service';
import {UserPreferencesService} from './services/user-preferences.service';
import {TenantService} from './services/tenant.service';
import {AudioTrack, Mentor, GoalQuest, CommunityPost, VoiceJournal} from './models/app.models';

import {AudioPlayerComponent} from './components/audio-player.component';
import {VoiceRecorderComponent} from './components/voice-recorder.component';
import {MentorChatDialogComponent} from './components/mentor-chat-dialog.component';
import {CustomPepTalkModalComponent} from './components/custom-pep-talk-modal.component';
import {ProfileModalComponent} from './components/profile-modal.component';
import {CourseModalComponent} from './components/course-modal.component';
import {RegisterModalComponent} from './components/register-modal.component';
import {RedemptionGateComponent} from './components/redemption-gate.component';
import {PartnerWithUsComponent} from './components/partner-page.component';
import {PostAuthOnboardingWizardComponent} from './components/post-auth-onboarding-wizard.component';
import {FeatureWalkthroughComponent} from './components/feature-walkthrough.component';
import {AppVideoModalComponent} from './components/app-video-modal.component';
import {AppVideoService} from './services/app-video.service';
import {Course} from './models/app.models';

export type MainTab = 'daily-lyft' | 'courses' | 'mentors' | 'quests' | 'your-key' | 'faq' | 'community' | 'partners' | 'profile';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CoursesCurriculumComponent,
    CoursesOverviewComponent,
    UpgradeModalComponent,
    SmartSearchComponent,
    MentorRecordingPickerComponent,
    MentorWelcomeComponent,
    MentorCardIntroComponent,
    BackButtonComponent,
    HomeMentorCarouselComponent,
    ExploreStackComponent,
    VideoCarouselComponent,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatIconModule,
    RouterLink,
    RouterOutlet,
    AudioPlayerComponent,
    VoiceRecorderComponent,
    MentorChatDialogComponent,
    CustomPepTalkModalComponent,
    ProfileModalComponent,
    CourseModalComponent,
    RegisterModalComponent,
    RedemptionGateComponent,
    PartnerWithUsComponent,
    PostAuthOnboardingWizardComponent,
    FeatureWalkthroughComponent,
    AppVideoModalComponent,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  readonly appVideos = inject(AppVideoService);
  readonly audioPlayer = inject(AudioPlayerService);
  readonly dataService = inject(MentorshipDataService);
  readonly dashboardBentoCards = DASHBOARD_BENTO_CARDS;
  readonly lifeLessonCards = LIFE_LESSON_CARDS;
  readonly lifeLessonRow1 = LIFE_LESSON_CARDS.slice(0, 3);
  readonly lifeLessonRow2 = LIFE_LESSON_CARDS.slice(3, 7);
  readonly lifeLessonRow3 = LIFE_LESSON_CARDS.slice(7, 10);
  readonly mentorBentoCards = computed(() => {
    const mentors = [...this.dataService.mentors()];
    const sophie = mentors.findIndex(mentor => mentor.id === 'sophie');
    const hannah = mentors.findIndex(mentor => mentor.id === 'hannah');
    if (sophie >= 0 && hannah >= 0) [mentors[sophie], mentors[hannah]] = [mentors[hannah], mentors[sophie]];
    return mentorBentoCards(mentors);
  });
  readonly mentorRegionFilters = [...new Set(['All Mentors', 'Australia', 'Africa', 'Indonesia', 'Japan', 'India', 'China', 'Europe'])];
  readonly selectedRegion = signal<string>('All');
  readonly expandedMentorId = signal<string | null>(null);
  readonly registerPreferSignUp = signal(false);
  readonly curriculum = inject(CurriculumService);
  readonly themeService = inject(ThemeAccessibilityService);
  readonly preferences = inject(UserPreferencesService);
  readonly aiService = inject(AiMentorService);
  readonly firebaseService = inject(FirebaseService);
  readonly tenantService = inject(TenantService);
  private readonly router = inject(Router);
  private profileReturnUrl = '/';
  readonly pwaService = inject(PwaInstallService);
  readonly homeCarouselVideos = HOME_CAROUSEL_VIDEOS;
  readonly homeCarouselStart = HOME_CAROUSEL_START;
  readonly lifeLessonsIntro = HOME_CAROUSEL_VIDEOS.find(video => video.src?.includes('lyftd-life-lessons-intro-hannah'));
  readonly lifeLessonsMuted = signal(true);
  readonly lifeLessonsEnded = signal(false);
  readonly lifeLessonsProgress = signal(0);
  private lifeLessonsSoundUnlocked = false;

  private lifeLessonsVideoFrom(event: Event): HTMLVideoElement | null {
    return event.target instanceof HTMLVideoElement ? event.target : null;
  }

  prepareLifeLessonsIntro(event: Event): void {
    const video = this.lifeLessonsVideoFrom(event);
    if (!video) return;
    video.loop = false;
    video.defaultMuted = true;
    if (!this.lifeLessonsSoundUnlocked) {
      video.muted = true;
      video.volume = 0;
    }
    if (video.paused && !this.lifeLessonsEnded()) video.play().catch(() => undefined);
  }

  keepLifeLessonsMuted(event: Event): void {
    const video = this.lifeLessonsVideoFrom(event);
    if (!video) return;
    video.loop = false;
    if (this.lifeLessonsSoundUnlocked) return;
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
  }

  toggleLifeLessonsMuted(video: HTMLVideoElement, event: Event): void {
    event.stopPropagation();
    const muted = !this.lifeLessonsMuted();
    this.lifeLessonsSoundUnlocked = !muted;
    this.lifeLessonsMuted.set(muted);
    video.muted = muted;
    video.defaultMuted = muted;
    video.volume = muted ? 0 : 1;
    if (!muted && video.paused && !this.lifeLessonsEnded()) video.play().catch(() => undefined);
  }

  onLifeLessonsTime(event: Event): void {
    const video = this.lifeLessonsVideoFrom(event);
    if (!video?.duration || this.lifeLessonsEnded()) return;
    video.loop = false;
    this.lifeLessonsProgress.set((video.currentTime / video.duration) * 100);
  }

  onLifeLessonsEnded(event: Event): void {
    const video = this.lifeLessonsVideoFrom(event);
    if (video) {
      video.loop = false;
      video.pause();
    }
    this.lifeLessonsEnded.set(true);
    this.lifeLessonsProgress.set(100);
  }

  replayLifeLessons(video: HTMLVideoElement): void {
    if (!this.lifeLessonsEnded()) return;
    this.lifeLessonsEnded.set(false);
    this.lifeLessonsProgress.set(0);
    video.loop = false;
    video.currentTime = 0;
    video.muted = this.lifeLessonsMuted();
    video.volume = this.lifeLessonsMuted() ? 0 : 1;
    video.play().catch(() => undefined);
  }

  readonly yourKeyIntroSrc = 'https://firebasestorage.googleapis.com/v0/b/belyft-d-app.firebasestorage.app/o/App_Videos%2Fyou-key-intro.mp4?alt=media';
  readonly yourKeyIntroPoster = '/videos/you-key-intro.webp';
  readonly todaysMentorMessage = signal(MENTOR_MESSAGE_FALLBACK);
  readonly messageTopics = MESSAGE_TOPICS;
  readonly messageLibraryOpen = signal(false);
  readonly messageLibraryLoading = signal(false);
  readonly messageCatalog = signal<MentorMessage[]>([]);
  readonly selectedMessageDay = signal<number | null>(null);
  readonly messageTopicFilter = signal<'all' | 'saved' | typeof MESSAGE_TOPICS[number]>('all');
  readonly messageQuery = signal('');
  readonly shownMentorMessage = computed(() => {
    const day = this.selectedMessageDay();
    if (day == null) return this.todaysMentorMessage();
    return this.messageCatalog().find(message => message.day === day) ?? this.todaysMentorMessage();
  });
  readonly viewingPastMessage = computed(() => {
    const shown = this.shownMentorMessage();
    const today = this.todaysMentorMessage();
    return shown.day > 0 && today.day > 0 && shown.day !== today.day;
  });
  readonly filteredMentorMessages = computed(() => filterMentorMessages(this.messageCatalog(), {
    query: this.messageQuery(),
    topic: this.messageTopicFilter(),
    savedDays: new Set(this.preferences.savedDailyMessages()),
  }).map(message => ({...message, topic: messageTopic(message), dateLabel: messageDateLabel(message.day)})));
  readonly yourKeyMuted = signal(true);
  readonly yourKeyEnded = signal(false);
  readonly yourKeyProgress = signal(0);
  private yourKeySoundUnlocked = false;

  prepareYourKeyIntro(event: Event): void {
    const video = event.target instanceof HTMLVideoElement ? event.target : null;
    if (!video) return;
    video.loop = false;
    video.defaultMuted = true;
    if (!this.yourKeySoundUnlocked) {
      video.muted = true;
      video.volume = 0;
    }
    if (video.paused && !this.yourKeyEnded()) video.play().catch(() => undefined);
  }

  toggleMessageLibrary(): void {
    const open = !this.messageLibraryOpen();
    this.messageLibraryOpen.set(open);
    if (!open || this.messageCatalog().length || this.messageLibraryLoading()) return;
    this.messageLibraryLoading.set(true);
    void loadMentorMessageCatalog().then(messages => {
      this.messageCatalog.set(messages);
      this.messageLibraryLoading.set(false);
    }).catch(() => this.messageLibraryLoading.set(false));
  }

  openMentorMessage(day: number): void {
    this.selectedMessageDay.set(day);
    this.scrollToDailyMessage();
  }

  showTodaysMessage(): void {
    this.selectedMessageDay.set(null);
    this.scrollToDailyMessage();
  }

  private scrollToDailyMessage(): void {
    if (typeof document === 'undefined') return;
    document.getElementById('daily-message-title')?.scrollIntoView({block: 'start', behavior: 'smooth'});
  }

  toggleSavedMessage(day: number): void {
    this.preferences.toggleSavedDailyMessage(day);
  }

  keepYourKeyMuted(event: Event): void {
    const video = event.target instanceof HTMLVideoElement ? event.target : null;
    if (!video) return;
    video.loop = false;
    if (this.yourKeySoundUnlocked) return;
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
  }

  toggleYourKeyMuted(video: HTMLVideoElement, event: Event): void {
    event.stopPropagation();
    const muted = !this.yourKeyMuted();
    this.yourKeySoundUnlocked = !muted;
    this.yourKeyMuted.set(muted);
    video.muted = muted;
    video.defaultMuted = muted;
    video.volume = muted ? 0 : 1;
    if (!muted && video.paused && !this.yourKeyEnded()) video.play().catch(() => undefined);
  }

  onYourKeyTime(event: Event): void {
    const video = event.target instanceof HTMLVideoElement ? event.target : null;
    if (!video?.duration || this.yourKeyEnded()) return;
    video.loop = false;
    this.yourKeyProgress.set((video.currentTime / video.duration) * 100);
  }

  onYourKeyEnded(event: Event): void {
    const video = event.target instanceof HTMLVideoElement ? event.target : null;
    if (video) {
      video.loop = false;
      video.pause();
    }
    this.yourKeyEnded.set(true);
    this.yourKeyProgress.set(100);
  }

  replayYourKey(video: HTMLVideoElement): void {
    if (!this.yourKeyEnded()) return;
    this.yourKeyEnded.set(false);
    this.yourKeyProgress.set(0);
    video.loop = false;
    video.currentTime = 0;
    video.muted = this.yourKeyMuted();
    video.volume = this.yourKeyMuted() ? 0 : 1;
    video.play().catch(() => undefined);
  }
  readonly faqItems = [
    {q: 'What is Lyft’d?', a: 'Lyft’d helps people move from where they are to where they are meant to be, with foundational courses, mentors, Lyft’d Life Lessons, and Your Key.'},
    {q: 'What are Foundational Courses?', a: 'A curriculum of modules and units on character, resilience, habits, leadership, money, faith, and digital life. Open Courses to start a unit.'},
    {q: 'What are Lyft’d Life Lessons?', a: 'Short lesson modules you can open and read, plus milestones you can break into steps and track.'},
    {q: 'Who are the mentors?', a: 'Each mentor card lists their languages. Sophie speaks Mandarin and Cantonese. Omari speaks English, Swahili, and Portuguese. Hannah speaks English and Spanish. Steve speaks English and French.'},
    {q: 'What is Your Key?', a: 'Your Key is a companion for encouragement and practical guidance. It is not healthcare, therapy, or crisis support. For an emergency, contact local emergency services.'},
    {q: 'How do I partner with Lyft’d?', a: 'Partner With Us lists monthly tiers that support mentorship. Higher tiers unlock more modules, the mentor video library, and multilingual audio.'},
  ];
  readonly faqQuestion = signal('');
  readonly faqContact = signal('');
  readonly faqSending = signal(false);
  readonly faqNotice = signal<string | null>(null);
  readonly dailyMessageScheduler = inject(DailyMessageSchedulerService);
  readonly isLoggedIn = computed(() => {
    const user = this.firebaseService.currentUser();
    return !!user && !user.isAnonymous;
  });

  readonly navigation = inject(NavigationService);
  readonly isDashboard = signal(true);
  readonly isAdminPortal = signal(false);
  private readonly isJoinRoute = signal(false);
  /** Access-code gate is off so the app can be reviewed in the browser without signing in. */
  readonly showRedemptionGate = computed(() => false);

  // Active Tab navigation
  readonly activeTab = signal<MainTab>('daily-lyft');

  private readonly heroVideo = viewChild<ElementRef<HTMLVideoElement>>('heroVideo');

  private stopHeroVideo(): void {
    const video = this.heroVideo()?.nativeElement;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
  }

  playMainVideo(event: Event): void {
    const video = event.target as HTMLVideoElement;
    if (!this.isDashboard() || this.showProfileModal()) {
      video.pause();
      video.currentTime = 0;
      return;
    }
    video.muted = true;
    video.defaultMuted = true;
    void video.play().catch(() => {
      // Browser autoplay policies may still require the user to press play.
    });
  }

  /** The tour has no FAQ step, so a visit to F.A.Q. starts the tour on Home. */
  tourTab(): Exclude<MainTab, 'faq'> {
    const tab = this.activeTab();
    return tab === 'faq' ? 'daily-lyft' : tab;
  }

  readField(event: Event): string {
    const field = event.target;
    return field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field.value : '';
  }

  async submitFaqQuestion(event: Event): Promise<void> {
    event.preventDefault();
    const question = this.faqQuestion().trim();
    if (!question || this.faqSending()) {
      this.faqNotice.set(question ? null : 'Please write a question first.');
      return;
    }
    const contact = this.faqContact().trim();
    const email = contact.includes('@') ? contact : '';
    const name = email ? '' : contact;
    this.faqSending.set(true);
    this.faqNotice.set(null);
    try {
      await this.firebaseService.submitFaqQuestion({question, name, email});
      this.faqQuestion.set('');
      this.faqContact.set('');
      this.faqNotice.set('Thanks. Your question was sent.');
    } catch {
      const subject = encodeURIComponent("Question for Lyft'd");
      const body = encodeURIComponent(`Question:\n${question}\n\nFrom: ${contact || 'Not provided'}`);
      window.location.href = `mailto:info@lifted-app.com?subject=${subject}&body=${body}`;
      this.faqNotice.set('We opened your email app with this question ready to send to info@lifted-app.com.');
    } finally {
      this.faqSending.set(false);
    }
  }

  selectTab(tab: MainTab): void {
    if (this.isGatedTab(tab) && !this.requireSignIn(true)) return;
    this.pauseMentorIntroVideos();
    const path = tab === 'daily-lyft' ? '/dashboard' : tab === 'quests' ? '/life-lessons' : '/' + tab;
    void this.router.navigateByUrl(path);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  toggleMentorCard(mentorId: string): void {
    this.pauseMentorIntroVideos();
    this.expandedMentorId.update(current => current === mentorId ? null : mentorId);
  }

  pauseMentorIntroVideos(): void {
    if (typeof document === 'undefined') return;
    for (const video of document.querySelectorAll<HTMLVideoElement>('video.mentor-intro-video')) {
      video.pause();
    }
  }

  focusDailyLyft(overview: CoursesOverviewComponent): void {
    overview.select(0);
    const reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.querySelector('app-courses-overview')?.scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'start'});
    document.getElementById('daily-lyft-card')?.focus({preventScroll: true});
  }
  
  // Modals state
  readonly showVoiceRecorder = signal<boolean>(false);
  readonly activeChatMentor = signal<Mentor | null>(null);
  readonly showCustomPepTalk = signal<boolean>(false);
  readonly showProfileModal = signal<boolean>(false);
  readonly showRegisterModal = signal<boolean>(false);
  readonly showPostAuthOnboarding = signal<boolean>(false);
  readonly profileEditMode = signal<boolean>(false);
  private readonly onboardingDismissed = signal(false);
  readonly showFeatureWalkthrough = signal<boolean>(false);
  private readonly hasResolvedInitialAuth = signal<boolean>(false);
  readonly showStreakModal = signal<boolean>(false);
  readonly showNewQuestModal = signal<boolean>(false);

  // PWA install control & feedback
  readonly showPwaInstallButton = computed(() => this.pwaService.showInstallButton());
  readonly pwaManualGuideMessage = signal<string | null>(null);

  // Developer Testing Widget & Notification State
  readonly isDevWidgetVisible = signal<boolean>(false);
  readonly isDevWidgetCollapsed = signal<boolean>(false);
  readonly selectedDevCourseId = signal<string>('changing-habits');
  readonly devIncludeDailyMsg = signal<boolean>(true);
  readonly streakNotificationToast = signal<{streak: number; timestamp: string; isNewDay: boolean; dateStr: string} | null>(null);

  // Simulated Web Notification Toast
  readonly simulatedNotificationToast = signal<{title: string; body: string; courseId: string; link: string} | null>(null);

  // Greeting computed property
  readonly userFirstName = computed(() => {
    if (!this.firebaseService.isLoggedIn()) return '';
    const authName = this.firebaseService.currentUser()?.displayName;
    if (authName) return authName.split(' ')[0];
    const fbName = this.firebaseService.userProfile()?.displayName;
    if (fbName) {
      return fbName.split(' ')[0];
    }
    return 'Leader';
  });

  /** First name for the home greeting. Empty for guests so the template can fall back to Friend. */
  readonly userName = computed(() => {
    if (!this.firebaseService.isLoggedIn()) return '';
    const profile = this.firebaseService.userProfile();
    const name = this.firebaseService.currentUser()?.displayName?.trim()
      || profile?.fullName?.trim()
      || profile?.displayName?.trim()
      || '';
    return name.split(/\s+/)[0] || '';
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stopHeroVideo();
      this.audioPlayer.close();
    });
    const syncNavigation = () => {
      const path = this.router.parseUrl(this.router.url).root.children['primary']?.segments.map(segment => segment.path).join('/') ?? '';
      const tabs: Record<string, MainTab> = {
        '': 'daily-lyft', dashboard: 'daily-lyft', courses: 'courses', mentors: 'mentors',
        quests: 'quests', 'life-lessons': 'quests', 'your-key': 'your-key', 'coach-spark': 'your-key',
        faq: 'faq', community: 'community', partners: 'partners',
      };
      this.isAdminPortal.set(path === 'admin' || path.startsWith('admin/'));
      this.isJoinRoute.set(path === 'join');
      this.isDashboard.set(path === '' || path === 'dashboard' || path.startsWith('p/'));
      this.activeTab.set(tabs[path] ?? 'daily-lyft');
      const onProfile = path === 'profile' || path === 'settings';
      if (!onProfile) this.profileReturnUrl = this.router.url.split('#')[0] || '/';
      this.showProfileModal.set(onProfile);
      this.enforceMemberGate(path);
    };
    syncNavigation();
    this.router.events.pipe(takeUntilDestroyed()).subscribe(event => {
      if (event instanceof NavigationStart) {
        this.stopHeroVideo();
        this.pauseMentorIntroVideos();
        this.audioPlayer.close();
      }
      if (event instanceof NavigationEnd) syncNavigation();
    });

    afterNextRender(() => {
      (window as Window & {hideAppLoader?: () => void}).hideAppLoader?.();
    });

    effect(() => {
      this.preferences.primaryLanguageCode();
      this.pauseMentorIntroVideos();
    });

    effect(() => {
      if (this.activeTab() !== 'your-key') return;
      this.preferences.markDailyMessageRead();
      void loadMentorMessageForDate().then(message => {
        if (this.activeTab() === 'your-key') this.todaysMentorMessage.set(message);
      });
    });


    effect(() => {
      const authLoading = this.firebaseService.authLoading();
      if (typeof window === 'undefined' || authLoading || this.hasResolvedInitialAuth()) return;
      this.hasResolvedInitialAuth.set(true);
      const path = this.router.parseUrl(this.router.url).root.children['primary']?.segments.map(segment => segment.path).join('/') ?? '';
      this.enforceMemberGate(path);
    });

    effect(() => {
      const authLoading = this.firebaseService.authLoading();
      const currentUser = this.firebaseService.currentUser();
      const profile = this.firebaseService.userProfile();
      const registerModalOpen = this.showRegisterModal();
      const redemptionPending = this.showRedemptionGate();
      if (typeof window === 'undefined' || authLoading || !this.hasResolvedInitialAuth()) return;
      if (!currentUser || currentUser.isAnonymous) {
        this.onboardingDismissed.set(false);
        this.showPostAuthOnboarding.set(false);
        this.showFeatureWalkthrough.set(false);
        this.showStreakModal.set(false);
        this.streakNotificationToast.set(null);
        this.showVoiceRecorder.set(false);
        this.activeChatMentor.set(null);
        this.activeMoodPrompt.set(null);
        this.courseFilter.set('all');
        return;
      }
      if (registerModalOpen || redemptionPending) {
        this.showPostAuthOnboarding.set(false);
        this.showFeatureWalkthrough.set(false);
        return;
      }

      if (!profile) {
        this.showPostAuthOnboarding.set(false);
        this.showFeatureWalkthrough.set(false);
        return;
      }
      const needsOnboarding = !profile.ageBracket ||
        !profile.country ||
        !profile.preferredLanguage ||
        !profile.avatarUrl ||
        !profile.focusAreas?.length ||
        !profile.selectedMentorIds?.length;
      // Keep an open wizard mounted while draft saves make an incomplete profile
      // satisfy the required fields. Only Finish or explicit close should end it.
      const wizardAlreadyOpen = this.showPostAuthOnboarding();
      if (!needsOnboarding && !wizardAlreadyOpen) this.onboardingDismissed.set(false);
      this.showPostAuthOnboarding.set(wizardAlreadyOpen || (needsOnboarding && !this.onboardingDismissed()));
      const tourCompleted = profile?.tourCompleted === true || localStorage.getItem('tourCompleted') === 'true';
      this.showFeatureWalkthrough.set(!needsOnboarding && !this.showPostAuthOnboarding() && !tourCompleted && !this.hideAppTourPrompt());
    });

    // Watch for deep links (e.g. from URL ?courseId=... or simulated push notifications)
    effect(() => {
      const targetId = this.firebaseService.targetCourseIdFromNotification();
      if (targetId) {
        this.openCourseById(targetId);
      }
    });

    // Watch for streak updates
    effect(() => {
      const streakEvent = this.firebaseService.streakUpdateEvent();
      if (streakEvent) {
        this.dataService.userProfile.update(p => ({
          ...p,
          streakDays: streakEvent.streak
        }));
        this.streakNotificationToast.set(streakEvent);
        setTimeout(() => {
          this.streakNotificationToast.set(null);
        }, 5000);
      }
    });
  }

  async handleSignedIn(): Promise<void> {
    const loader = window as Window & {showAppLoader?: () => void; hideAppLoader?: () => void};
    loader.showAppLoader?.();
    this.showProfileModal.set(false);
    this.registerPreferSignUp.set(false);
    try {
      await this.router.navigateByUrl('/dashboard', {replaceUrl: true});
    } finally {
      this.showRegisterModal.set(false);
      requestAnimationFrame(() => requestAnimationFrame(() => loader.hideAppLoader?.()));
    }
  }

  openRegisterModal(): void {
    if (!this.firebaseService.authLoading() && !this.firebaseService.isLoggedIn()) {
      this.showRegisterModal.set(true);
    }
  }

  handleProfileLogout(): void {
    this.showProfileModal.set(false);
    this.showPostAuthOnboarding.set(false);
    this.showFeatureWalkthrough.set(false);
    this.showStreakModal.set(false);
    this.streakNotificationToast.set(null);
    this.showVoiceRecorder.set(false);
    this.activeChatMentor.set(null);
    this.activeMoodPrompt.set(null);
    this.courseFilter.set('all');
    this.showRegisterModal.set(true);
  }

  requireSignIn(preferSignUp = false): boolean {
    if (this.isLoggedIn()) return true;
    this.registerPreferSignUp.set(preferSignUp);
    this.showRegisterModal.set(true);
    return false;
  }

  private isGatedTab(tab: MainTab): boolean {
    return tab === 'courses' || tab === 'mentors' || tab === 'quests' || tab === 'your-key';
  }

  private enforceMemberGate(path: string): void {
    if (typeof window === 'undefined' || this.firebaseService.authLoading() || !this.hasResolvedInitialAuth()) return;
    const gated = path === 'courses' || path.startsWith('courses/') || path === 'mentors'
      || path === 'life-lessons' || path === 'quests' || path === 'your-key' || path === 'coach-spark'
      || path.startsWith('modules/');
    if (!gated || this.isLoggedIn()) return;
    this.registerPreferSignUp.set(true);
    this.showRegisterModal.set(true);
    if (path !== 'dashboard' && path !== '') void this.router.navigateByUrl('/dashboard', {replaceUrl: true});
  }

  openProfileOrSignIn(): void {
    if (!this.requireSignIn()) return;
    if (this.router.url.split('?')[0] === '/profile' || this.router.url.split('?')[0] === '/settings') {
      this.showProfileModal.set(true);
      return;
    }
    void this.router.navigateByUrl('/profile');
  }

  closeProfile(): void {
    const path = this.profileReturnUrl.split('?')[0];
    const target = !path || path === '/profile' || path === '/settings' ? '/dashboard' : this.profileReturnUrl;
    this.showProfileModal.set(false);
    void this.router.navigateByUrl(target);
  }

  editProfileOnboarding(): void {
    this.showProfileModal.set(false);
    this.onboardingDismissed.set(false);
    this.profileEditMode.set(true);
    this.showPostAuthOnboarding.set(true);
  }

  dismissPostAuthOnboarding(): void {
    this.onboardingDismissed.set(true);
    this.showPostAuthOnboarding.set(false);
    this.profileEditMode.set(false);
    this.restoreAfterProfileFlow();
  }

  handlePostAuthOnboardingCompleted(): void {
    this.showPostAuthOnboarding.set(false);
    this.profileEditMode.set(false);
    this.restoreAfterProfileFlow();
    const tourCompleted = this.firebaseService.userProfile()?.tourCompleted === true ||
      localStorage.getItem('tourCompleted') === 'true';
    this.showFeatureWalkthrough.set(!tourCompleted && !this.hideAppTourPrompt());
  }

  handleFeatureWalkthroughCompleted(): void {
    this.showFeatureWalkthrough.set(false);
  }

  replayAppTour(): void {
    this.showProfileModal.set(false);
    this.showFeatureWalkthrough.set(true);
  }

  private restoreAfterProfileFlow(): void {
    const path = this.router.url.split('?')[0];
    if (path !== '/profile' && path !== '/settings') return;
    const returnPath = this.profileReturnUrl.split('?')[0];
    const target = !returnPath || returnPath === '/profile' || returnPath === '/settings' ? '/dashboard' : this.profileReturnUrl;
    void this.router.navigateByUrl(target);
  }

  onHideTourChange(event: Event): void {
    const checked = event.target instanceof HTMLInputElement && event.target.checked;
    this.setHideAppTourPrompt(checked);
  }

  setHideAppTourPrompt(hide: boolean): void {
    this.hideAppTourPrompt.set(hide);
    try {
      localStorage.setItem('belyftd_hide_app_tour', String(hide));
    } catch {
      /* Private browsing can block storage; the choice still applies this session. */
    }
    if (hide) this.showFeatureWalkthrough.set(false);
  }

  // Filter States
  readonly audioCategoryFilter = signal<string>('All');
  readonly mentorSpecialtyFilter = signal<string>('All');
  readonly mentorAgeBracketFilter = signal<string>('All');
  readonly mentorAgeBrackets = [
    {value: 'All', label: 'All ages'},
    {value: 'Under 18', label: 'Under 18'},
    {value: '18-24', label: '18–24'},
    {value: '25-34', label: '25–34'},
    {value: '35+', label: '35+'},
  ];
  readonly communityPostFilter = signal<string>('All');
  readonly courseFilter = signal<'all' | 'completed' | 'in-progress'>('all');

  // Quick Mood reaction state
  readonly activeMoodPrompt = signal<{mood: string; advice: string; href: string; action: string} | null>(null);
  readonly hideAppTourPrompt = signal(typeof localStorage !== 'undefined' && localStorage.getItem('belyftd_hide_app_tour') === 'true');

  // Course metrics
  readonly completedCoursesCount = computed(() => {
    return this.curriculum.completedCount();
  });

  readonly totalCoursesCount = computed(() => {
    return this.curriculum.totalUnits();
  });

  readonly coursesProgressPercent = computed(() => {
    const total = this.totalCoursesCount();
    if (!total) return 0;
    return Math.round((this.completedCoursesCount() / total) * 100);
  });

  readonly todaysLesson = computed(() => {
    const list = this.dataService.courses();
    return list.find(c => !c.isCompleted) || list[0];
  });

  readonly filteredCourses = computed(() => {
    const filter = this.courseFilter();
    const list = this.dataService.courses();
    if (filter === 'completed') return list.filter(c => c.isCompleted);
    if (filter === 'in-progress') return list.filter(c => !c.isCompleted);
    return list;
  });

  startTodaysLesson(): void {
    if (!this.requireSignIn()) return;
    const lesson = this.todaysLesson();
    if (lesson) {
      this.dataService.openCourse(lesson);
    }
  }

  openCourse(c: Course): void {
    this.dataService.openCourse(c);
  }

  openCourseById(courseId: string): void {
    this.dataService.openCourseById(courseId);
    this.themeService.announce(`Opening lesson ${courseId}`);
  }

  closeCourseModal(): void {
    this.dataService.closeCourse();
  }

  /**
   * Developer Testing Tool: Simulates incoming SMS deep-link link
   * e.g. "?courseId=changing-habits&dailyMsg=true"
   * Automatically bypasses home screen and opens the course content player.
   */
  simulateDailySmsLink(courseId?: string, withDailyMsg?: boolean): void {
    const targetCourseId = courseId || this.selectedDevCourseId();
    const includeDaily = withDailyMsg !== undefined ? withDailyMsg : this.devIncludeDailyMsg();
    const course = this.dataService.courses().find(c => c.id === targetCourseId) || this.dataService.courses()[0];

    const link = `https://belyftd.org/app?courseId=${targetCourseId}${includeDaily ? '&dailyMsg=true' : ''}`;

    // Show simulated notification toast with deep-link trigger
    this.simulatedNotificationToast.set({
      title: '💬 Lyftd Daily Push SMS',
      body: `Hey ${this.userFirstName()}! Today's Daily Lyft is live: "${course.title}". Tap to play audio now.`,
      courseId: targetCourseId,
      link
    });

    // Directly trigger the Course Content modal/player, bypassing the main home screen
    this.firebaseService.handleIncomingNotification({
      title: 'Daily SMS Link Alert',
      body: `Opening course: ${course.title}`,
      deepLinkUrl: link
    });

    this.themeService.announce(`Simulating Daily SMS Link for ${course.title}`);
  }

  /**
   * Simulates receiving an incoming Web Push / Daily Message notification
   * with deep-link URL e.g. "https://app.belyftd.org?courseId=changing-habits"
   */
  triggerSimulatedNotification(courseId = 'changing-habits', courseTitle?: string): void {
    this.simulateDailySmsLink(courseId);
    if (courseTitle) {
      this.themeService.announce(`Daily Lyft: ${courseTitle}`);
    }
  }

  openFromNotificationToast(): void {
    const toast = this.simulatedNotificationToast();
    if (toast) {
      this.firebaseService.handleIncomingNotification({
        title: toast.title,
        body: toast.body,
        deepLinkUrl: toast.link
      });
      this.simulatedNotificationToast.set(null);
    }
  }

  dismissSimulatedNotification(): void {
    this.simulatedNotificationToast.set(null);
  }

  toggleDevWidgetCollapse(): void {
    this.isDevWidgetCollapsed.update(c => !c);
  }

  hideDevWidget(): void {
    this.isDevWidgetVisible.set(false);
  }

  showDevWidget(): void {
    this.isDevWidgetVisible.set(true);
    this.isDevWidgetCollapsed.set(false);
  }

  // Forms
  readonly newQuestForm = new FormGroup({
    title: new FormControl('', [Validators.required]),
    category: new FormControl<'Academic' | 'Wellness' | 'Career' | 'Life Skills' | 'Creative'>('Career', [Validators.required]),
    deadline: new FormControl('In 2 weeks', [Validators.required]),
    step1: new FormControl('', [Validators.required]),
    step2: new FormControl(''),
    step3: new FormControl(''),
  });

  readonly newPostForm = new FormGroup({
    content: new FormControl('', [Validators.required]),
    type: new FormControl<CommunityPost['type']>('win', [Validators.required]),
    tagInput: new FormControl('#YouthWins #Lyftd'),
  });

  readonly coachChatForm = new FormGroup({
    prompt: new FormControl('', [Validators.required]),
  });

  // Computed lists
  readonly filteredTracks = computed(() => {
    const cat = this.audioCategoryFilter();
    const list = this.dataService.audioTracks();
    if (cat === 'All') return list;
    return list.filter(t => t.category === cat);
  });

  readonly filteredMentors = computed(() => {
    const specialtyFilter = this.mentorSpecialtyFilter();
    const ageBracketFilter = this.mentorAgeBracketFilter();
    const region = this.selectedRegion();
    const list = this.dataService.mentors();
    return list.filter(mentor => {
      const matchesSpecialty = specialtyFilter === 'All' || mentor.specialties.some(specialty =>
        specialty.toLowerCase().includes(specialtyFilter.toLowerCase())
      );
      const matchesAgeBracket = ageBracketFilter === 'All' || mentor.ageBrackets?.includes(ageBracketFilter);
      const matchesRegion = region === 'All' || mentor.region === region;
      return matchesSpecialty && matchesAgeBracket && matchesRegion;
    });
  });

  readonly filteredCommunityPosts = computed(() => {
    const filter = this.communityPostFilter();
    const list = this.dataService.communityPosts();
    if (filter === 'All') return list;
    return list.filter(p => p.type === filter);
  });

  readonly totalQuestXp = computed(() => {
    return this.dataService.goalQuests().reduce((acc, quest) => {
      const questXp = quest.steps.reduce((sum, s) => s.completed ? sum + s.xp : sum, 0);
      return acc + questXp;
    }, 0);
  });

  readonly completedStepsCount = computed(() => {
    return this.dataService.goalQuests().reduce((acc, quest) => {
      return acc + quest.steps.filter(s => s.completed).length;
    }, 0);
  });

  readonly totalStepsCount = computed(() => {
    return this.dataService.goalQuests().reduce((acc, quest) => {
      return acc + quest.steps.length;
    }, 0);
  });

  readonly growthProgressPercent = computed(() => {
    const total = this.totalStepsCount();
    if (!total) return 85;
    return Math.round((this.completedStepsCount() / total) * 100);
  });

  readonly Math = Math;

  // Mood Quick Check-in presets
  readonly moodCheckins = [
    {
      id: 'happy',
      label: 'Happy',
      emoji: '😊',
      advice: 'Stay with that feeling. A short mentor message can carry it into the rest of your day.',
      href: '/your-key',
      action: 'Open today’s message',
    },
    {
      id: 'nervous',
      label: 'Nervous',
      emoji: '😟',
      advice: 'Nervous is allowed. Take one slow breath, then open a short lesson and take the next small step.',
      href: '/life-lessons',
      action: 'Open a calming lesson',
    },
    {
      id: 'overwhelmed',
      label: 'Overwhelmed',
      emoji: '😮‍💨',
      advice: 'You do not have to solve the whole day. Pause here, then listen to one encouraging message.',
      href: '/your-key',
      action: 'Hear a short lift',
    },
  ];

  setMoodCheckin(item: typeof this.moodCheckins[0]): void {
    this.activeMoodPrompt.set({
      mood: item.label,
      advice: item.advice,
      href: item.href,
      action: item.action,
    });
    this.themeService.announce(`Mood updated to ${item.label}`);
  }

  readonly curriculumMentorAudio = computed(() => {
    const ids = [...new Set(this.firebaseService.userProfile()?.selectedMentorIds ?? [])].slice(0, 2);
    return ids.flatMap(id => {
      const mentor = this.dataService.mentors().find(item => item.id === id);
      return mentor ? [{mentor, tracks: this.mentorRecordings(mentor.name)}] : [];
    });
  });

  readonly courseRecordingMentor = signal<Mentor | null>(null);
  private courseRecordingTrigger: HTMLElement | null = null;

  openCourseMentorRecordings(mentor: Mentor): void {
    if (!this.requireSignIn()) return;
    this.courseRecordingTrigger = typeof document !== 'undefined' ? document.activeElement as HTMLElement : null;
    this.courseRecordingMentor.set(mentor);
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(() => document.getElementById('course-recordings-heading')?.focus());
    }
  }

  closeCourseMentorRecordings(): void {
    this.courseRecordingMentor.set(null);
    this.courseRecordingTrigger?.focus({preventScroll: true});
    this.courseRecordingTrigger = null;
  }

  mentorRecordings(mentorName: string): AudioTrack[] {
    const tier = this.firebaseService.subscriptionTier();
    const allowed = new Set(productionMentorForLabel(mentorName)?.languages ?? []);
    return this.dataService.availableAudioTracks().filter(track => {
      if (track.mentorName !== mentorName || (track.language && !allowed.has(track.language)) || this.audioPlayer.unavailableTracks().has(track.id)) return false;
      const moduleId = parseCourseAudioPath(track.audioUrl)?.moduleId;
      // Guests may browse the audited inventory; playback still requires sign-in.
      return !!moduleId && (!tier || canAccessModule(tier, moduleId));
    });
  }

  playMentorRecording(track: AudioTrack): void {
    if (!this.requireSignIn()) return;
    void this.audioPlayer.playTrack(withMentorVoice(track));
  }

  openMentorChat(mentor: Mentor): void {
    if (!this.requireSignIn()) return;
    this.activeChatMentor.set(mentor);
  }

  closeMentorChat(): void {
    this.activeChatMentor.set(null);
  }

  submitNewQuest(): void {
    if (!this.newQuestForm.valid) return;
    const formVal = this.newQuestForm.value;

    const steps = [
      {id: `s-${Date.now()}-1`, title: formVal.step1 || 'Step 1', completed: false, xp: 50},
    ];
    if (formVal.step2?.trim()) {
      steps.push({id: `s-${Date.now()}-2`, title: formVal.step2.trim(), completed: false, xp: 60});
    }
    if (formVal.step3?.trim()) {
      steps.push({id: `s-${Date.now()}-3`, title: formVal.step3.trim(), completed: false, xp: 90});
    }

    const newQuest: GoalQuest = {
      id: `quest-${Date.now()}`,
      title: formVal.title || 'New Quest',
      category: formVal.category || 'Career',
      deadline: formVal.deadline || 'In 2 weeks',
      steps,
      status: 'in-progress',
    };

    this.dataService.addGoalQuest(newQuest);
    this.newQuestForm.reset({
      category: 'Career',
      deadline: 'In 2 weeks',
    });
    this.showNewQuestModal.set(false);
    this.themeService.announce(`New quest ${newQuest.title} created`);
  }

  submitCommunityPost(): void {
    if (!this.newPostForm.valid) return;
    const {content, type, tagInput} = this.newPostForm.value;
    if (!content) return;

    if (!this.dataService.addCommunityPost(type || 'win', content, tagInput || '')) {
      this.themeService.announce('Sign in to publish a post to Hype Wall');
      return;
    }
    this.newPostForm.reset({
      type: 'win',
      tagInput: '#YouthWins #Lyftd'
    });
    this.themeService.announce('Post published to Hype Wall');
  }

  async sendCoachSparkMessage(): Promise<void> {
    const prompt = this.coachChatForm.value.prompt;
    if (!prompt?.trim()) return;

    const user = this.dataService.userProfile();
    this.coachChatForm.reset();
    await this.aiService.askCoach(prompt, user.name.split(' ')[0], user.focusAreas.join(', '));
  }

  askCoachQuickQuestion(question: string): void {
    const user = this.dataService.userProfile();
    this.aiService.askCoach(question, user.name.split(' ')[0], user.focusAreas.join(', '));
  }

  speakAiResponse(text: string): void {
    this.audioPlayer.speakCustomScript(
      'Your Key Voice Guidance',
      text,
      'Your Key',
      'Mindset'
    );
  }

  /**
   * Triggers the native browser PWA install prompt when the install button is clicked.
   */
  async handleInstallClick(): Promise<void> {
    const outcome = await this.pwaService.promptInstall();
    if (outcome === 'accepted') {
      this.themeService.announce("Lyftd is now installing to your home screen!");
    } else if (outcome === 'unsupported') {
      // Show manual install guidance toast for iOS or browsers without native prompt
      this.pwaManualGuideMessage.set(
        "To install on iOS or desktop: Tap your browser Share icon (or menu ⋮) and select 'Add to Home Screen'."
      );
      setTimeout(() => {
        this.pwaManualGuideMessage.set(null);
      }, 7000);
    }
  }

  /**
   * Dismisses the top install banner when 'Got it' is clicked.
   */
  dismissPwaBanner(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.pwaService.dismissBanner();
    this.themeService.announce('Install banner dismissed.');
  }

  playRecordedJournal(journal: VoiceJournal): void {
    if (journal.audioBlobUrl) {
      const mockTrack: AudioTrack = {
        id: journal.id,
        title: journal.title,
        speaker: this.dataService.userProfile().name,
        speakerRole: 'My Voice Reflection',
        speakerAvatar: this.dataService.userProfile().avatar,
        category: 'Wellness',
        duration: `0:${journal.durationSec < 10 ? '0' : ''}${journal.durationSec}`,
        durationSec: journal.durationSec,
        audioUrl: journal.audioBlobUrl,
        transcript: `Reflection on: "${journal.prompt}" (Mood: ${journal.mood})`,
        moodTags: ['Journal', journal.mood],
        likes: 1,
        isFavorite: true,
      };
      this.audioPlayer.playTrack(mockTrack);
    } else {
      this.audioPlayer.speakCustomScript(
        journal.title,
        `This was your personal audio check-in: "${journal.prompt}". Your recorded mood was ${journal.mood}. Be proud of taking time to reflect on your journey.`,
        this.dataService.userProfile().name,
        'Wellness'
      );
    }
  }
}
