import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {ActivatedRoute, convertToParamMap, provideRouter} from '@angular/router';
import {CourseUnitComponent} from './course-unit.component';
import {FirebaseService} from '../services/firebase.service';
import {AudioPlayerService} from '../services/audio-player.service';
import {UserPreferencesService} from '../services/user-preferences.service';

describe('Course unit media visibility', () => {
  async function render(
    audioUrls: Record<string, string>,
    videoUrls: Record<string, string>,
    tier = 3,
    textContent = 'Clean reading content',
    moduleId = 'module-5',
    directMedia: {audioUrl?: string; videoUrl?: string; mentorName?: string} = {},
  ) {
    const sign = vi.fn(async (path: string) => {
      if (path.includes('missing')) throw new Error('Not found');
      return 'https://storage.googleapis.com/verified-recording';
    });
    await TestBed.configureTestingModule({imports: [CourseUnitComponent], providers: [
      provideRouter([]),
      {provide: ActivatedRoute, useValue: {snapshot: {paramMap: convertToParamMap({moduleId, unitId: 'unit-2'})}}},
      {provide: FirebaseService, useValue: {
        userProfile: signal(null), getModuleCatalog: vi.fn().mockResolvedValue([]), subscriptionTier: signal(tier), currentUser: signal(null), getCourseMediaUrlFromPath: sign,
        getModuleUnit: vi.fn().mockResolvedValue({id: 'unit-2', title: 'Hope', minTier: 3, textContent, audioUrls, videoUrls, ...directMedia}),
      }},
      {provide: AudioPlayerService, useValue: {activeTrack: signal(null), previewDuration: signal(0), isTrackAvailable: () => tier >= 3, close: vi.fn(), pause: vi.fn(), prepareTrack: vi.fn(), formatTime: () => '0:00'}},
    ]}).compileComponents();
    const fixture = TestBed.createComponent(CourseUnitComponent);
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.loading()).toBe(false));
    fixture.detectChanges();
    return {element: fixture.nativeElement as HTMLElement, sign, fixture};
  }

  it('renders reading language selection without a recording selector when media is absent', async () => {
    const {element, sign} = await render({Sophie: '', Omari: '   '}, {Hannah: ''});
    expect(element.textContent).toContain('Clean reading content');
    expect(element.querySelector('video')).toBeNull();
    expect(element.querySelector('[aria-label="Choose reading language"]')).not.toBeNull();
    expect(element.querySelector('app-mentor-audio select')).not.toBeNull();
    expect(sign).not.toHaveBeenCalled();
  });

  it('isolates missing or unsupported media while keeping valid audio and text', async () => {
    const {element} = await render({
      'Sophie (mandarin)': 'course-content/module-5/unit-2/audio/sophie.mp3',
      'Sophie (english)': 'course-content/module-5/unit-2/audio/sophie-english.mp3',
      Legacy: 'course-content/module-5/unit-2/audio/legacy.mp3',
      'Sophie (swahili)': 'course-content/module-5/unit-2/audio/unsupported.mp3',
      'Omari (swahili)': 'course-content/module-5/unit-2/audio/missing.mp3',
    }, {Hannah: 'course-content/module-5/unit-2/video/missing.mp4'});
    expect(element.textContent).toContain('Clean reading content');
    expect(element.querySelector('video')).toBeNull();
    const options = Array.from(element.querySelectorAll('app-mentor-audio option')).map(option => option.textContent?.trim());
    expect(options).toContain('Liam - Mandarin');
    expect(options).toContain('Hannah - English');
    expect(options).toContain('Omari - Swahili');
  });
  it('shows only the verified video selector when a unit has video but no audio', async () => {
    const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    const {element} = await render({}, {'Sophie (chinese)': 'course-content/module-6/unit-2/video/sophie.mp4'}, 3, 'Clean reading content', 'module-6');
    expect(element.querySelector('video')?.controls).toBe(true);
    expect(element.textContent).toContain('Sophie - Mandarin');
    expect(element.querySelector('[aria-label="Mentor audio player"]')).toBeNull();
    expect(element.textContent).toContain('Clean reading content');
    load.mockRestore();
  });

  it('renders CMS video and mentor narration directly above the lesson body', async () => {
    const {element} = await render({}, {}, 3, 'Lesson body', 'module-5', {
      videoUrl: 'https://cdn.example.com/lesson.mp4',
      audioUrl: 'https://cdn.example.com/narration.mp3',
      mentorName: 'Sophie',
    });
    const video = element.querySelector<HTMLVideoElement>('.reader-video');
    const audio = element.querySelector<HTMLAudioElement>('.reader-audio-player');
    expect(video?.src).toContain('lesson.mp4');
    expect(audio?.src).toContain('narration.mp3');
    expect(element.textContent).toContain('Mentor Narration');
    expect(element.textContent).toContain('Sophie');
  });

  it('omits restricted media without requesting signed URLs or showing a banner', async () => {
    const {element, sign} = await render({'Sophie (english)': 'course-content/module-6/unit-2/audio/sophie.mp3'}, {'Sophie (chinese)': 'course-content/module-6/unit-2/video/sophie.mp4'}, 1, undefined, 'module-6');
    expect(sign).not.toHaveBeenCalled();
    expect(element.querySelector('video')).toBeNull();
    expect(element.querySelector('[aria-label="Mentor audio player"]')).toBeNull();
    expect(element.querySelector('[role="alert"]')).toBeNull();
    expect(element.textContent).toContain('Tier 2 course access required');
  });

  it('removes failed video controls without a media error banner', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    const {element, fixture} = await render({}, {'Sophie (chinese)': 'course-content/module-5/unit-2/video/sophie.mp4'});
    element.querySelector('video')!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(element.querySelector('video')).toBeNull();
    expect(element.querySelector('[role="alert"]')).toBeNull();
    vi.restoreAllMocks();
  });
  it('sanitizes reading directions and preserves acronym spacing in the rendered lesson', async () => {
    const {element} = await render({}, {}, 3, '[Tone: Warm, conversational] H-stands for hope. Hstands for hope.');
    expect(element.textContent).not.toContain('[Tone:');
    expect(element.textContent).not.toContain('Hstands');
    expect(element.textContent).toContain('H - stands for hope. H - stands for hope.');
  });

  it('keeps Russian first and syncs Alexei/Sophie recordings for a Russian and Cantonese learner', async () => {
    const sign = vi.fn(async (path: string) => `https://storage.googleapis.com/${path}`);
    const translations: Record<string, {title: string; content: string; languageCode: string}> = {
      ru: {title: 'Урок второй: Не будь ксерокопией.', content: 'Русский текст урока.', languageCode: 'ru'},
      'yue-HK': {title: 'L.L 唔好做影印本（XEROX）', content: '粵語課文。', languageCode: 'yue-HK'},
      'zh-CN': {title: '第二课：不要做复印件', content: '中文课文。', languageCode: 'zh-CN'},
    };
    await TestBed.configureTestingModule({imports: [CourseUnitComponent], providers: [
      provideRouter([]),
      {provide: ActivatedRoute, useValue: {snapshot: {paramMap: convertToParamMap({moduleId: 'module-2', unitId: 'unit-2'})}}},
      {provide: FirebaseService, useValue: {
        userProfile: signal({selectedMentorIds: ['alexei', 'sophie'], preferredLanguage: 'Russian', secondaryLanguage: 'Cantonese'}),
        getModuleCatalog: vi.fn().mockResolvedValue([]),
        subscriptionTier: signal(1),
        currentUser: signal({uid: 'listener'}),
        getCourseMediaUrlFromPath: sign,
        getSponsorProfile: vi.fn().mockResolvedValue(null),
        getCourseReadingTranslation: vi.fn(async (_moduleId: string, _unitId: string, languageCode: string) => translations[languageCode] ?? translations['ru']),
        getModuleUnit: vi.fn().mockResolvedValue({
          id: 'unit-2', title: translations['ru'].title, minTier: 1, textContent: translations['ru'].content,
          translationLanguageCode: 'ru',
          audioUrls: {
            Steve: 'course-content/module-2/unit-2/audio/2.-xerox-dont-be-a-copy-steve.mp3',
            Hannah: 'course-content/module-2/unit-2/audio/xerox-dont-be-a-copy-hannah.mp3',
          },
          videoUrls: {},
        }),
      }},
      {provide: AudioPlayerService, useValue: {activeTrack: signal(null), previewDuration: signal(83), isTrackAvailable: () => true, close: vi.fn(), pause: vi.fn(), prepareTrack: vi.fn(), formatTime: (value: number) => value ? '1:23' : '0:00'}},
    ]}).compileComponents();
    const preferences = TestBed.inject(UserPreferencesService);
    preferences.primaryLanguage.set('Russian');
    preferences.primaryLanguageChosen.set(true);
    preferences.secondaryLanguage.set('Cantonese');

    const fixture = TestBed.createComponent(CourseUnitComponent);
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.loading()).toBe(false));
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const reading = element.querySelector('[aria-label="Choose reading language"]') as HTMLSelectElement;
    const recording = element.querySelector('app-mentor-audio select') as HTMLSelectElement;

    expect(Array.from(reading.options).map(option => option.textContent?.trim())).toEqual(['Russian', 'Cantonese']);
    expect(reading.value).toBe('ru');
    expect(element.textContent).toContain('Урок второй: Не будь ксерокопией.');
    expect(element.textContent).toContain('Русский текст урока.');
    expect(Array.from(recording.options).map(option => option.textContent?.trim())).toEqual([
      'Alexei - Russian', 'Sophie - Cantonese',
    ]);
    expect(recording.selectedOptions[0]?.textContent).toContain('Alexei - Russian');
    expect(element.textContent).not.toContain('Steve - English');
    expect(element.textContent).not.toContain('Hannah - English');
    expect(element.textContent).toContain('1:23');

    reading.value = 'yue-HK';
    reading.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await vi.waitFor(() => expect(element.textContent).toContain('粵語課文。'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(reading.value).toBe('yue-HK');
    expect(element.querySelector('h1')?.textContent).toContain('唔好做影印本（XEROX）');
    expect(element.querySelector('h1')?.textContent).not.toContain('L.L');
    expect((element.querySelector('app-mentor-audio select') as HTMLSelectElement).selectedOptions[0]?.textContent).toContain('Sophie - Cantonese');
  });

  it('labels Module 1 Unit 5 Greek as Mateo even when Elena is a chosen mentor', async () => {
    const sign = vi.fn(async (path: string) => `https://storage.googleapis.com/${path}`);
    await TestBed.configureTestingModule({imports: [CourseUnitComponent], providers: [
      provideRouter([]),
      {provide: ActivatedRoute, useValue: {snapshot: {paramMap: convertToParamMap({moduleId: 'module-1', unitId: 'unit-5'})}}},
      {provide: FirebaseService, useValue: {
        userProfile: signal({selectedMentorIds: ['hannah', 'elena'], preferredLanguage: 'English', secondaryLanguage: 'Greek'}),
        getModuleCatalog: vi.fn().mockResolvedValue([]),
        subscriptionTier: signal(1),
        currentUser: signal({uid: 'listener'}),
        getCourseMediaUrlFromPath: sign,
        getSponsorProfile: vi.fn().mockResolvedValue(null),
        getCourseReadingTranslation: vi.fn(async () => ({title: 'Unit 5', content: 'Greek lesson', languageCode: 'el'})),
        getModuleUnit: vi.fn().mockResolvedValue({
          id: 'unit-5', title: 'Unit 5', minTier: 1, textContent: 'English lesson',
          audioUrls: {'Elena (greek)': 'course-content/module-1/unit-5/audio/elena-greek.mp3'},
          videoUrls: {},
        }),
      }},
      {provide: AudioPlayerService, useValue: {activeTrack: signal(null), previewDuration: signal(0), isTrackAvailable: () => true, close: vi.fn(), pause: vi.fn(), prepareTrack: vi.fn(), formatTime: () => '0:00'}},
    ]}).compileComponents();
    const preferences = TestBed.inject(UserPreferencesService);
    preferences.primaryLanguage.set('English');
    preferences.primaryLanguageChosen.set(true);
    preferences.secondaryLanguage.set('Greek');
    const fixture = TestBed.createComponent(CourseUnitComponent);
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.componentInstance.loading()).toBe(false));
    fixture.detectChanges();
    const labels = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('app-mentor-audio option')).map(option => option.textContent?.trim());
    expect(labels.some(label => label?.includes('Mateo - Greek'))).toBe(true);
    expect(labels.some(label => label?.includes('Elena - Greek'))).toBe(false);
  });

});
