import {A11yModule} from '@angular/cdk/a11y';
import {Overlay, OverlayRef} from '@angular/cdk/overlay';
import {TemplatePortal} from '@angular/cdk/portal';
import {isPlatformBrowser} from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  TemplateRef,
  ViewContainerRef,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {ActivatedRoute, Router} from '@angular/router';
import {
  COMMUNITY_PARTNERS,
  CommunityPartner,
  PartnerQuote,
  findCommunityPartner,
  isExternalPartnerUrl,
  partnerQuoteParts,
} from '../models/partners';

@Component({
  selector: 'app-partners-directory',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule],
  templateUrl: './partners-directory.component.html',
  styleUrl: './partners-directory.component.scss',
  encapsulation: ViewEncapsulation.None,
})
export class PartnersDirectoryComponent {
  private readonly overlay = inject(Overlay);
  private readonly viewContainerRef = inject(ViewContainerRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialogTemplate = viewChild<TemplateRef<unknown>>('dialogTemplate');

  readonly partners = input<readonly CommunityPartner[]>(COMMUNITY_PARTNERS);
  readonly selected = signal<CommunityPartner | null>(null);
  readonly mediaHeight = '220px';

  private overlayRef: OverlayRef | null = null;
  private trigger: HTMLElement | null = null;
  private previousOverflow = '';
  private previousPaddingRight = '';
  private shellWasInert = false;

  readonly selectedId = computed(() => this.selected()?.id ?? null);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(params => {
      const requested = findCommunityPartner(params.get('open'), this.partners());
      if (requested) {
        this.openPartner(requested.id, this.cardElement(requested.id), {syncQuery: false});
        return;
      }
      if (this.selected()) this.closePartner({syncQuery: false});
    });

    effect(() => {
      const partner = this.selected();
      const template = this.dialogTemplate();
      if (!isPlatformBrowser(this.platformId) || !template) return;
      if (partner) this.attachOverlay(template);
      else this.detachOverlay();
    });

    this.destroyRef.onDestroy(() => this.detachOverlay());
  }

  quoteParts(quote: PartnerQuote) {
    return partnerQuoteParts(quote);
  }

  canVisit(url: string): boolean {
    return isExternalPartnerUrl(url);
  }

  openPartner(id: string, trigger?: EventTarget | null, options: {syncQuery?: boolean} = {}): void {
    const partner = findCommunityPartner(id, this.partners());
    if (!partner) return;
    if (trigger instanceof HTMLElement) this.trigger = trigger;
    else if (!this.trigger) this.trigger = this.cardElement(id);
    this.selected.set(partner);
    if (options.syncQuery !== false) this.syncOpenQuery(partner.id);
  }

  closePartner(options: {syncQuery?: boolean} = {}): void {
    if (!this.selected()) return;
    this.selected.set(null);
    if (options.syncQuery !== false) this.syncOpenQuery(null);
    queueMicrotask(() => this.trigger?.focus());
  }

  private cardElement(id: string): HTMLElement | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    return document.getElementById('partner-card-' + id);
  }

  private syncOpenQuery(id: string | null): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const current = this.route.snapshot.queryParamMap.get('open');
    if ((id ?? null) === (current ?? null)) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {open: id},
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private attachOverlay(template: TemplateRef<unknown>): void {
    if (!this.overlayRef) {
      this.overlayRef = this.overlay.create({
        hasBackdrop: false,
        scrollStrategy: this.overlay.scrollStrategies.block(),
        positionStrategy: this.overlay.position().global().top('0').left('0'),
        width: '100%',
        height: '100%',
        panelClass: 'partners-overlay-pane',
      });
      this.overlayRef.keydownEvents().pipe(takeUntilDestroyed(this.destroyRef)).subscribe(event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.closePartner();
        }
      });
    }
    if (!this.overlayRef.hasAttached()) {
      this.overlayRef.attach(new TemplatePortal(template, this.viewContainerRef));
    }
    this.lockBackground();
  }

  private detachOverlay(): void {
    this.overlayRef?.detach();
    this.unlockBackground();
  }

  private lockBackground(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const shell = document.querySelector('.app-shell');
    if (shell && !shell.hasAttribute('inert')) {
      shell.setAttribute('inert', '');
      this.shellWasInert = true;
    }
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    this.previousOverflow = document.body.style.overflow;
    this.previousPaddingRight = document.body.style.paddingRight;
    document.body.style.overflow = 'hidden';
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
  }

  private unlockBackground(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (this.shellWasInert) {
      document.querySelector('.app-shell')?.removeAttribute('inert');
      this.shellWasInert = false;
    }
    document.body.style.overflow = this.previousOverflow;
    document.body.style.paddingRight = this.previousPaddingRight;
  }
}
