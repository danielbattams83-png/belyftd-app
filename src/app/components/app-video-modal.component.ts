import {ChangeDetectionStrategy, Component, ElementRef, HostListener, effect, inject, signal, viewChild} from '@angular/core';
import {AppVideoService} from '../services/app-video.service';

@Component({
  selector: 'app-video-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (videos.activeVideo(); as video) {
      <div class="fixed inset-0 z-[1300] flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-md sm:items-center sm:p-5" role="presentation" (click)="close()">
        <section class="relative w-full max-w-5xl overflow-hidden rounded-t-3xl border border-white/15 bg-slate-950/90 p-4 text-white shadow-2xl shadow-black/50 sm:rounded-3xl sm:p-6" role="dialog" aria-modal="true" aria-labelledby="app-video-modal-title" (click)="$event.stopPropagation()">
          <header class="mb-4 flex items-center justify-between gap-4">
            <div class="min-w-0">
              <p class="text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-300">Lyft&apos;d videos</p>
              <h2 id="app-video-modal-title" class="mt-1 truncate text-lg font-bold sm:text-xl">{{ video.title }}</h2>
            </div>
            <button type="button" (click)="close()" aria-label="Close video" title="Close video" class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-lg transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </header>
          @if (videos.loading()) {
            <div class="flex aspect-video items-center justify-center rounded-2xl border border-white/10 bg-slate-900 text-sm text-slate-300" role="status">Loading video…</div>
          } @else if (video.url) {
            <video #player class="max-h-[72vh] w-full rounded-2xl bg-black object-contain" controls autoplay playsinline preload="metadata" [poster]="video.posterUrl" [src]="video.url" (playing)="autoplayBlocked.set(false)"></video>
            @if (autoplayBlocked()) {
              <p class="mt-3 text-sm text-amber-200" role="status">Your browser blocked autoplay with sound. Press Play to start the video.</p>
            }
            <p class="mt-3 text-xs text-slate-400">{{ formatDuration(video.durationSeconds) }}</p>
          } @else {
            <div class="flex aspect-video items-center justify-center rounded-2xl border border-white/10 bg-slate-900 px-5 text-center text-sm text-slate-300" role="status">{{ videos.errorMessage() }}</div>
          }
        </section>
      </div>
    }
  `,
})
export class AppVideoModalComponent {
  readonly videos = inject(AppVideoService);
  private readonly player = viewChild<ElementRef<HTMLVideoElement>>('player');
  readonly autoplayBlocked = signal(false);
  private lastPlaybackRequest = 0;

  private readonly playbackEffect = effect(() => {
    const request = this.videos.playbackRequest();
    const video = this.videos.activeVideo();
    const player = this.player()?.nativeElement;
    if (!request || request === this.lastPlaybackRequest || !video?.url || !player) return;

    this.lastPlaybackRequest = request;
    this.autoplayBlocked.set(false);
    player.muted = false;
    player.volume = 1;
    void player.play().then(() => {
      if (this.videos.playbackRequest() === request) this.autoplayBlocked.set(false);
    }).catch(() => {
      if (this.videos.playbackRequest() === request) this.autoplayBlocked.set(true);
    });
  });

  @HostListener('document:keydown.escape') onEscape(): void {
    if (this.videos.activeVideo()) this.close();
  }

  close(): void {
    const player = this.player()?.nativeElement;
    if (player) {
      player.pause();
      player.currentTime = 0;
      player.removeAttribute('src');
      player.load();
    }
    this.autoplayBlocked.set(false);
    this.videos.close();
  }

  formatDuration(seconds: number): string {
    if (!Number.isFinite(seconds) || seconds <= 0) return '';
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, '0');
    return minutes + ':' + remainingSeconds;
  }
}
