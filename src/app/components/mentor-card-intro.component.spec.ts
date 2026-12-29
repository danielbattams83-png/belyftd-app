import {TestBed} from '@angular/core/testing';
import {MentorCardIntroComponent} from './mentor-card-intro.component';

describe('MentorCardIntroComponent', () => {
  it('defaults a bilingual mentor to the active language and reloads after a pill change', async () => {
    await TestBed.configureTestingModule({imports: [MentorCardIntroComponent]}).compileComponents();
    const fixture = TestBed.createComponent(MentorCardIntroComponent);
    fixture.componentRef.setInput('mentorId', 'hannah');
    fixture.componentRef.setInput('mentorName', 'Hannah');
    fixture.componentRef.setInput('poster', '/mentors/hannah.webp');
    fixture.componentRef.setInput('activeLanguage', 'es-419');
    fixture.detectChanges();

    const first = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(first.getAttribute('src')).toContain('es-419.mp4');
    expect(first.getAttribute('poster')).toBe('/mentors/hannah.webp');

    const english = [...fixture.nativeElement.querySelectorAll('button')].find(button => button.textContent?.includes('English')) as HTMLButtonElement;
    english.click();
    fixture.detectChanges();

    const second = fixture.nativeElement.querySelector('video') as HTMLVideoElement;
    expect(second.getAttribute('src')).toContain('en.mp4');
    expect(second).not.toBe(first);
  });
});
