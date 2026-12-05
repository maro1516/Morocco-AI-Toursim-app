import React from 'react';
import { badgeShape } from '../services/explorerCard';

// MSJ-355 badge, extracted for the share card (MSJ-357). Same geometry as the canvas card: services/explorerCard.badgeShape.
/** Zellige-style eight-pointed star (two squares, one turned 45°) with an inner rosette; tier = how many petals are lit. */
export const ExplorerBadge: React.FC<{ tier: number; size?: number }> = ({ tier, size = 84 }) => {
  const s = badgeShape(tier);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <g fill={s.fill} stroke={s.stroke} strokeWidth="3" strokeLinejoin="round">
        <rect x="18" y="18" width="64" height="64" />
        <rect x="18" y="18" width="64" height="64" transform="rotate(45 50 50)" />
      </g>
      <circle cx="50" cy="50" r="19" fill="none" stroke={s.inner} strokeWidth="2.5" />
      {s.petals.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={p.lit ? s.inner : 'none'} stroke={s.inner} strokeWidth="1.5" />
      ))}
    </svg>
  );
};
