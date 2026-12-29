import {ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {AudioTrack} from '../models/app.models';
import {AudioPlayerService} from '../services/audio-player.service';
import {courseReadingLanguageForLabel} from '../services/course-reading-languages';
import {withMentorVoice} from '../services/mentor-voices';

@Component({
  selector: 'app-mentor-audio',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {class: 'block max-w-full'},
  styles: `.mentor-audio-card { max-width: 100%; padding: 1rem; border-radius: 12px; }`,
  template: `
    @if (selectedTrack()) {
    <section class="mentor-audio-card card space-y-4 rounded-3xl border border-slate-700 bg-[#333333] p-5 text-white shadow-xl" aria-label="Mentor audio player">
      @if (selectedTrack(); as track) {
        <label class="block space-y-2 text-sm font-semibold">
          <span>Mentor recording</span>
          <select class="w-full rounded-xl border border-slate-600 bg-[#333333] p-3 text-white focus-accessible"
            [value]="track.id" (change)="selectTrack($event)">
            @for (option of availableTracks(); track option.id) {
              <option [value]="option.id" [selected]="option.id === track.id">{{ option.speaker }}</option>
            }
          </select>
        </label>
        <div class="flex items-center justify-between gap-3">
          <span class="text-sm font-bold text-(--brand-accent)">{{ track.speaker }}</span>
          <button type="button" (click)="togglePlay()" class="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-(--brand-accent) text-white hover:bg-(--brand-accent-hover) focus-accessible"
            [attr.aria-label]="isCurrent() && player.isLoading() ? 'Cancel loading' : isCurrent() && player.isPlaying() ? 'Pause audio' : 'Play audio'">
            <mat-icon>{{ isCurrent() && player.isLoading() ? 'hourglass_top' : isCurrent() && player.isPlaying() ? 'pause' : 'play_arrow' }}</mat-icon>
          </button>
        </div>
        <input type="range" min="0" step="0.1" [max]="isCurrent() ? player.duration() : 0"
          [value]="isCurrent() ? player.currentTime() : 0" [disabled]="!isCurrent() || !player.duration()"
          (input)="seek($event)" aria-label="Seek mentor recording"
          class="h-2 w-full cursor-pointer appearance-none rounded-full accent-(--brand-accent) focus-accessible"
          [style.background]="progressBackground()" />
        <div class="flex justify-between text-xs text-slate-300">
          <span>{{ player.formatTime(isCurrent() ? player.currentTime() : 0) }}</span>
          <span>{{ player.formatTime(isCurrent() ? player.duration() : player.previewDuration()) }}</span>
        </div>
        @if (isCurrent() && player.isLoading()) { <p role="status" class="text-sm text-slate-300">Loading recording...</p> }
      }
    </section>
    }
  `,
})
export class MentorAudioComponent {
  readonly tracks = input.required<AudioTrack[]>();
  readonly preferredLanguage = input('');
  readonly player = inject(AudioPlayerService);
  readonly languageSelected = output<string>();
  private readonly selectedId = signal('');
  private readonly manualSelection = signal(false);
  readonly availableTracks = computed(() => this.tracks().filter(track => this.player.isTrackAvailable(track)));
  readonly selectedTrack = computed(() => this.availableTracks().find(track => track.id === this.selectedId()) ?? this.availableTracks()[0]);
  readonly isCurrent = computed(() => !!this.selectedTrack() && this.player.activeTrack()?.id === this.selectedTrack()?.id);
  readonly progressBackground = computed(() => {
    const percent = this.isCurrent() ? this.player.progressPercent() : 0;
    return `linear-gradient(to right, var(--brand-accent) ${percent}%, #475569 ${percent}%)`;
  });

  constructor() {
    effect(() => {
      const languageCode = this.preferredLanguage();
      const tracks = this.availableTracks();
      if (!languageCode) return;
      const current = tracks.find(track => track.id === this.selectedId());
      const currentCode = courseReadingLanguageForLabel(current?.language ?? '')?.code;
      if (this.manualSelection() && currentCode === languageCode) return;
      this.manualSelection.set(false);
      const match = tracks.find(track => courseReadingLanguageForLabel(track.language ?? '')?.code === languageCode);
      if (match && match.id !== this.selectedId()) {
        if (this.isCurrent()) this.player.pause();
        this.selectedId.set(match.id);
      }
    });
    effect(() => {
      const track = this.selectedTrack();
      if (track) void this.player.prepareTrack?.(track);
    });
    effect(() => {
      const language = this.selectedTrack()?.language;
      if (language) this.languageSelected.emit(language);
    });
  }

  selectTrack(event: Event): void {
    if (this.isCurrent()) this.player.pause();
    const id = (event.target as HTMLSelectElement).value;
    this.manualSelection.set(true);
    this.selectedId.set(id);
    const track = this.availableTracks().find(item => item.id === id);
    if (track?.language) this.languageSelected.emit(track.language);
  }

  togglePlay(): void {
    const track = this.selectedTrack();
    if (!track) return;
    if (this.isCurrent()) this.player.togglePlay();
    else void this.player.playTrack(withMentorVoice(track));
  }

  seek(event: Event): void {
    if (this.isCurrent()) this.player.seek(Number((event.target as HTMLInputElement).value));
  }
}
