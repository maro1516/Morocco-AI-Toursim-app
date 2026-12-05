// MSJ-310: one logo lockup for header and footer. "MOROCCO" small and tracked in cedar over "AI Tour" in the serif, gold.
import React from 'react';

interface Props {
  /** sm: header on phones and the footer; md: header from md up (it grows with the breakpoint). */
  size?: 'sm' | 'responsive';
  className?: string;
}

export const Logo: React.FC<Props> = ({ size = 'responsive', className = '' }) => {
  const top = size === 'sm' ? 'text-[10px]' : 'text-[10px] md:text-xs';
  const word = size === 'sm' ? 'text-xl' : 'text-lg md:text-2xl';
  return (
    <span className={`flex flex-col -space-y-1 ${className}`} data-logo>
      <span className={`${top} font-bold tracking-[0.2em] text-cedar uppercase`}>Morocco</span>
      <span className={`${word} font-serif font-black tracking-tight text-gold`}>AI Tour</span>
    </span>
  );
};
