import {ChangeDetectionStrategy, Component, computed, input, output, signal} from '@angular/core';
import {MentorIntroPlayerComponent} from './mentor-intro-player.component';
import {defaultMentorIntro, mentorIntrosForMentor} from '../models/mentor-intro-videos';

@Component({
  selector: 'app-mentor-card-intro',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MentorIntroPlayerComponent],
  template: `
    @if (intro(); as video) {
      <div class="mentor-intro-block">
        @if (options().length > 1) {
          <div class="mentor-intro-langs" role="group" [attr.aria-label]="mentorName() + ' intro language'">
            @for (option of options(); track option.lang) {
              <button
                type="button"
                class="mentor-intro-lang"
                [class.is-active]="video.lang === option.lang"
                [attr.aria-pressed]="video.lang === option.lang"
                (click)="choose(option.lang)"
              >{{ option.languageLabel }}</button>
            }
          </div>
        }
        <app-mentor-intro-player
          [src]="video.videoUrl"
          [poster]="poster()"
          [label]="mentorName() + ' ' + video.languageLabel + ' intro'"
        />
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .mentor-intro-block { display: flex; flex-direction: column; gap: 0.65rem; }
    .mentor-intro-langs { display: flex; flex-wrap: wrap; gap: 0.4rem; }
    .mentor-intro-lang {
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 999px;
      background: rgba(15, 23, 42, 0.45);
      color: #e2e8f0;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.28rem 0.7rem;
      cursor: pointer;
    }
    .mentor-intro-lang.is-active { background: #4f46e5; border-color: #818cf8; color: #fff; }
  `,
})
export class MentorCardIntroComponent {
  readonly mentorId = input.required<string>();
  readonly mentorName = input.required<string>();
  readonly poster = input.required<string>();
  readonly activeLanguage = input('en');
  readonly languageChange = output<string>();
  private readonly selectedLang = signal<string | null>(null);
  readonly options = computed(() => mentorIntrosForMentor(this.mentorId()));
  readonly intro = computed(() => defaultMentorIntro(this.mentorId(), this.selectedLang() || this.activeLanguage() || 'en'));

  choose(lang: string): void {
    this.selectedLang.set(lang);
    this.languageChange.emit(lang);
  }
}
