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
  });

  it('fills placeholders and falls back to English', () => {
    expect(t('home.allN', { n: '40' }, 'fr')).toBe('Les 40 destinations');
    expect(t('auth.forgot', {}, 'fr')).toBe('Mot de passe oublié\u202f?');
    expect(t('hero.plan', {}, 'en')).toBe('Plan my trip');
  });

  it('switches language, remembers it and sets the page direction', () => {
    render(<><LanguageSwitcher /><HeroCarousel /></>);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(AI_ENABLED ? 'Plan Your Trip to Morocco with AI' : 'Plan Your Trip to Morocco');

    fireEvent.click(screen.getByRole('button', { name: /^Français/ }));
    expect(getLang()).toBe('fr');
    expect(localStorage.getItem('mat_lang')).toBe('fr');
    expect(document.documentElement.lang).toBe('fr');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(AI_ENABLED ? "Planifiez votre voyage au Maroc avec l'IA" : 'Planifiez votre voyage au Maroc');
    expect(screen.getByRole('button', { name: /^Français/ }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /^العربية/ }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('button', { name: 'خطط رحلتي' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /^English/ }));
    expect(document.documentElement.dir).toBe('ltr');
  });
});
