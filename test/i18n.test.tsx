import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { t, setLang, getLang, missingKeys } from '../services/i18n';
import { LanguageSwitcher } from '../components/atoms/LanguageSwitcher';
import { HeroCarousel } from '../components/HeroCarousel';
import { AI_ENABLED } from '../services/brand';

describe('i18n', () => {
  afterEach(() => setLang('en'));

  it('every key is translated in French and Arabic', () => {
    expect(missingKeys('fr')).toEqual([]);
    expect(missingKeys('ar')).toEqual([]);
    // MSJ-444: Spanish has every key of the app dictionary (its copy still needs a native read).
    expect(missingKeys('es')).toEqual([]);
  });

  it('fills placeholders and falls back to English', () => {
    expect(t('home.allN', { n: '40' }, 'fr')).toBe('Les 40 destinations');
    expect(t('auth.forgot', {}, 'fr')).toBe('Mot de passe oublié\u202f?');
    expect(t('hero.plan', {}, 'en')).toBe('Plan my trip');
  });

  it('switches language, remembers it and sets the page direction', () => {
    render(<><LanguageSwitcher /><HeroCarousel /></>);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Your trip to Morocco, from medina to dunes');

    fireEvent.click(screen.getByRole('button', { name: /^Français/ }));
    expect(getLang()).toBe('fr');
    expect(localStorage.getItem('mat_lang')).toBe('fr');
    expect(document.documentElement.lang).toBe('fr');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Votre voyage au Maroc, de la médina aux dunes');
    expect(screen.getByRole('button', { name: /^Français/ }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /^العربية/ }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('button', { name: 'ابدأ رحلتي إلى المغرب' })).toBeDefined(); // MSJ-413

    fireEvent.click(screen.getByRole('button', { name: /^English/ }));
    expect(document.documentElement.dir).toBe('ltr');
  });
});
