import React from 'react';
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ExperienceCard } from '../components/molecules/ExperienceGrid';
import { RiadCollection } from '../components/organisms/RiadCollection';
import { SaharaTreks } from '../components/organisms/SaharaTreks';
import { FoodExperiences } from '../components/organisms/FoodExperiences';

// Failure library: screens that once showed invented prices, ratings or reviews.
const SCREENS: { name: string; el: () => React.ReactElement }[] = [
  { name: 'Riad collection', el: () => <RiadCollection /> },
  { name: 'Sahara treks', el: () => <SaharaTreks /> },
  { name: 'Food experiences', el: () => <FoodExperiences /> },
  { name: 'Card with seed price and rating', el: () => <ExperienceCard title="Riad" image="" description="d" price={220} rating={4.9} /> },
];

describe('no invented numbers on experience cards (MSJ-297, MSJ-303)', () => {
  it.each(SCREENS)('$name shows no price, review count or TrustScore', ({ el }) => {
    const { container } = render(el());
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/\$\s?\d/);
    expect(text).not.toMatch(/reviews/i);
    expect(text).not.toMatch(/TrustScore/i);
    expect(text).not.toMatch(/\b4\.\d\b/);
  });

  it('shows real reviews only when they are passed in', () => {
    const { container } = render(
      <ExperienceCard title="Riad" image="" description="d" reviews={{ trustpilot: { rating: 4.2, count: 12 } }} />,
    );
    expect(container.textContent).toMatch(/TrustScore 4\.2/);
  });
});
