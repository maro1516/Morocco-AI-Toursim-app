import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, Upload, Loader2, CheckCircle, AlertCircle, FileText } from 'lucide-react';
import { simulateOCR } from '../../services/ocrService';
import { checkBookingCompliance } from '../../services/travelPolicyService';
import { TravelPolicy, Expense } from '../../types';

interface SmartScanProps {
  policy: TravelPolicy;
  onProcessed: (expense: Expense) => void;
}

export const SmartScan: React.FC<SmartScanProps> = ({ policy, onProcessed }) => {
  const [isScanning, setIsScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);

  const handleScan = async () => {
    setIsScanning(true);
    setScanResult(null);
    
    try {
      // In a real app, we'd upload the image to storage first
      const response = await fetch('/api/ai/parse-receipt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl: 'mock_receipt_url' })
      });
      
      const result = await response.json();
      
      const compliance = checkBookingCompliance(
        { price: result.TotalAmount || 0, category: result.Category || 'Other' },
        policy
      );

      const newExpense: Expense = {
        id: Math.random().toString(36).substr(2, 9),
        userId: 'current-user',
        amount: result.TotalAmount || 0,
        taxAmount: result.TaxAmount || 0,
        merchant: result.MerchantName || 'Unknown',
        date: result.Date || new Date().toISOString().split('T')[0],
        category: result.Category || 'Other',
        status: 'pending',
        isCompliant: compliance.isCompliant,
        currency: result.Currency || 'MAD'
      };

      setScanResult({ ...newExpense, reason: compliance.reason });
      onProcessed(newExpense);
    } catch (error) {
      console.error('Scan failed', error);
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
      <div className="flex items-center gap-4 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-gold/10 flex items-center justify-center text-gold">
          <Camera className="w-6 h-6" />
        </div>
        <div>
          <h3 className="text-2xl font-serif font-bold text-slate-900">Smart Scan</h3>
          <p className="text-slate-500 text-sm">AI-powered receipt extraction & compliance check</p>
        </div>
      </div>

      {!scanResult ? (
        <div 
          onClick={handleScan}
          className={`relative h-64 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center cursor-pointer transition-all ${
            isScanning ? 'border-gold bg-gold/5' : 'border-slate-200 hover:border-gold hover:bg-slate-50'
          }`}
        >
          {isScanning ? (
            <>
              <Loader2 className="w-12 h-12 text-gold animate-spin mb-4" />
              <p className="text-gold font-bold animate-pulse">Analyzing Receipt...</p>
              <div className="absolute inset-x-0 top-0 h-1 bg-gold/20 overflow-hidden">
                <motion.div 
                  animate={{ x: ['-100%', '100%'] }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                  className="w-1/2 h-full bg-gold"
                />
              </div>
            </>
          ) : (
            <>
              <Upload className="w-12 h-12 text-slate-300 mb-4" />
              <p className="text-slate-900 font-bold">Upload or Drop Receipt</p>
              <p className="text-slate-400 text-sm mt-1">PDF, JPG, PNG supported</p>
            </>
          )}
        </div>
      ) : (
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="p-6 bg-slate-50 rounded-3xl border border-slate-100"
        >
          <div className="flex justify-between items-start mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm">
                <FileText className="w-5 h-5 text-slate-400" />
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-widest font-bold">Merchant</p>
                <p className="font-bold text-slate-900">{scanResult.merchant}</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400 uppercase tracking-widest font-bold">Amount</p>
              <p className="text-2xl font-black text-slate-900">${scanResult.amount}</p>
            </div>
          </div>

          <div className={`p-4 rounded-2xl flex items-center gap-3 mb-6 ${scanResult.isCompliant ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
            {scanResult.isCompliant ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <div>
              <p className="text-sm font-bold">{scanResult.isCompliant ? 'Policy Compliant' : 'Policy Violation'}</p>
              {!scanResult.isCompliant && <p className="text-xs opacity-80">{scanResult.reason}</p>}
            </div>
          </div>

          <button 
            onClick={() => setScanResult(null)}
            className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-gold transition-all"
          >
            Submit Expense
          </button>
        </motion.div>
      )}
    </div>
  );
};
