// MSJ-309: a horizontal strip that shows it scrolls. When items overflow: an edge fade and a "next" arrow
// (one screen per tap), plus a "previous" arrow once scrolled. Works in RTL. Nothing extra when it all fits.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '../../services/i18n';

interface Props {
  children: React.ReactNode;
  /** Classes of the scrolling row (gap, padding). */
  className?: string;
  /** Background behind the fade, as a Tailwind "from-" colour. */
  fadeFrom?: string;
  /** Accessible name of the strip (e.g. "Explore sections"). */
  label?: string;
}

export const ScrollStrip: React.FC<Props> = ({ children, className = '', fadeFrom = 'from-white', label }) => {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: false, end: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    // scrollLeft is 0 → negative in RTL (Chrome, Firefox, Safari); use the magnitude.
    const pos = Math.abs(el.scrollLeft);
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: pos > 2, end: max - pos > 2 });
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el) return;
    el.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => { el.removeEventListener('scroll', measure); ro?.disconnect(); window.removeEventListener('resize', measure); };
  }, [measure]);

  const page = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === 'rtl';
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  const arrow = 'absolute top-1/2 -translate-y-1/2 z-10 inline-flex items-center justify-center w-11 h-11 rounded-full bg-white text-slate-800 shadow-md border border-slate-200 hover:text-gold-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep';

  return (
    <div className="relative" data-scroll-strip data-overflow={edges.end || edges.start ? 'true' : 'false'}>
      <div ref={ref} role={label ? 'group' : undefined} aria-label={label} className={`flex overflow-x-auto no-scrollbar ${className}`}>
        {children}
      </div>
      {edges.start && (
        <>
          <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 start-0 w-12 bg-gradient-to-r rtl:bg-gradient-to-l ${fadeFrom} to-transparent`} />
          <button type="button" onClick={() => page(-1)} aria-label={t('strip.prev')} className={`${arrow} start-1`}>
            <ChevronLeft className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
          </button>
        </>
      )}
      {edges.end && (
        <>
          <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 end-0 w-16 bg-gradient-to-l rtl:bg-gradient-to-r ${fadeFrom} to-transparent`} />
          <button type="button" onClick={() => page(1)} aria-label={t('strip.next')} className={`${arrow} end-1`} data-strip-next>
            <ChevronRight className="w-5 h-5 rtl:rotate-180" aria-hidden="true" />
          </button>
        </>
      )}
    </div>
  );
};
