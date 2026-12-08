import { useEffect, useState } from 'react';
import { readTripDraft, ResolvedTripDraft, TRIP_DRAFT_EVENT } from '../services/tripDraft';

// Live view of the shared trip draft: updates on any write in this tab or another tab.
export const useTripDraft = (): ResolvedTripDraft => {
  const [draft, setDraft] = useState<ResolvedTripDraft>(() => readTripDraft());
  useEffect(() => {
    const sync = () => setDraft(readTripDraft());
    window.addEventListener(TRIP_DRAFT_EVENT, sync);
    window.addEventListener('storage', sync);
    sync();
    return () => {
      window.removeEventListener(TRIP_DRAFT_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);
  return draft;
};
