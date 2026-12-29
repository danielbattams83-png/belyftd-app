import {ChangeDetectionStrategy, Component, computed, input} from '@angular/core';

@Component({
  selector: 'app-mentor-intro-player',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="mentor-intro-player">
      <div class="mentor-intro-player__frame">
        @for (token of [reloadToken()]; track token) {
          <video
            class="mentor-intro-video"
            [src]="src()"
            [poster]="poster()"
            [attr.aria-label]="label()"
            controls
            playsinline
            preload="metadata"
          ></video>
        }
      </div>
    </figure>
  `,
  styles: `
    :host { display: block; width: 100%; }
    .mentor-intro-player { margin: 0; }
    .mentor-intro-player__frame {
      position: relative;
      width: min(100%, 340px);
      max-height: 560px;
      margin-inline: auto;
      aspect-ratio: 9 / 16;
      overflow: hidden;
      border-radius: 1.25rem;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: #020617;
      box-shadow: 0 16px 32px -20px rgba(15, 23, 42, 0.7);
    }
    .mentor-intro-video {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center top;
      background: #020617;
    }
  `,
})
export class MentorIntroPlayerComponent {
  readonly src = input.required<string>();
  readonly poster = input.required<string>();
  readonly label = input('Mentor intro video');
  readonly reloadToken = computed(() => `${this.src()}|${this.poster()}`);
}
