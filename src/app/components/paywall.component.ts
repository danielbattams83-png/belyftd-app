import {A11yModule} from '@angular/cdk/a11y';
import {ChangeDetectionStrategy, Component, computed, inject, input, output, signal} from '@angular/core';
import {
  ENTERPRISE_SPONSOR_MAILTO,
  SUBSCRIPTION_PLAN_CARDS,
  SubscriptionPlanCard,
  SubscriptionPlanId,
  planIdForTier,
} from '../models/subscription-plans';
import {SUBSCRIPTION_TIERS, SubscriptionPlan, SubscriptionTier} from '../models/tier.model';
import {FirebaseService} from '../services/firebase.service';

@Component({
  selector: 'app-paywall',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [A11yModule],
  templateUrl: './paywall.component.html',
  styleUrl: './paywall.component.scss',
})
export class PaywallComponent {
  private readonly firebase = inject(FirebaseService, {optional: true});

  readonly plans = SUBSCRIPTION_PLAN_CARDS;
  readonly standardPlans = SUBSCRIPTION_PLAN_CARDS.filter(plan => plan.tier < 4);
  readonly enterprisePlan = SUBSCRIPTION_PLAN_CARDS.find(plan => plan.tier === 4);
  readonly selectedTier = input<SubscriptionTier | null>(null);
  readonly activePlanId = input<SubscriptionPlanId | null>(null);
  readonly checkoutRequested = output<SubscriptionPlan>();
  readonly checkoutPlan = signal<SubscriptionPlanCard | null>(null);
  readonly inquiryOpen = signal(false);
  readonly enterpriseMailto = ENTERPRISE_SPONSOR_MAILTO;
  readonly currentPlanId = computed(() => this.activePlanId() ?? planIdForTier(this.firebase?.subscriptionTier?.() ?? 0));

  private trigger: HTMLElement | null = null;

  choosePlan(plan: SubscriptionPlanCard, trigger?: EventTarget | null): void {
    if (trigger instanceof HTMLElement) this.trigger = trigger;
    if (plan.action === 'inquiry') {
      this.openSponsorInquiry();
      return;
    }
    this.checkoutPlan.set(plan);
    const entitlement = SUBSCRIPTION_TIERS.find(item => item.tier === plan.tier);
    if (entitlement) this.checkoutRequested.emit(entitlement);
  }

  closeCheckout(): void {
    if (!this.checkoutPlan()) return;
    this.checkoutPlan.set(null);
    queueMicrotask(() => this.trigger?.focus());
  }

  closeInquiry(): void {
    if (!this.inquiryOpen()) return;
    this.inquiryOpen.set(false);
    queueMicrotask(() => this.trigger?.focus());
  }

  private openSponsorInquiry(): void {
    this.inquiryOpen.set(true);
    if (typeof window !== 'undefined') window.location.href = this.enterpriseMailto;
  }
}
