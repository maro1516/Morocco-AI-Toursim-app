import React from 'react';
import { photoInfo } from '../../data/photos';

/**
 * Photo credit shown UNDER a photo, never on top of it: "Photo: <author>, <licence>",
 * linked to the Commons file page. Before the credits are fetched (npm run photo-credits)
 * it reads "Photo: Wikimedia Commons". Renders nothing for other sources.
 * Small photos (cards, thumbnails) carry no caption; all photos are credited on /credits.
 */
export const PhotoCredit: React.FC<{ src?: string | null; className?: string }> = ({ src, className = '' }) => {
  const info = photoInfo(src);
  if (!info) return null;
  return (
    <p className={`text-xs text-slate-500 ${className}`}>
      Photo:{' '}
      <a href={info.filePage} target="_blank" rel="noopener noreferrer" className="underline decoration-slate-300 hover:text-slate-800">
        {info.author ?? 'Wikimedia Commons'}
      </a>
      {info.licence && (
        <>
          ,{' '}
          {info.licenceUrl
            ? <a href={info.licenceUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-slate-300 hover:text-slate-800">{info.licence}</a>
            : info.licence}
        </>
      )}
    </p>
  );
};
