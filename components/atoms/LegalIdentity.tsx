import React from 'react';
import { LEGAL, hasLegalIdentity, legalIdentityLine } from '../../config/legal';

/** Operator identity (company, legal form, RC, address). Renders nothing until MSJ-129 values exist. */
export const LegalIdentity: React.FC<{ className?: string }> = ({ className = '' }) =>
  hasLegalIdentity(LEGAL) ? <p className={className}>{legalIdentityLine(LEGAL)}</p> : null;
