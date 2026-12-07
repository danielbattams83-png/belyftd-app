import {Injectable, signal, effect, inject} from '@angular/core';
import {FirebaseService} from './firebase.service';

export type AppTheme = 'dark' | 'light';
export type AppFontSize = 'normal' | 'large' | 'extra-large';

@Injectable({
  providedIn: 'root',
})
export class ThemeAccessibilityService {
  private readonly firebase = inject(FirebaseService);
  readonly theme = signal<AppTheme>('light');
  readonly highContrast = signal<boolean>(false);
  readonly fontSize = signal<AppFontSize>('normal');
  readonly screenReaderMessage = signal<string>('');
  readonly saving = signal(false);
  readonly saveFeedback = signal('');
  private saveSequence = 0;

  constructor() {
    // Restore from localStorage if in browser
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('belyftd_theme') as AppTheme;
      if (savedTheme) {
        this.theme.set(savedTheme);
      } else {
        this.theme.set('light');
      }

      const savedContrast = localStorage.getItem('belyftd_contrast') === 'true';
      this.highContrast.set(savedContrast);

      const savedFontSize = localStorage.getItem('belyftd_font_size') as AppFontSize;
      if (savedFontSize === 'normal' || savedFontSize === 'large' || savedFontSize === 'extra-large') {
        this.fontSize.set(savedFontSize);
      }
    }

    // Effect to apply theme classes to the document element
    effect(() => {
      if (typeof document !== 'undefined') {
        const root = document.documentElement;
        const currentTheme = this.theme();
        const contrast = this.highContrast();
        const font = this.fontSize();

        if (currentTheme === 'dark') {
          root.classList.add('dark');
          root.classList.remove('light');
        } else {
          root.classList.add('light');
          root.classList.remove('dark');
        }

        if (contrast) {
          root.classList.add('high-contrast');
        } else {
          root.classList.remove('high-contrast');
        }

        root.classList.remove('text-lg-scale', 'text-size-large', 'text-size-extra-large');
        if (font === 'large') root.classList.add('text-size-large');
        if (font === 'extra-large') root.classList.add('text-size-extra-large');

        // Save preferences
        if (typeof window !== 'undefined') {
          localStorage.setItem('belyftd_theme', currentTheme);
          localStorage.setItem('belyftd_contrast', String(contrast));
          localStorage.setItem('belyftd_font_size', font);
        }
      }
    });

    effect(() => {
      const profile = this.firebase.userProfile();
      if (!profile) return;
      if (profile.themePreference === 'dark' || profile.themePreference === 'light') this.theme.set(profile.themePreference);
      if (typeof profile.highContrast === 'boolean') this.highContrast.set(profile.highContrast);
      if (profile.textSize === 'normal' || profile.textSize === 'large' || profile.textSize === 'extra-large') {
        this.fontSize.set(profile.textSize);
      }
    });
  }

  toggleTheme(): void {
    const nextTheme = this.theme() === 'dark' ? 'light' : 'dark';
    this.theme.set(nextTheme);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    }
    this.announce(`Theme changed to ${nextTheme} mode`);
    void this.persistPreferences();
  }

  toggleHighContrast(): void {
    const nextVal = !this.highContrast();
    this.highContrast.set(nextVal);
    this.announce(nextVal ? 'High contrast enabled' : 'Standard contrast enabled');
    void this.persistPreferences();
  }

  setFontSize(size: AppFontSize): void {
    const nextSize = size === 'large' || size === 'extra-large' ? size : 'normal';
    this.fontSize.set(nextSize);
    const label = nextSize === 'extra-large' ? 'extra large' : nextSize === 'large' ? 'large' : 'default';
    this.announce(`Text size set to ${label}`);
    void this.persistPreferences();
  }

  private async persistPreferences(): Promise<void> {
    const sequence = ++this.saveSequence;
    this.saving.set(true);
    this.saveFeedback.set('Saving…');
    let synced = false;
    try {
      synced = await this.firebase.savePreferenceFields({
        themePreference: this.theme(), highContrast: this.highContrast(), textSize: this.fontSize(),
      });
    } catch { synced = false; }
    if (sequence !== this.saveSequence) return;
    this.saving.set(false);
    this.saveFeedback.set(synced ? 'Accessibility preferences saved.' : 'Saved on this device. Reconnect and change a preference to sync it.');
  }

  announce(message: string): void {
    this.screenReaderMessage.set(message);
    setTimeout(() => {
      this.screenReaderMessage.set('');
    }, 3000);
  }
}
