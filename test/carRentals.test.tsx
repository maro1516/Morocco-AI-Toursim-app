// Self-drive car rental (Hertz, Budget): official https links, office cities, four languages, no RAC until a Morocco office is confirmed.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SELF_DRIVE_RENTALS, CAR_RENTAL_COPY } from '../services/carRentals';
import type { Lang } from '../services/i18n';
import { CarRentalLinks } from '../components/CarRentalLinks';

describe('self-drive car rental', () => {
  it('lists Hertz and Budget with official https pages and office cities', () => {
    const names = SELF_DRIVE_RENTALS.map((r) => r.name);
    expect(names).toEqual(['Hertz', 'Budget']);
    for (const r of SELF_DRIVE_RENTALS) {
      expect(r.url.startsWith('https://')).toBe(true);
      expect(r.places.length).toBeGreaterThan(0);
    }
  });

  it('does not list RAC (no confirmed Morocco office)', () => {
    expect(SELF_DRIVE_RENTALS.some((r) => /rac/i.test(r.name))).toBe(false);
  });

  it('has the same copy keys in every language', () => {
    const langs: Lang[] = ['en', 'fr', 'es', 'ar'];
    for (const l of langs) {
      expect(Object.keys(CAR_RENTAL_COPY[l]).sort()).toEqual(Object.keys(CAR_RENTAL_COPY.en).sort());
      expect(CAR_RENTAL_COPY[l].book).toContain('{name}');
      expect(CAR_RENTAL_COPY[l].places).toContain('{places}');
    }
  });

  it('renders one external link per company and shows no prices', () => {
    render(<CarRentalLinks />);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(SELF_DRIVE_RENTALS.length);
    for (const a of links) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toContain('noopener');
    }
    expect(screen.queryByText(/MAD|€|\$/)).toBeNull();
  });
});
