import {SubscriptionTier} from './tier.model';

export type SubscriptionPlanId = 'starter-partner' | 'community-catalyst' | 'impact-leader' | 'enterprise-sponsor';

export interface SubscriptionPlanCard {
  id: SubscriptionPlanId;
  tier: SubscriptionTier;
  name: string;
  oneLiner: string;
  price: string;
  priceSuffix: string;
  cta: string;
  ariaLabel: string;
  badge?: string;
  featured?: boolean;
  leadIn?: string;
  features: readonly string[];
  action: 'checkout' | 'inquiry';
}

export const ENTERPRISE_SPONSOR_MAILTO =
  'mailto:info@lifted-app.com?subject=Enterprise%20Sponsor%20Inquiry%20%E2%80%94%20Lyft%27d';

export const SUBSCRIPTION_PLAN_CARDS: readonly SubscriptionPlanCard[] = [
  {
    id: 'starter-partner',
    tier: 1,
    name: 'Starter Partner',
    oneLiner: 'Get started',
    price: '$14.99',
    priceSuffix: 'USD / mo',
    cta: 'Choose Starter',
    ariaLabel: 'Choose Starter Partner, $14.99 USD per month',
    features: ['All units in Modules 1–5', 'Basic reflection tools', 'Mentor intro videos'],
    action: 'checkout',
  },
  {
    id: 'community-catalyst',
    tier: 2,
    name: 'Community Catalyst',
    oneLiner: 'Go deeper',
    price: '$29.99',
    priceSuffix: 'USD / mo',
    cta: 'Choose Catalyst',
    ariaLabel: 'Choose Community Catalyst, $29.99 USD per month',
    features: ['All units in Modules 1–10', 'Full mentor avatar video library', 'Full multilingual audio library'],
    action: 'checkout',
  },
  {
    id: 'impact-leader',
    tier: 3,
    name: 'Impact Leader',
    oneLiner: 'Lead and grow',
    price: '$49.99',
    priceSuffix: 'USD / mo',
    cta: 'Choose Impact Leader',
    ariaLabel: 'Choose Impact Leader, $49.99 USD per month',
    badge: 'Most Popular',
    featured: true,
    features: ['All 21 modules and supplemental reading', 'Full mentor video and multilingual audio library', 'Brand advertising in the Partners directory'],
    action: 'checkout',
  },
  {
    id: 'enterprise-sponsor',
    tier: 4,
    name: 'Enterprise Sponsor',
    oneLiner: 'Partner with Lyft\'d',
    price: '$69.99',
    priceSuffix: 'USD / mo',
    cta: 'Become a Sponsor',
    ariaLabel: 'Become a Sponsor, Enterprise Sponsor, $69.99 USD per month',
    badge: 'Enterprise / Co-Branded',
    leadIn: 'Everything in Impact Leader, plus:',
    features: ['Prominent Partner placement', 'Custom App Brand Personalization', 'Advanced AI features'],
    action: 'inquiry',
  },
];

export function planIdForTier(tier: number | null | undefined): SubscriptionPlanId | null {
  return SUBSCRIPTION_PLAN_CARDS.find(plan => plan.tier === tier)?.id ?? null;
}
