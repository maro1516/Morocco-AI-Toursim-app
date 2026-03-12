export interface OCRResult {
  amount: number;
  taxAmount: number;
  merchant: string;
  date: string;
  confidence: number;
}

export const simulateOCR = async (imageData: string): Promise<OCRResult> => {
  // Simulate network delay
  await new Promise(resolve => setTimeout(resolve, 800));

  // Mock extraction logic
  return {
    amount: 124.50,
    taxAmount: 24.90,
    merchant: 'Riad Marrakech Luxury',
    date: new Date().toISOString().split('T')[0],
    confidence: 0.98
  };
};
