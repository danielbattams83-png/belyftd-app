import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {AppVideoModalComponent} from './app-video-modal.component';
import {AppVideoService} from '../services/app-video.service';

describe('AppVideoModalComponent', () => {
  it('uses the poster and resets media when the dialog closes', async () => {
    const activeVideo = signal<any>(null);
    const service = {
      activeVideo,
      loading: signal(false),
      errorMessage: signal(''),
      close: vi.fn(() => activeVideo.set(null)),
      playbackRequest: signal(0),
    };
    await TestBed.configureTestingModule({
      imports: [AppVideoModalComponent],
      providers: [{provide: AppVideoService, useValue: service}],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppVideoModalComponent);
    activeVideo.set({
      id: 'walkthrough', title: 'App Walkthrough Video',
      url: 'https://media.example/video.mp4', posterUrl: 'https://media.example/poster.webp', durationSeconds: 286,
    });
    fixture.detectChanges();
    const video = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(video.poster).toContain('poster.webp');
    expect(video.preload).toBe('metadata');
    expect(video.playsInline).toBe(true);
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
    fixture.componentInstance.onEscape();
    fixture.detectChanges();
    expect(pause).toHaveBeenCalled();
    expect(load).toHaveBeenCalled();
    expect(service.close).toHaveBeenCalledOnce();
    expect(fixture.nativeElement.querySelector('[role=\"dialog\"]')).toBeNull();
    vi.restoreAllMocks();
    fixture.destroy();
  });
});
