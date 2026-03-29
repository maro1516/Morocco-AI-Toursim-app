
import { describe, it, expect } from 'vitest';
import { calculateInitialBudget } from '../services/budgetUtils';

describe('calculateInitialBudget', () => {
  it('should calculate a backpacker budget for 7 days', () => {
    const budget = calculateInitialBudget(7, 'backpacker', []);
    // Total should be around 7 * 40 = 280
    expect(budget.total).toBe(280);
    expect(budget.breakdown.accommodation).toBe(112); // 40%
    expect(budget.breakdown.food).toBe(84); // 30%
    expect(budget.breakdown.activities).toBe(56); // 20%
    expect(budget.breakdown.transport).toBe(28); // 10%
  });

  it('should calculate a luxury budget for 3 days', () => {
    const budget = calculateInitialBudget(3, 'luxury', []);
    // Total should be around 3 * 300 = 900
    expect(budget.total).toBe(900);
    expect(budget.breakdown.accommodation).toBe(360);
  });

  it('should increase activity budget based on interests', () => {
    const budgetNoInterests = calculateInitialBudget(7, 'moderate', []);
    const budgetWithInterests = calculateInitialBudget(7, 'moderate', ['Adventure', 'Luxury Shopping']);
    
    expect(budgetWithInterests.breakdown.activities).toBeGreaterThan(budgetNoInterests.breakdown.activities);
    expect(budgetWithInterests.total).toBeGreaterThan(budgetNoInterests.total);
  });

  it('should calculate budget in EUR', () => {
    const budgetUSD = calculateInitialBudget(7, 'moderate', []);
    const budgetEUR = calculateInitialBudget(7, 'moderate', [], 'EUR');
    
    // 1 USD = 0.92 EUR
    expect(budgetEUR.total).toBe(Math.round(budgetUSD.total * 0.92));
  });

  it('should calculate budget in MAD', () => {
    const budgetUSD = calculateInitialBudget(7, 'moderate', []);
    const budgetMAD = calculateInitialBudget(7, 'moderate', [], 'MAD');
    
    // 1 USD = 10.12 MAD
    expect(budgetMAD.total).toBe(Math.round(budgetUSD.total * 10.12));
  });
});
