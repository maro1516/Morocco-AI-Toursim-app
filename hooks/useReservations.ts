import { useState, useCallback, useEffect } from 'react';
import { ReservationItem } from '../types';

const KEY = 'mat_requests_v1';

function load(): ReservationItem[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && typeof x.name === 'string') : [];
  } catch { return []; }
}

/** MSJ-308: requests the traveller has not sent yet, kept on this device so a reload or sign-in does not lose them. */
export const useReservations = () => {
  const [reservations, setReservations] = useState<ReservationItem[]>(load);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(reservations)); } catch { /* storage blocked */ }
  }, [reservations]);

  const addToReservations = useCallback((item: ReservationItem) => {
    setReservations((prev) => [...prev, item]);
  }, []);

  const removeFromReservations = useCallback((reservationId: string) => {
    setReservations((prev) => prev.filter((item) => item.id !== reservationId));
  }, []);

  const clearReservations = useCallback(() => {
    setReservations([]);
  }, []);

  return {
    reservations,
    addToReservations,
    removeFromReservations,
    clearReservations,
  };
};
