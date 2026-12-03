// A/B testing (MSJ-79). An experiment is listed in data/experiments.json with its variants; each
// device gets a stable variant (random id kept in this browser, never sent on its own). Exposure is
// recorded only through track(), i.e. only after the visitor accepts analytics, and results come from
// public.experiment_results(exp, goal) in the database (admins). No experiment is active by default.
import { useEffect } from 'react';
import experiments from '../data/experiments.json';
import { track } from './telemetry';

type Registry = Record<string, { variants: string[]; active: boolean; goal: string; note?: string }>;
const REGISTRY = experiments as Registry;
const KEY = 'mat_ab_v1';

function deviceId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(KEY, id); }
    return id;
  } catch { return 'no-storage'; }
}

/** FNV-1a: a small, stable hash so the same device always lands in the same bucket. */
export function bucket(seed: string, n: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) % n;
}

/** The variant for this device, or the first (control) variant when the experiment is off or unknown. */
export function variantFor(exp: string, id = deviceId(), registry: Registry = REGISTRY): string | null {
  const e = registry[exp];
  if (!e || !e.variants.length) return null;
  if (!e.active) return e.variants[0];
  return e.variants[bucket(`${exp}:${id}`, e.variants.length)];
}

const seen = new Set<string>();
/** Use in a component: returns the variant and records one exposure per page load (consent-gated). */
export function useExperiment(exp: string): string | null {
  const v = variantFor(exp);
  useEffect(() => {
    if (!v || !REGISTRY[exp]?.active || seen.has(exp)) return;
    seen.add(exp);
    track('experiment_view', { exp, variant: v });
  }, [exp, v]);
  return v;
}
