import { convertLive } from './fx';


export interface BudgetBreakdown {
  accommodation: number;
  food: number;
  activities: number;
  transport: number;
}

export interface BudgetResult {
  total: number;
  breakdown: BudgetBreakdown;
}

export type Currency = 'USD' | 'EUR' | 'MAD';

/** Approximate fixed rates, used only while live rates (services/fx.ts) are not available. */
const EXCHANGE_RATES: Record<string, number> = {
  'USD-EUR': 0.92,
  'USD-MAD': 10.12,
  'EUR-USD': 1.08,
  'EUR-MAD': 10.85,
  'MAD-USD': 0.099,
  'MAD-EUR': 0.092,
};

export const convertCurrency = (amount: number, from: Currency, to: Currency): number => {
  if (from === to) return amount;
  const live = convertLive(amount, from, to);
  if (live !== null) return Math.round(live);
  const rate = EXCHANGE_RATES[`${from}-${to}`];
  return Math.round(amount * rate);
};

export const calculateInitialBudget = (
  duration: number,
  budgetTier: string,
  interests: string[],
  currency: Currency = 'USD'
): BudgetResult => {
  let dailyRate = 100; // Moderate default

  if (budgetTier === 'backpacker') dailyRate = 40;
  if (budgetTier === 'luxury') dailyRate = 300;

  const baseTotal = dailyRate * duration;

  // Interests multiplier for activities
  // Each interest adds 5% to the activity budget
  const interestMultiplier = 1 + (interests.length * 0.05);

  const breakdownUSD: BudgetBreakdown = {
    accommodation: Math.round(baseTotal * 0.4),
    food: Math.round(baseTotal * 0.3),
    activities: Math.round(baseTotal * 0.2 * interestMultiplier),
    transport: Math.round(baseTotal * 0.1),
  };

  const breakdown: BudgetBreakdown = {
    accommodation: convertCurrency(breakdownUSD.accommodation, 'USD', currency),
    food: convertCurrency(breakdownUSD.food, 'USD', currency),
    activities: convertCurrency(breakdownUSD.activities, 'USD', currency),
    transport: convertCurrency(breakdownUSD.transport, 'USD', currency),
  };

  const total = breakdown.accommodation + breakdown.food + breakdown.activities + breakdown.transport;

  return {
    total,
    breakdown,
  };
};
