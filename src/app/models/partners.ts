export type PartnerLogoShape = 'contain' | 'wide' | 'circle' | 'square';
export type PartnerBannerTint = 'warm' | 'navy';

export interface PartnerQuote {
  text: string;
  quoted: boolean;
  highlight: string;
}

export interface PartnerContacts {
  email: string;
  emailHref: string;
  phone: string;
  phoneHref: string;
  address: string;
}

export interface PartnerSocials {
  facebook?: string;
  instagram?: string;
  website?: string;
}

export interface CommunityPartner {
  id: string;
  name: string;
  subtitle: string;
  badge: string;
  location: string;
  accent: string;
  accentSoft: string;
  cardAccent?: string;
  logo: string;
  expandedLogo: string;
  logoShape: PartnerLogoShape;
  expandedLogoShape: PartnerLogoShape;
  banner: string;
  bannerPosition: string;
  bannerTint: PartnerBannerTint;
  quote?: PartnerQuote;
  description?: string;
  contacts: PartnerContacts;
  socials: PartnerSocials;
  url: string;
}

export const COMMUNITY_PARTNERS: readonly CommunityPartner[] = [
  {
    id: 'iafrika',
    name: 'I-Afrika',
    subtitle: 'Immanuel Afrika',
    badge: 'Community Impact Partner',
    location: 'Nairobi, Kenya',
    accent: '#f97316',
    accentSoft: '#fdba74',
    logo: '/assets/partners/iafrika_logo.webp',
    expandedLogo: '/assets/partners/iafrika_logo.webp',
    logoShape: 'contain',
    expandedLogoShape: 'square',
    banner: '/assets/partners/iafrika_hero.webp',
    bannerPosition: '50% 62%',
    bannerTint: 'warm',
    quote: {
      text: 'The streets are no place for any child',
      quoted: false,
      highlight: 'any child',
    },
    description: 'Supporting street-connected children in Nairobi with a safe transition house, schooling and a pathway to graduation, so every child has a place to belong and grow.',
    contacts: {
      email: 'immanuelafrika@gmail.com',
      emailHref: 'mailto:immanuelafrika@gmail.com',
      phone: '+254 721 558 578',
      phoneHref: 'tel:+254721558578',
      address: 'PO Box 1660-00502, Karen, Kenya',
    },
    socials: {
      facebook: 'https://www.facebook.com/IAfrikaNFP',
      instagram: 'https://www.instagram.com/iafrikanairobi',
      website: 'https://www.immanuelafrika.org/',
    },
    url: 'https://www.immanuelafrika.org/',
  },
  {
    id: 'uwm',
    name: 'United World Ministries',
    subtitle: 'A relationally based global fellowship',
    badge: 'Global Ministry Partner',
    location: 'Springwood, QLD, Australia',
    accent: '#38bdf8',
    accentSoft: '#93d8fb',
    cardAccent: '#0ea5e9',
    logo: '/assets/partners/uwm_logo_trim.webp',
    expandedLogo: '/assets/partners/uwm_logo.webp',
    logoShape: 'wide',
    expandedLogoShape: 'wide',
    banner: '/assets/partners/uwm_world_map.webp',
    bannerPosition: '50% 45%',
    bannerTint: 'navy',
    quote: {
      text: 'Uniting communities and spreading the word of Jesus',
      quoted: true,
      highlight: 'word of Jesus',
    },
    description: 'Giving spiritual covering and support to churches, ministries and ministers, with ambassadors in El Salvador, Sierra Leone, Kenya, Uganda, Ghana and Fiji.',
    contacts: {
      email: 'info@uwm.org.au',
      emailHref: 'mailto:info@uwm.org.au',
      phone: '+61 7 3416 2032',
      phoneHref: 'tel:+61734162032',
      address: '13 Watland St, Springwood QLD 4127, Australia',
    },
    socials: {
      facebook: 'https://www.facebook.com/unitedworldministries/',
      instagram: 'https://www.instagram.com/unitedworldministries/',
      website: 'https://uwm.org.au',
    },
    url: 'https://uwm.org.au',
  },
];

export function isExternalPartnerUrl(url: string | undefined | null): boolean {
  const value = url?.trim() ?? '';
  if (!value || value === '#') return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function partnerQuoteParts(quote: PartnerQuote): {before: string; highlight: string; after: string} {
  const index = quote.text.toLowerCase().indexOf(quote.highlight.toLowerCase());
  if (index < 0) return {before: quote.text, highlight: '', after: ''};
  return {
    before: quote.text.slice(0, index),
    highlight: quote.text.slice(index, index + quote.highlight.length),
    after: quote.text.slice(index + quote.highlight.length),
  };
}

export function findCommunityPartner(id: string | null | undefined, partners: readonly CommunityPartner[] = COMMUNITY_PARTNERS): CommunityPartner | undefined {
  if (!id) return undefined;
  return partners.find(partner => partner.id === id);
}
