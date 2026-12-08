// MSJ-444 review (P1): Spanish must not crash the booking tracker or the host review page.
// The copy tables have no Spanish entry, so each lookup goes through copyLang() (Spanish shows English).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { LIFECYCLE_COPY } from '../services/bookingLifecycle';
import { MY_BOOKINGS_COPY } from '../services/myBookings';
import { copyLang } from '../services/bookingRequest';

describe('Spanish booking pages (MSJ-444)', () => {
  it('copyLang maps Spanish to a table that exists', () => {
    expect(LIFECYCLE_COPY[copyLang('es')]).toBeDefined();
    expect(MY_BOOKINGS_COPY[copyLang('es')]).toBeDefined();
    expect(LIFECYCLE_COPY[copyLang('es')].host.title).toBeTruthy();
  });
  it('the pages never index a copy table with the raw language', () => {
    for (const f of ['components/HostReviewPage.tsx', 'components/MyBookingsDrawer.tsx']) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/_COPY\[lang\]/);
    }
  });
});
