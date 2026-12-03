import { useEffect, useState } from 'react';
import { STALLS } from '../constants';
import { dataService } from '../services/dataService';
import { Stall } from '../types';

/** Live marketplace stalls; the bundled seed list shows until the database answers (or if it is unreachable). */
export function useStalls(): Stall[] {
  const [stalls, setStalls] = useState<Stall[]>(STALLS);
  useEffect(() => dataService.subscribeToStalls((rows) => rows.length && setStalls(rows)), []);
  return stalls;
}
