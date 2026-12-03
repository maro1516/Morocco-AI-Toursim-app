import { describe, it, expect } from 'vitest';
import { maskCardNumber } from '../services/securityService';

describe('Security Service', () => {
  it('should_mask_credit_card_numbers_in_ui', () => {
    const cardNumber = '1234567812345678';
    const masked = maskCardNumber(cardNumber);
    expect(masked).toBe('**** **** **** 5678');
  });
});
