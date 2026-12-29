import {ChangeDetectionStrategy, Component, computed, inject} from '@angular/core';
import {MentorIntroPlayerComponent} from './mentor-intro-player.component';
import {mentorIntroForLanguage} from '../models/mentor-intro-videos';
import {PRODUCTION_MENTORS} from '../services/production-mentors';
import {UserPreferencesService} from '../services/user-preferences.service';

@Component({
  selector: 'app-mentor-welcome',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MentorIntroPlayerComponent],
  template: `
    @if (intro(); as video) {
      <section class="mentor-welcome" aria-labelledby="mentor-welcome-heading">
        <div class="mentor-welcome__copy">
          <p class="mentor-welcome__eyebrow">Mentor welcome</p>
          <h2 id="mentor-welcome-heading">{{ mentorName() }} welcomes you in {{ video.languageLabel }}</h2>
          <p>Watch a short hello in your selected language, then continue into the modules below.</p>
        </div>
        <app-mentor-intro-player
          [src]="video.videoUrl"
          [poster]="video.poster"
          [label]="mentorName() + ' ' + video.languageLabel + ' intro'"
        />
      </section>
    }
  `,
  styles: `
    :host { display: block; width: 100%; }
    .mentor-welcome {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.25rem;
      width: 100%;
      max-width: 56rem;
      margin: 0.5rem auto 1.25rem;
      padding: 1.25rem;
      border-radius: 1.5rem;
      border: 1px solid rgba(148, 163, 184, 0.28);
      background: #fff;
    }
    :host-context(.dark) .mentor-welcome { background: #0f172a; border-color: rgba(148, 163, 184, 0.2); }
    .mentor-welcome__copy { max-width: 28rem; text-align: center; }
    .mentor-welcome__eyebrow {
      margin: 0 0 0.35rem;
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #4f46e5;
    }
    .mentor-welcome h2 { margin: 0; font-size: 1.35rem; line-height: 1.25; }
    .mentor-welcome p { margin: 0.55rem 0 0; font-size: 0.95rem; color: #475569; }
    :host-context(.dark) .mentor-welcome p { color: #cbd5e1; }
    @media (min-width: 768px) {
      .mentor-welcome {
        flex-direction: row;
        justify-content: center;
        align-items: center;
        gap: 2rem;
        padding: 1.5rem 1.75rem;
      }
      .mentor-welcome__copy { text-align: left; }
    }
  `,
})
export class MentorWelcomeComponent {
  private readonly preferences = inject(UserPreferencesService);
  readonly intro = computed(() => mentorIntroForLanguage(this.preferences.primaryLanguageCode() || 'en'));
  readonly mentorName = computed(() => PRODUCTION_MENTORS.find(mentor => mentor.id === this.intro().mentorId)?.name ?? 'Your mentor');
}
