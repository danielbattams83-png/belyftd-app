import {describe, expect, it} from 'vitest';
import {PRODUCTION_MENTORS} from '../../services/production-mentors';
import {mentorBentoCards} from './spotlight-bento.cards';

describe('mentor bento cards', () => {
  it('uses one short bio per mentor and leaves the expanded detail unset', () => {
    const cards = mentorBentoCards(PRODUCTION_MENTORS);
    expect(cards).toHaveLength(PRODUCTION_MENTORS.length);
    for (const [index, card] of cards.entries()) {
      expect(card.text).toBe(PRODUCTION_MENTORS[index].bio.trim());
      expect(card.detail).toBeUndefined();
      expect(card.text?.match(/[.!?](\s|$)/g)?.length ?? 0).toBe(1);
    }
    expect(cards.find(card => card.heading === 'Alexei')?.text)
      .toBe('Guides Russian-speaking learners toward clear thinking, purposeful habits, and quiet resilience.');
  });
});
