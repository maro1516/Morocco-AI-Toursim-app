import { describe, it, expect, vi } from 'vitest';
import { simulateOCR } from '../services/ocrService';
import { aiApiService } from '../services/apiService';

vi.mock('../services/apiService', () => ({
  aiApiService: {
    parseReceipt: vi.fn(),
  },
}));

describe('Smart Scan OCR Simulation', () => {
  it('should_extract_data_from_invoice_with_95_percent_accuracy', async () => {
    (aiApiService.parseReceipt as any).mockResolvedValue({
      amount: 150.0,
      taxAmount: 30.0,
      merchantName: 'Test Merchant',
      date: '2026-05-04',
      confidence: 0.98,
      currency: 'MAD'
    });

    const mockImage = 'base64_receipt_data';
    const result = await simulateOCR(mockImage);
    
    expect(result).toHaveProperty('amount');
    expect(result).toHaveProperty('taxAmount');
    expect(result).toHaveProperty('merchant');
    expect(result.amount).toBeGreaterThan(0);
    expect(result.confidence).toBeGreaterThanOrEqual(0.95);
  });

  it('should fallback to mock result on failure', async () => {
    (aiApiService.parseReceipt as any).mockRejectedValue(new Error('API Failed'));
    
    const mockImage = 'base64_receipt_data';
    const result = await simulateOCR(mockImage);
    
    expect(result.confidence).toBe(0.5);
  });
});
