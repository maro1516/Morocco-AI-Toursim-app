import React, { useState } from 'react';

const COLORS = ['#0F4C3A', '#C65B39', '#C8A25A', '#1F5F8B', '#7A3E65', '#3E6B48'];

/** Profile photo, or the person's initials on a colour derived from their name. */
export const Avatar: React.FC<{ name: string; src?: string; size?: number; className?: string }> = ({ name, src, size = 40, className }) => {
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
  const color = COLORS[[...name].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const style = { width: size, height: size };
  if (src && !failed) {
    return <img src={src} alt={name} style={style} referrerPolicy="no-referrer" onError={() => setFailed(true)}
      className={`rounded-full object-cover border-2 border-white shadow-sm ${className ?? ''}`} />;
  }
  return (
    <span role="img" aria-label={name} style={{ ...style, background: color, fontSize: size * 0.4 }}
      className={`rounded-full inline-flex items-center justify-center text-white font-bold border-2 border-white shadow-sm ${className ?? ''}`}>
      {initials}
    </span>
  );
};
