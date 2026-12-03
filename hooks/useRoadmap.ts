import { useState, useCallback, useEffect } from 'react';

const KEY = 'mat_roadmap_v1';

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}

/** Cities the traveller picked, kept on this device so a reload (or no signal) does not lose them. */
export const useRoadmap = () => {
  const [roadmap, setRoadmap] = useState<string[]>(load);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(roadmap)); } catch { /* storage blocked */ }
  }, [roadmap]);

  const addToRoadmap = useCallback((cityId: string) => {
    setRoadmap((prev) => (prev.includes(cityId) ? prev : [...prev, cityId]));
  }, []);

  const removeFromRoadmap = useCallback((cityId: string) => {
    setRoadmap((prev) => prev.filter((id) => id !== cityId));
  }, []);

  const isInRoadmap = useCallback((cityId: string) => roadmap.includes(cityId), [roadmap]);

  return { roadmap, setRoadmap, addToRoadmap, removeFromRoadmap, isInRoadmap };
};
