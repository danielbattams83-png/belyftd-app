import {TestBed} from '@angular/core/testing';
import {Router, provideRouter} from '@angular/router';
import {App} from './app';
import type {User} from 'firebase/auth';

describe('App', () => {
  beforeEach(async () => {
    vi.stubGlobal('IntersectionObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    vi.stubGlobal('matchMedia', vi.fn().mockImplementation((media: string) => ({
      matches: false,
      media,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn()
    } as MediaQueryList)));
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([{path: 'profile', children: []}, {path: 'dashboard', children: []}])],
    }).compileComponents();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('shows the install button until the app is installed', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#install-app-btn')).not.toBeNull();

    window.dispatchEvent(new Event('appinstalled'));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#install-app-btn')).toBeNull();
  });

  it('keeps the homepage visible after the admin portal creates a guest session', () => {
    const app = TestBed.createComponent(App).componentInstance;
    app.firebaseService.currentUser.set({uid: 'guest-admin', isAnonymous: true} as User);
    app.firebaseService.authLoading.set(false);
    app.showPostAuthOnboarding.set(true);
    TestBed.tick();
    expect(app.showPostAuthOnboarding()).toBe(false);
    expect(app.showFeatureWalkthrough()).toBe(false);
  });
  it('keeps an active onboarding wizard open while its draft becomes complete', () => {
    localStorage.setItem('tourCompleted', 'true');
    const app = TestBed.createComponent(App).componentInstance;
    app.firebaseService.authLoading.set(false);
    app.firebaseService.currentUser.set({uid: 'profile-draft-user', isAnonymous: false} as User);
    app.firebaseService.userProfile.set({
      id: 'profile-draft-user', displayName: 'Learner', fullName: 'Learner', email: '', phoneNumber: '', country: '', countryCode: '',
      totalXp: 0, streakDays: 0, completedCourses: [], role: 'student', createdAt: new Date(), updatedAt: new Date(),
    } as any);
    TestBed.tick();
    expect(app.showPostAuthOnboarding()).toBe(true);

    app.firebaseService.userProfile.set({
      ...app.firebaseService.userProfile(), ageBracket: '18-24', country: 'Australia', preferredLanguage: 'English',
      avatarUrl: 'avatar.png', focusAreas: ['Mindset'], selectedMentorIds: ['kenji'],
    } as any);
    TestBed.tick();
    expect(app.showPostAuthOnboarding()).toBe(true);
    app.dismissPostAuthOnboarding();
    TestBed.tick();
    expect(app.showPostAuthOnboarding()).toBe(false);
    localStorage.removeItem('tourCompleted');
  });
  it('keeps verified mentor recordings visible before the signed-in catalog loads', () => {
    const app = TestBed.createComponent(App).componentInstance;
    for (const mentor of ['Sophie', 'Omari', 'Hannah', 'Steve', 'Alexei', 'Budi', 'Amara', 'Kenji', 'Aoi', 'Vikram', 'Liam', 'Mateo', 'Elena']) {
      const recordings = app.mentorRecordings(mentor);
      expect(recordings.length).toBeGreaterThan(0);
      expect(recordings.every(track => track.audioUrl?.startsWith('audio/modules/'))).toBe(true);
    }
    expect([...new Set(app.mentorRecordings('Sophie').map(track => track.language))].sort()).toEqual(['Cantonese']);
    expect([...new Set(app.mentorRecordings('Omari').map(track => track.language))].sort()).toEqual(['Portuguese', 'Swahili']);
    expect([...new Set(app.mentorRecordings('Alexei').map(track => track.language))]).toEqual(['Russian']);
  });

  it('requires sign-in before requesting a mentor recording', () => {
    const app = TestBed.createComponent(App).componentInstance;
    vi.spyOn(app, 'requireSignIn').mockReturnValue(false);
    const play = vi.spyOn(app.audioPlayer, 'playTrack');
    app.playMentorRecording(app.mentorRecordings('Sophie')[0]);
    expect(play).not.toHaveBeenCalled();
  });

  it('opens the selected mentor recordings instead of chat and restores trigger focus', () => {
    const app = TestBed.createComponent(App).componentInstance;
    const mentor = app.dataService.mentors()[0];
    const signIn = vi.spyOn(app, 'requireSignIn').mockReturnValue(false);
    const chat = vi.spyOn(app, 'openMentorChat');
    app.openCourseMentorRecordings(mentor);
    expect(app.courseRecordingMentor()).toBeNull();
    signIn.mockReturnValue(true);
    const button = document.createElement('button');
    document.body.append(button);
    button.focus();
    const focus = vi.spyOn(button, 'focus');
    try {
      app.openCourseMentorRecordings(mentor);
      expect(app.courseRecordingMentor()).toBe(mentor);
      expect(chat).not.toHaveBeenCalled();
      app.closeCourseMentorRecordings();
      expect(app.courseRecordingMentor()).toBeNull();
      expect(focus).toHaveBeenCalledWith({preventScroll: true});
    } finally { button.remove(); }
  });

  it('keeps hero autoplay muted on the home route', async () => {
    const app = TestBed.createComponent(App).componentInstance;
    const video = document.createElement('video');
    const play = vi.spyOn(video, 'play').mockResolvedValue(undefined);
    app.isDashboard.set(true);
    app.showProfileModal.set(false);
    app.playMainVideo({target: video} as unknown as Event);
    expect(video.muted).toBe(true);
    expect(video.defaultMuted).toBe(true);
    expect(play).toHaveBeenCalledOnce();
  });

  it('restores the home carousel and lets the profile button reopen Settings', async () => {
    const app = TestBed.createComponent(App).componentInstance;
    const router = TestBed.inject(Router);
    const signedIn = {uid: 'profile-user', isAnonymous: false} as User;
    app.firebaseService.currentUser.set(signedIn);
    app.firebaseService.authLoading.set(false);
    await router.navigateByUrl('/dashboard');
    app.firebaseService.currentUser.set(signedIn);
    app.openProfileOrSignIn();
    await vi.waitFor(() => expect(router.url.includes('/profile') || app.showRegisterModal()).toBe(true));
    expect(app.showRegisterModal()).toBe(false);
    expect(router.url).toContain('/profile');
    expect(app.showProfileModal()).toBe(true);
    expect(app.isDashboard()).toBe(false);
    app.closeProfile();
    await vi.waitFor(() => expect(router.url === '/' || router.url.startsWith('/dashboard')).toBe(true));
    expect(app.isDashboard()).toBe(true);
    expect(app.showProfileModal()).toBe(false);
    app.openProfileOrSignIn();
    await vi.waitFor(() => expect(router.url).toContain('/profile'));
    expect(app.showProfileModal()).toBe(true);
  });

  it('stops global audio on navigation and prevents hero playback on profile', async () => {
    const app = TestBed.createComponent(App).componentInstance;
    const close = vi.spyOn(app.audioPlayer, 'close').mockImplementation(() => undefined);
    await TestBed.inject(Router).navigateByUrl('/profile');
    expect(close).toHaveBeenCalled();
    expect(app.isDashboard()).toBe(false);
    const video = document.createElement('video');
    const play = vi.spyOn(video, 'play').mockResolvedValue(undefined);
    const pause = vi.spyOn(video, 'pause').mockImplementation(() => undefined);
    video.currentTime = 10;
    app.playMainVideo({target: video} as unknown as Event);
    expect(play).not.toHaveBeenCalled();
    expect(pause).toHaveBeenCalledOnce();
    expect(video.currentTime).toBe(0);
  });

  it('allows Tier 1 users to open legacy lesson previews without unlocking mapped modules', () => {
    const app = TestBed.createComponent(App).componentInstance;
    app.firebaseService.subscriptionTier.set(1);
    const preview = app.dataService.courses()[0];
    app.dataService.openCourse({...preview, moduleId: undefined});
    expect(app.dataService.activeSelectedCourse()?.id).toBe(preview.id);
    app.dataService.closeCourse();
    app.dataService.openCourse({...preview, moduleId: 'module-11'});
    expect(app.dataService.activeSelectedCourse()).toBeNull();
  });

});
