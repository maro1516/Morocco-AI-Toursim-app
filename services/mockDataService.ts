import { Expense, VirtualCard, TravelPolicy } from '../types';

export const MOCK_POLICY: TravelPolicy = {
  id: 'policy-1',
  companyId: 'company-1',
  maxHotelPricePerNight: 250,
  maxFlightPrice: 800,
  allowedCategories: ['Hotel', 'Restaurant', 'Transport', 'Flight']
};

export const MOCK_EXPENSES: Expense[] = [
  {
    id: 'exp-1',
    userId: 'user-1',
    amount: 185.00,
    taxAmount: 37.00,
    merchant: 'La Mamounia Marrakech',
    date: '2024-03-01',
    category: 'Hotel',
    status: 'approved',
    isCompliant: true,
    currency: 'USD'
  },
  {
    id: 'exp-2',
    userId: 'user-1',
    amount: 450.00,
    taxAmount: 90.00,
    merchant: 'Royal Air Maroc',
    date: '2024-03-02',
    category: 'Flight',
    status: 'pending',
    isCompliant: true,
    currency: 'USD'
  },
  {
    id: 'exp-3',
    userId: 'user-1',
    amount: 320.00,
    taxAmount: 64.00,
    merchant: 'Sahara Desert Camp',
    date: '2024-03-03',
    category: 'Hotel',
    status: 'rejected',
    isCompliant: false,
    currency: 'USD'
  }
];

export const MOCK_CARDS: VirtualCard[] = [
  {
    id: 'card-1',
    userId: 'user-1',
    lastFour: '4421',
    expiry: '08/26',
    limit: 5000,
    spent: 1240,
    status: 'active'
  },
  {
    id: 'card-2',
    userId: 'user-1',
    lastFour: '8892',
    expiry: '12/25',
    limit: 1000,
    spent: 950,
    status: 'frozen'
  }
];
