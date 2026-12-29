import {signal} from '@angular/core';
import {TestBed} from '@angular/core/testing';
import {PaywallComponent} from './paywall.component';
import {FirebaseService} from '../services/firebase.service';
import {ENTERPRISE_SPONSOR_MAILTO} from '../models/subscription-plans';

describe('subscription checkout entitlements', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PaywallComponent],
      providers: [{provide: FirebaseService, useValue: {isLoggedIn: signal(false), subscriptionTier: signal(0)}}],
    });
  });

  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('renders all four plans with names, prices, and badges', () => {
    const fixture = TestBed.createComponent(PaywallComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Starter Partner');
    expect(element.textContent).toContain('Community Catalyst');
    expect(element.textContent).toContain('Impact Leader');
    expect(element.textContent).toContain('Enterprise Sponsor');
    for (const price of ['$14.99', '$29.99', '$49.99', '$69.99']) expect(element.textContent).toContain(price);
    expect(element.textContent).toContain('Most Popular');
    expect(element.textContent).toContain('Enterprise / Co-Branded');
    expect(element.textContent).toContain('Mentor intro videos');
    expect(element.textContent).toContain('Everything in Impact Leader, plus:');
    expect(element.querySelector('.enterprise')?.textContent).not.toContain('All 21 modules and supplemental reading');
    expect(element.textContent).toContain('Cancel anytime · Subscriptions launching soon');
  });

  it('opens the checkout preview for Tiers 1-3 and restores focus on Escape or Close', () => {
    const fixture = TestBed.createComponent(PaywallComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    const checkout = vi.fn();
    component.checkoutRequested.subscribe(checkout);
    const button = fixture.nativeElement.querySelector('.plan button') as HTMLButtonElement;
    button.focus();
    button.click();
    fixture.detectChanges();
    expect(checkout).toHaveBeenCalledWith(expect.objectContaining({tier: 1, moduleAccess: 5, price: 14.99, currency: 'USD'}));
    expect(fixture.nativeElement.querySelector('[role="dialog"]')?.textContent).toContain('Checkout isn’t connected yet');
    (fixture.nativeElement.querySelector('.checkout-dialog') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(button);

    button.click();
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('.checkout-dialog button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('sends Become a Sponsor to the partner inquiry flow instead of checkout', () => {
    const fixture = TestBed.createComponent(PaywallComponent);
    fixture.detectChanges();
    const href = vi.spyOn(window, 'location', 'get');
    const location = {href: ''};
    href.mockReturnValue(location as Location);
    const button = fixture.nativeElement.querySelector('.enterprise__cta') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
    expect(location.href).toBe(ENTERPRISE_SPONSOR_MAILTO);
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.textContent).toContain('Enterprise Sponsor inquiry');
    expect(dialog.textContent).not.toContain('Checkout isn’t connected yet');
    expect(dialog.querySelector('a')?.getAttribute('href')).toBe(ENTERPRISE_SPONSOR_MAILTO);
    href.mockRestore();
  });

  it('shows a Current Plan badge when activePlanId is set', () => {
    const fixture = TestBed.createComponent(PaywallComponent);
    fixture.componentRef.setInput('activePlanId', 'impact-leader');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#partner-tier-3')?.textContent).toContain('Current Plan');
  });
});
