import React, { useEffect, useRef, useState } from 'react';
import { X, Share2, Trash2, Download, Calendar } from 'lucide-react';
import type { City, SavedItinerary } from '../types';
import { ItineraryDays } from './molecules/ItineraryDays';
import { openCityPage } from './molecules/StagePlaces';
import { ConfirmModal } from './atoms/ConfirmModal';
import { TripReview } from './molecules/TripReview';
import { itineraryToText } from '../services/itineraryUtils';
import { rememberItinerary, saveTripPack } from '../services/tripPack';
import { dataService } from '../services/dataService';

interface SavedTripModalProps {
  trip: SavedItinerary;
  cities: City[];
  onClose: () => void;
  onDeleted: (id: string) => void;
}

/** The cities of the app that the trip visits, matched by name, in trip order. */
export function citiesInTrip(trip: SavedItinerary, cities: City[]): City[] {
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const found: City[] = [];
  for (const day of trip.itinerary) {
    const loc = norm(day.location);
    const city = cities.find((c) => loc.includes(norm(c.name)));
    if (city && !found.includes(city)) found.push(city);
  }
  return found;
}

/** Full view of a saved trip with share, take-offline and delete. */
export const SavedTripModal: React.FC<SavedTripModalProps> = ({ trip, cities, onClose, onDeleted }) => {
  const [status, setStatus] = useState<{ text: string; error?: boolean } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !confirming) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, confirming]);

  const share = async () => {
    const text = itineraryToText(trip);
    try {
      if (navigator.share) {
        await navigator.share({ title: trip.title, text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setStatus({ text: 'Trip copied. You can paste it into a message or email.' });
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return; // the user closed the share sheet
      setStatus({ text: 'Could not share or copy the trip on this device.', error: true });
    }
  };

  const takeOffline = () => {
    rememberItinerary(trip);
    const ok = saveTripPack(citiesInTrip(trip, cities));
    setStatus(ok
      ? { text: 'Saved on this device. Open Sahara mode to see it without signal.' }
      : { text: 'This browser does not allow saving data on the device.', error: true });
  };

  const remove = async () => {
    setBusy(true);
    try {
      await dataService.deleteItinerary(trip.id);
      onDeleted(trip.id);
    } catch (err) {
      setStatus({ text: `Could not delete the trip: ${(err as Error).message}`, error: true });
      setBusy(false);
    } finally {
      setConfirming(false);
    }
  };

  const action = 'flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-colors disabled:opacity-50';

  return (
    <div className="fixed inset-0 z-[120] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-slate-900/60" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-trip-title"
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-slate-50 shadow-2xl sm:rounded-3xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 bg-white p-5 sm:p-6">
          <div>
            <p className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-400">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              {trip.itinerary.length} {trip.itinerary.length === 1 ? 'day' : 'days'} · {trip.style}
            </p>
            <h2 id="saved-trip-title" className="text-xl font-bold text-slate-900 sm:text-2xl">{trip.title}</h2>
            {trip.summary && <p className="mt-1 text-sm text-slate-500">{trip.summary}</p>}
          </div>
          <button ref={closeRef} onClick={onClose} aria-label="Close" className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* MSJ-384: a stage's city opens its page; the modal closes first so the page is not hidden behind it. */}
          <ItineraryDays days={trip.itinerary} cities={cities} onOpenCity={(slug) => { onClose(); openCityPage(slug); }} />
          {/* MSJ-515: route, pace, things worth checking and add-ons (experiences, Bazaar stalls, car with driver). */}
          <TripReview trip={trip} cities={cities} onNavigate={onClose} />
          {trip.culturalAdvice.length > 0 && (
            <section className="mt-6 rounded-2xl bg-white p-5">
              <h3 className="mb-2 font-bold text-slate-900">Good to know</h3>
              <ul className="list-disc space-y-1 ps-5 text-sm text-slate-600">
                {trip.culturalAdvice.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </section>
          )}
        </div>

        <footer className="border-t border-slate-100 bg-white p-4 sm:p-5">
          {status && (
            <p role="status" className={`mb-3 text-sm ${status.error ? 'text-red-600' : 'text-emerald-700'}`}>{status.text}</p>
          )}
          <div className="grid grid-cols-3 gap-2">
            <button onClick={share} className={`${action} bg-gold text-white hover:bg-cedar`}>
              <Share2 className="h-4 w-4" aria-hidden="true" /> Share
            </button>
            <button onClick={takeOffline} className={`${action} bg-slate-100 text-slate-700 hover:bg-slate-200`}>
              <Download className="h-4 w-4" aria-hidden="true" /> Offline
            </button>
            <button onClick={() => setConfirming(true)} disabled={busy} className={`${action} bg-red-50 text-red-600 hover:bg-red-100`}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
            </button>
          </div>
        </footer>
      </div>

      <ConfirmModal
        isOpen={confirming}
        title="Delete this trip?"
        message={`"${trip.title}" will be removed from your account. This cannot be undone.`}
        confirmLabel="Delete"
        isDanger
        onConfirm={remove}
        onClose={() => setConfirming(false)}
      />
    </div>
  );
};
