// Who operates Morocco AI Tour (MSJ-159). Values come from data/legal-entity.json, which the
// build (scripts/prerender.mjs) also reads. Never fill these in with guesses: MSJ-129.
import entity from '../data/legal-entity.json';

export interface LegalEntity {
  companyName: string;
  legalForm: string;
  rcNumber: string;
  iceNumber: string;
  address: string;
  supportEmail: string;
  privacyEmail: string;
}

export const LEGAL: LegalEntity = entity;

/** True once the company details are confirmed; until then the identity block renders nothing. */
export const hasLegalIdentity = (e: LegalEntity = LEGAL) => Boolean(e.companyName.trim());

/** "Company SARL · RC 12345 · ICE 0000 · Address", skipping empty parts. */
export const legalIdentityLine = (e: LegalEntity = LEGAL) =>
  [
    [e.companyName, e.legalForm].filter(Boolean).join(' '),
    e.rcNumber && `RC ${e.rcNumber}`,
    e.iceNumber && `ICE ${e.iceNumber}`,
    e.address,
  ].filter(Boolean).join(' · ');
