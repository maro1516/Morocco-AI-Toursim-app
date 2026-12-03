import { describe, it, expect } from 'vitest';
import { supportAnswer } from '../services/support';
import { photoCredit, themePhoto, PHOTOS } from '../data/photos';
import morocco from '../data/morocco.json';

describe('support answers', () => {
  it('answers platform questions locally', () => {
    expect(supportAnswer('How do I pay for my booking?')).toMatch(/No payment is taken/);
    expect(supportAnswer('I forgot my password')).toMatch(/Forgot password/);
    expect(supportAnswer('comment supprimer mes données')).toMatch(/My data & privacy/);
    expect(supportAnswer('Can I use it offline in the desert?')).toMatch(/Sahara mode/);
    expect(supportAnswer('How to install the app on iPhone')).toMatch(/Add to Home Screen/);
  });
  it('leaves travel questions to the travel advisor', () => {
    expect(supportAnswer('What should I eat in Fès?')).toBeNull();
  });
});

describe('destination photos', () => {
  it('every destination has its own Commons photo with a credit page', () => {
    const urls = (morocco as { image: string }[]).map((c) => c.image);
    expect(new Set(urls).size).toBe(urls.length);
    for (const u of urls) expect(photoCredit(u)).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  });
  it('picks a matching fallback photo for a subject', () => {
    expect(themePhoto('Luxury desert camp')).toBe(PHOTOS.sahara);
    expect(themePhoto('Cooking class')).toBe(PHOTOS.tagine);
  });
});

describe('support answers in French and Arabic', () => {
  it('answers in the language asked for', () => {
    expect(supportAnswer('Comment payer ?', 'fr')).toMatch(/Aucun paiement/);
    expect(supportAnswer('كيف أحجز؟', 'ar')).toMatch(/للحجز/);
    expect(supportAnswer('نسيت كلمة المرور', 'ar')).toMatch(/نسيت كلمة المرور؟/);
    expect(supportAnswer('هل يمكن استخدام التطبيق بدون انترنت', 'ar')).toMatch(/وضع الصحراء/);
  });
  it('does not mistake short words inside longer ones', () => {
    expect(supportAnswer("j'ai besoin d'aide", 'fr')).toMatch(/support@moroccoaitour\.com/);
    expect(supportAnswer('Which airport is closest to Fes?')).toBeNull();
  });
  it('every topic has a question and an answer in all three languages', async () => {
    const { SUPPORT_TOPICS } = await import('../services/support');
    for (const topic of SUPPORT_TOPICS) {
      for (const lang of ['en', 'fr', 'ar'] as const) {
        expect(topic.question[lang].length).toBeGreaterThan(5);
        expect(topic.answer[lang].length).toBeGreaterThan(30);
      }
    }
  });
});
