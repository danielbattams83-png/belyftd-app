import {TestBed} from '@angular/core/testing';
import {signal} from '@angular/core';
import {FirebaseService} from './firebase.service';
import {ThemeAccessibilityService} from './theme-accessibility.service';

describe('ThemeAccessibilityService', () => {
  const savePreferenceFields = vi.fn().mockResolvedValue(true);
  beforeEach(() => {
    localStorage.clear();
    savePreferenceFields.mockClear();
    TestBed.configureTestingModule({providers: [{provide: FirebaseService, useValue: {userProfile: signal(null), savePreferenceFields}}]});
  });
  afterEach(() => document.documentElement.classList.remove('dark', 'light', 'high-contrast', 'text-size-large', 'text-size-extra-large'));

  it('applies contrast and text-size settings to the document and saves them', async () => {
    const service = TestBed.inject(ThemeAccessibilityService);
    service.toggleHighContrast();
    service.setFontSize('extra-large');
    TestBed.tick();
    expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
    expect(document.documentElement.classList.contains('text-size-extra-large')).toBe(true);
    await vi.waitFor(() => expect(savePreferenceFields).toHaveBeenCalled());
    expect(savePreferenceFields).toHaveBeenLastCalledWith({themePreference: 'light', highContrast: true, textSize: 'extra-large'});
  });
});
