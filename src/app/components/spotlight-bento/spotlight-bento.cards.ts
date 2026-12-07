import type {BentoCard} from './spotlight-bento.element';
import type {Mentor} from '../../models/app.models';

/** Dashboard highlights. Home is omitted because the user is already on it. */
export const DASHBOARD_BENTO_CARDS: BentoCard[] = [
  {
    tag: 'Courses',
    heading: 'Foundational Courses',
    image: '/assets/lyftd/courses.webp',
    alt: "Lyft'd Foundational Courses screen with module cards",
    text: '21 modules and 142 units of masterclasses for character, resilience and habits.',
    detail:
      'From Mindset: Reboot Your Thinking to Time & Discipline, Money, Finance & Stewardship, Leadership, Faith, and Digital Life & Social Media Safety. Upcoming sessions, weekly growth progress and your streak sit in one spot.',
    chips: ['21 modules', '142 units', 'Weekly growth', 'Streaks'],
    href: '/courses',
  },
  {
    tag: 'Life Lessons',
    heading: "Lyft'd Life Lessons",
    preview: 'life-lessons',
    alt: "Lyft'd Life Lessons preview with a lesson card",
    text: 'Short lessons you can read, and milestones you can track.',
    detail:
      "Open a module for its tips, or build a Lyft'd Life Lesson with steps that earn XP. Launch a personal portfolio, draft an essay, or build a 7-day morning routine.",
    chips: ['Lesson modules', 'Mentor tips', 'Earn XP', 'Milestones'],
    href: '/life-lessons',
  },
  {
    tag: 'Mentors',
    heading: 'Mentors',
    image: '/assets/lyftd/mentors.webp',
    alt: 'Mentor cards for Sophie and Hannah with Play lesson buttons',
    text: 'Course recordings in each mentor’s own languages.',
    detail:
      'Sophie speaks Mandarin and Cantonese. Omari speaks English, Swahili, and Portuguese. Every mentor card lists the languages they record.',
    chips: ['13 mentors', 'Mandarin', 'Swahili', 'Hindi'],
    href: '/mentors',
  },
  {
    tag: 'Messages',
    heading: 'Daily Mentor Messages',
    image: '/assets/lyftd/mentors.webp',
    alt: 'Mentor portraits for the daily message',
    position: '50% 30%',
    text: 'A short message from a mentor to start the day.',
    detail:
      'Sophie, Omari, Hannah, and Steve record encouragement you can play in a minute. Open Mentors, pick a voice, and listen.',
    chips: ['Daily listen', '4 mentors', 'Short audio'],
    href: '/mentors',
  },
  {
    tag: 'Transformation System · Six weeks',
    heading: "The Lyft'd System",
    text: 'Better People. Better Businesses. Better Lives.',
    detail: 'LYFTD | OUR TRANSFORMATION SYSTEMS\n\nAt LYFTD, we believe sustainable growth begins with personal growth. Our two transformational systems equip you to develop who you are, increase what you do and multiply the positive impact you have on others.\n\nTHE LYFTD SYSTEM | Six weeks\nFind Your WHY. Build Your HOPE. BE Better.\n\nA powerful six-week journey of personal discovery, development and transformation. Break through limiting beliefs, change your thinking, discover your unique gifts, overcome distractions and unlock your potential. Through practical teaching, reflection and intentional action, discover not only who you are, but who you can become.',
    steps: [
      {name: 'SYFTD', detail: 'Sift through the noise and overcome limiting beliefs.'},
      {name: 'SHYFTD', detail: 'Change your thinking, attitudes and habits.'},
      {name: 'GYFTD', detail: 'Discover and develop your unique gifts and abilities.'},
      {name: 'DRYFTD', detail: 'Recognise distractions and return to your purpose.'},
      {name: 'LYFTD', detail: 'Elevate your life and positively impact others.'},
    ],
    closing: 'It’s time to live a LYFTD life.',
  },
  {
    tag: 'Business System · 12 months',
    heading: 'The Increase Business System',
    text: 'Uplifting Businesses. Changing Lives.',
    detail: 'An upward growth cycle — not a one-time fix. Each stage builds on the last so your business grows stronger, clearer, and more effective.',
    steps: [
      {name: '1. INFORMED', detail: 'Know your numbers, understand your industry, and uncover blind spots.'},
      {name: '2. INSPIRED', detail: 'Stay spiritually and mentally aligned, fuelled by faith and expectation for growth.'},
      {name: '3. NEVER GIVE UP / PROFIT', detail: 'Lead with discipline, push past quitting points, and build toward true net profit.'},
      {name: '4. CLIENTS & RELATIONSHIPS', detail: 'Go above and beyond to build genuine relationships, not just transactions.'},
      {name: '5. CREATIVITY, CLARITY, CONSISTENCY & CULTURE', detail: 'Keep your thinking clear, innovate, show up consistently, and shape a healthy culture.'},
      {name: '6. REVENUE & RESPONSIBILITY', detail: 'Strengthen your revenue engines, keep systems and finances in order, and lead with accountability.'},
      {name: '7. ABILITIES & ASPIRATIONS', detail: 'Develop new skills, surround yourself with the right people, and aim higher.'},
      {name: '8. STAFF, SERVICE, SPIRITUAL & DAILY EXECUTION', detail: 'Serve people well, rely on God daily, and put in the consistent work every day.'},
    ],
    closing: 'You don’t restart — you cycle upward.\n\nYOU • ME • US • BETTER',
  },
  {
    tag: 'Partners',
    heading: 'Partner With Us',
    image: '/assets/lyftd/partners.webp',
    alt: 'Impact Leader and Enterprise Sponsor partner plan cards',
    text: "Choose your access. Support mentorship. Grow your community's impact.",
    detail:
      'Monthly tiers in USD: Starter Partner $14.99, Community Catalyst $29.99, Impact Leader $49.99 and Enterprise Sponsor $69.99. Higher tiers unlock more modules, the full mentor video library and multilingual audio.',
    chips: ['4 tiers', 'From $14.99/mo', 'Partner directory', 'Redemption codes'],
    href: '/partners',
  },
];

const firstSentence = (text: string): string => {
  const match = text.match(/^.*?[.!?](\s|$)/);
  return (match ? match[0] : text).trim();
};

/** One spotlight card per mentor, built from the live mentor data. */
export function mentorBentoCards(mentors: Mentor[]): BentoCard[] {
  return mentors.map((mentor) => {
    const text = firstSentence(mentor.bio);
    return {
      tag: mentor.languages.join(' / '),
      heading: mentor.name,
      image: mentor.avatar,
      alt: `Portrait of ${mentor.name}`,
      position: '50% 25%',
      text,
      // Skip the expanded paragraph when the bio is a single sentence, otherwise it repeats the summary line.
      detail: mentor.bio.trim() === text ? undefined : mentor.bio,
      chips: [...mentor.languages, ...(mentor.specialties ?? []).slice(0, 3)],
    };
  });
}
