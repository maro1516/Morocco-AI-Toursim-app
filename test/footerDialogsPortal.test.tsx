// MSJ-351: the footer sits in its own stacking context (relative z-40), so a dialog rendered inside it can never rise
// above the assistant button (z-40, later in the page): on phones the button covered "Send". Dialogs live on <body>.
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { Footer } from '../components/Footer';

describe('footer dialogs are not inside the footer (MSJ-351)', () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem('mat_lang', 'en'); localStorage.setItem('mat_consent_v1', 'denied'); });

  const open = (name: string) => {
    render(<Footer setActiveTab={() => {}} setExploreTab={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name }));
    return screen.getByRole('dialog');
  };

  it('feedback dialog', () => {
    const dialog = open('Rate Morocco AI Tour');
    expect(dialog.closest('footer')).toBeNull();
    expect(dialog.closest('body')).not.toBeNull();
  });

  it('About dialog', () => {
    expect(open('About Our Vision').closest('footer')).toBeNull();
  });

  it('Host-a-stall dialog', () => {
    expect(open('Host a Stall (Artisan Register)').closest('footer')).toBeNull();
  });
});
