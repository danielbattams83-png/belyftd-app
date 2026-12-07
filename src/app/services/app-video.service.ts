import {Injectable, inject, signal} from '@angular/core';
import {FirebaseService, PublicAppVideoDocument} from './firebase.service';
import {AudioPlayerService} from './audio-player.service';

export type AppVideoId = 'walkthrough' | 'explainer' | 'investor';

export interface AppVideo extends PublicAppVideoDocument {
  id: AppVideoId;
}

const TITLES: Record<AppVideoId, string> = {
  walkthrough: 'App Walkthrough Video',
  explainer: 'App Explainer Video',
  investor: 'App Investor Video',
};

@Injectable({providedIn: 'root'})
export class AppVideoService {
  private readonly firebase = inject(FirebaseService);
  private readonly audioPlayer = inject(AudioPlayerService);
  private readonly cache = new Map<AppVideoId, AppVideo>();

  readonly activeVideo = signal<AppVideo | null>(null);
  readonly loading = signal(false);
  readonly errorMessage = signal('');
  readonly playbackRequest = signal(0);

  async open(id: AppVideoId): Promise<void> {
    this.playbackRequest.update(request => request + 1);
    this.audioPlayer.pause();
    this.errorMessage.set('');
    const cached = this.cache.get(id);
    if (cached) {
      this.loading.set(false);
      this.activeVideo.set(cached);
      return;
    }

    this.loading.set(true);
    this.activeVideo.set({id, title: TITLES[id], url: '', posterUrl: '', durationSeconds: 0});
    try {
      const record = await this.firebase.getPublicAppVideo(id);
      if (this.activeVideo()?.id !== id) return;
      if (!record?.url || !record.posterUrl) {
        this.errorMessage.set(TITLES[id] + ' is not available yet.');
        return;
      }
      const video = {id, ...record};
      this.cache.set(id, video);
      this.activeVideo.set(video);
    } catch (error) {
      console.error('[AppVideoService] Could not load app video metadata.', error);
      if (this.activeVideo()?.id === id) this.errorMessage.set('The video could not be loaded. Please try again.');
    } finally {
      if (this.activeVideo()?.id === id) this.loading.set(false);
    }
  }

  close(): void {
    this.loading.set(false);
    this.errorMessage.set('');
    this.activeVideo.set(null);
  }
}
