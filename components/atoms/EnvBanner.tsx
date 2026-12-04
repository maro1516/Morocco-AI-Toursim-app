import React from 'react';
import { APP_ENV, ENV_LABEL, IS_PRODUCTION } from '../../config/environment';

/** Pill on every non-production build (fixed, so layout is the same as production), so nobody mistakes preprod for the live site. */
export const EnvBanner: React.FC = () => {
  if (IS_PRODUCTION) return null;
  const colour = APP_ENV === 'preprod' ? 'bg-amber-400 text-amber-950' : 'bg-sky-600 text-white';
  return (
    <div role="note" data-env={APP_ENV} className={`${colour} fixed bottom-3 start-3 z-[70] rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-widest shadow-lg pointer-events-none`}>
      {ENV_LABEL[APP_ENV]} · test data, not the live site
    </div>
  );
};
