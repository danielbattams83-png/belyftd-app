import {TestBed} from '@angular/core/testing';
import {provideRouter, Router} from '@angular/router';
import {COMMUNITY_PARTNERS, CommunityPartner} from '../models/partners';
import {PartnersDirectoryComponent} from './partners-directory.component';
import {PartnerWithUsComponent} from './partner-page.component';

describe('subscriptions and active partners', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{path: 'partners', children: []}])],
    });
  });

  afterEach(() => {
    document.querySelector('.cdk-overlay-container')?.replaceChildren();
    document.querySelector('.app-shell')?.removeAttribute('inert');
    document.body.style.overflow = '';
    document.body.style.paddingRight = '';
    void TestBed.inject(Router).navigateByUrl('/partners');
  });

  it('shows all four prices and selection buttons without the removed sections', async () => {
    const fixture = TestBed.createComponent(PartnerWithUsComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    for (const price of ['$14.99', '$29.99', '$49.99', '$69.99']) expect(element.textContent).toContain(price);
    expect(element.querySelectorAll('.plan button')).toHaveLength(3);
    expect(element.querySelector('.enterprise__cta')).not.toBeNull();
    expect(element.textContent).toContain('Our Partners');
    expect(element.textContent).not.toMatch(/Have a Partner Redemption Code|Become a Partner Sponsor|Explore Impact Leader|Explore Enterprise Sponsor/);
    expect(element.querySelector('input')).toBeNull();
    (element.querySelector('.plan button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(element.querySelector('[role="dialog"]')?.textContent).toContain('Checkout isn’t connected yet');
  });

  it('renders exactly the two real partners and no placeholder cards or hash CTAs', async () => {
    const fixture = TestBed.createComponent(PartnersDirectoryComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const cards = [...element.querySelectorAll('.partner-card')];
    expect(cards).toHaveLength(2);
    expect(element.textContent).toContain('I-Afrika');
    expect(element.textContent).toContain('United World Ministries');
    expect(element.textContent).not.toMatch(/Harbour City Rowing Club|Ironbark Netball Association|Phoenix Project Design Solutions/);
    expect(element.querySelector('a[href="#"]')).toBeNull();
    expect(cards.every(card => card.getAttribute('aria-label')?.includes('organizations') !== true)).toBe(true);
    expect(element.querySelector('#our-partners-title')?.textContent).toBe('Our Partners');
    expect(element.textContent).toContain('organizations');
  });

  it('opens the expanded modal with contacts, socials, quote, and a white-pill logo', async () => {
    const fixture = TestBed.createComponent(PartnersDirectoryComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('#partner-card-iafrika') as HTMLButtonElement;
    card.focus();
    card.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('The streets are no place for any child');
    expect(dialog.textContent).toContain('immanuelafrika@gmail.com');
    expect(dialog.textContent).toContain('+254 721 558 578');
    expect(dialog.querySelector('a[href="https://www.facebook.com/IAfrikaNFP"]')).not.toBeNull();
    expect(dialog.querySelector('.logo-badge img')?.getAttribute('src')).toBe('/assets/partners/iafrika_logo.webp');
    expect(dialog.querySelector('.logo-badge')).not.toBeNull();
    const visit = dialog.querySelector('.partner-dialog__visit') as HTMLAnchorElement;
    expect(visit.getAttribute('href')).toBe('https://www.immanuelafrika.org/');
    expect(visit.target).toBe('_blank');
    expect(visit.rel).toContain('noopener');

    (document.querySelector('.partner-dialog') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(card);
  });

  it('closes from the backdrop and restores focus to the triggering card', async () => {
    const fixture = TestBed.createComponent(PartnersDirectoryComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('#partner-card-uwm') as HTMLButtonElement;
    card.focus();
    card.click();
    fixture.detectChanges();
    await fixture.whenStable();
    (document.querySelector('.partners-overlay') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement).toBe(card);
  });

  it('opens United World Ministries directly from ?open=uwm', async () => {
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/partners?open=uwm');
    const fixture = TestBed.createComponent(PartnersDirectoryComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog?.textContent).toContain('United World Ministries');
    expect(dialog?.textContent).toContain('Uniting communities and spreading the word of Jesus');
    expect(dialog?.querySelector('.logo-badge--wide')).not.toBeNull();
  });

  it('keeps wide and contain logo shapes in the simple fallback template', async () => {
    const fallback: CommunityPartner = {
      ...COMMUNITY_PARTNERS[1],
      id: 'future-partner',
      description: undefined,
      quote: undefined,
      logoShape: 'wide',
      expandedLogoShape: 'contain',
    };
    const fixture = TestBed.createComponent(PartnersDirectoryComponent);
    fixture.componentRef.setInput('partners', [fallback]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.logo-badge--wide')).not.toBeNull();
    (fixture.nativeElement.querySelector('.partner-card') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    const dialog = document.querySelector('.partner-dialog--simple') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.querySelector('.logo-badge--contain')).not.toBeNull();
    expect(dialog.querySelector('.partner-dialog__description')).toBeNull();
  });
});
