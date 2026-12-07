import {TestBed} from '@angular/core/testing';
import {AppVideoService} from './app-video.service';
import {FirebaseService} from './firebase.service';
import {AudioPlayerService} from './audio-player.service';

describe('AppVideoService', () => {
  const getPublicAppVideo = vi.fn();
  const pause = vi.fn();

  beforeEach(() => {
    getPublicAppVideo.mockReset();
    pause.mockReset();
    TestBed.configureTestingModule({providers: [
      {provide: FirebaseService, useValue: {getPublicAppVideo}},
      {provide: AudioPlayerService, useValue: {pause}},
    ]});
  });

  it('loads and caches metadata and pauses other audio before opening', async () => {
    getPublicAppVideo.mockResolvedValue({
      title: 'App Walkthrough Video', url: 'https://media.example/video.mp4',
      posterUrl: 'https://media.example/poster.webp', durationSeconds: 286.67,
    });
    const service = TestBed.inject(AppVideoService);
    await service.open('walkthrough');
    await service.open('walkthrough');
    expect(pause).toHaveBeenCalledTimes(2);
    expect(getPublicAppVideo).toHaveBeenCalledOnce();
    expect(service.activeVideo()?.url).toBe('https://media.example/video.mp4');
    expect(service.loading()).toBe(false);
  });

  it('shows a useful state if a requested video has no Firestore record', async () => {
    getPublicAppVideo.mockResolvedValue(null);
    const service = TestBed.inject(AppVideoService);
    await service.open('investor');
    expect(service.errorMessage()).toContain('not available yet');
    expect(service.activeVideo()?.title).toBe('App Investor Video');
    service.close();
    expect(service.activeVideo()).toBeNull();
  });
});
