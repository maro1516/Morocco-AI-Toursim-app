import { aiApiService } from "./apiService";

export interface OCRResult {
  amount: number;
  taxAmount: number;
  merchant: string;
  date: string;
  confidence: number;
  category?: string;
  currency?: string;
}

export const simulateOCR = async (imageUrl: string): Promise<OCRResult> => {
  try {
    const result = await aiApiService.parseReceipt(imageUrl);
    
    return {
      amount: result.amount || result.totalAmount || 0,
      taxAmount: result.taxAmount || 0,
      merchant: result.merchantName || result.merchant || 'Unknown Merchant',
      date: result.date || new Date().toISOString().split('T')[0],
      confidence: 0.95,
      category: result.category,
      currency: result.currency || 'MAD'
    };
  } catch (error) {
    console.error('OCR failed, falling back to mock:', error);
    return {
      amount: 124.50,
      taxAmount: 24.90,
      merchant: 'Riad Marrakech Luxury (Mock)',
      date: new Date().toISOString().split('T')[0],
      confidence: 0.5
    };
  }
};
