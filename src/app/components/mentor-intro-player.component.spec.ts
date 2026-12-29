import {TestBed} from '@angular/core/testing';
import {MentorIntroPlayerComponent} from './mentor-intro-player.component';

describe('MentorIntroPlayerComponent', () => {
  it('renders a poster-backed 9:16 player and reloads when the source changes', async () => {
    await TestBed.configureTestingModule({imports: [MentorIntroPlayerComponent]}).compileComponents();
    const fixture = TestBed.createComponent(MentorIntroPlayerComponent);
    fixture.componentRef.setInput('src', 'https://example.test/en.mp4');
    fixture.componentRef.setInput('poster', '/mentors/hannah.webp');
    fixture.componentRef.setInput('label', 'Hannah English intro');
    fixture.detectChanges();

    const first = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(first.getAttribute('poster')).toBe('/mentors/hannah.webp');
    expect(first.getAttribute('src')).toBe('https://example.test/en.mp4');
    expect(first.hasAttribute('controls')).toBe(true);
    expect(first.hasAttribute('playsinline')).toBe(true);
    expect(first.getAttribute('preload')).toBe('metadata');

    fixture.componentRef.setInput('src', 'https://example.test/es-419.mp4');
    fixture.componentRef.setInput('label', 'Hannah Spanish intro');
    fixture.detectChanges();

    const second = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(second).not.toBe(first);
    expect(second.getAttribute('src')).toBe('https://example.test/es-419.mp4');
    expect(second.getAttribute('poster')).toBe('/mentors/hannah.webp');
  });
});
