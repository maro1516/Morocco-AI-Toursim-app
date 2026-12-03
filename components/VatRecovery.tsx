import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Receipt, FileText, Download, CheckCircle, Clock, AlertCircle, RefreshCw, Calculator } from 'lucide-react';
import { Expense } from '../types';

// Mock data for VAT recovery
const MOCK_EXPENSES: (Expense & { vatStatus: 'recoverable' | 'pending' | 'ineligible' })[] = [
  {
    id: 'exp-1',
    userId: 'user-1',
    amount: 1200,
    currency: 'MAD',
    category: 'Hotel',
    date: '2026-03-10',
    merchant: 'Riad El Fenn',
    status: 'approved',
    isCompliant: true,
    taxAmount: 200,
    vatStatus: 'recoverable'
  },
  {
    id: 'exp-2',
    userId: 'user-1',
    amount: 300,
    currency: 'MAD',
    category: 'Meals',
    date: '2026-03-11',
    merchant: 'Nomad Restaurant',
    status: 'approved',
    isCompliant: true,
    taxAmount: 50,
    vatStatus: 'recoverable'
  },
  {
    id: 'exp-3',
    userId: 'user-1',
    amount: 150,
    currency: 'MAD',
    category: 'Transport',
    date: '2026-03-12',
    merchant: 'ONCF Train',
    status: 'pending',
    isCompliant: true,
    taxAmount: 21,
    vatStatus: 'pending'
  },
  {
    id: 'exp-4',
    userId: 'user-1',
    amount: 80,
    currency: 'MAD',
    category: 'Misc',
    date: '2026-03-13',
    merchant: 'Local Souk',
    status: 'approved',
    isCompliant: false,
    taxAmount: 0,
    vatStatus: 'ineligible'
  }
];

export const VatRecovery: React.FC = () => {
  const [expenses] = useState(MOCK_EXPENSES);
  const [isGenerating, setIsGenerating] = useState(false);

  const totalVat = expenses.reduce((sum, exp) => sum + exp.taxAmount, 0);
  const recoverableVat = expenses
    .filter(exp => exp.vatStatus === 'recoverable')
    .reduce((sum, exp) => sum + exp.taxAmount, 0);
  const pendingVat = expenses
    .filter(exp => exp.vatStatus === 'pending')
    .reduce((sum, exp) => sum + exp.taxAmount, 0);

  const handleGenerateReport = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      // In a real app, this would trigger a file download
    }, 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-6">
        <div>
          <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm uppercase tracking-widest mb-2">
            <Calculator className="w-5 h-5" />
            Finance & Compliance
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-serif text-slate-900 mb-4">VAT Recovery & TVA Automator</h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            Automatically identify, calculate, and generate claims for recoverable Value Added Tax (TVA) on corporate expenses in Morocco.
          </p>
        </div>
        <button 
          onClick={handleGenerateReport}
          disabled={isGenerating}
          className="bg-emerald-700 text-white px-6 py-4 rounded-2xl font-bold hover:bg-emerald-700 transition-colors flex items-center gap-2 shadow-lg shadow-emerald-600/20 disabled:opacity-70"
        >
          {isGenerating ? (
            <RefreshCw className="w-5 h-5 animate-spin" />
          ) : (
            <FileText className="w-5 h-5" />
          )}
          {isGenerating ? 'Generating Claim...' : 'Generate Tax Report'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <motion.div 
          whileHover={{ y: -5 }}
          className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100"
        >
          <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center mb-6">
            <CheckCircle className="w-6 h-6" />
          </div>
          <h3 className="text-slate-500 font-medium mb-2">Recoverable TVA</h3>
          <div className="text-4xl font-bold text-slate-900">{recoverableVat.toLocaleString()} <span className="text-xl text-slate-500">MAD</span></div>
          <p className="text-sm text-emerald-700 font-medium mt-4 flex items-center gap-1">
            Ready to claim
          </p>
        </motion.div>

        <motion.div 
          whileHover={{ y: -5 }}
          className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100"
        >
          <div className="w-12 h-12 bg-amber-100 text-amber-700 rounded-2xl flex items-center justify-center mb-6">
            <Clock className="w-6 h-6" />
          </div>
          <h3 className="text-slate-500 font-medium mb-2">Pending Verification</h3>
          <div className="text-4xl font-bold text-slate-900">{pendingVat.toLocaleString()} <span className="text-xl text-slate-500">MAD</span></div>
          <p className="text-sm text-amber-700 font-medium mt-4 flex items-center gap-1">
            Awaiting receipt validation
          </p>
        </motion.div>

        <motion.div 
          whileHover={{ y: -5 }}
          className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100"
        >
          <div className="w-12 h-12 bg-slate-100 text-slate-600 rounded-2xl flex items-center justify-center mb-6">
            <Receipt className="w-6 h-6" />
          </div>
          <h3 className="text-slate-500 font-medium mb-2">Total VAT Paid</h3>
          <div className="text-4xl font-bold text-slate-900">{totalVat.toLocaleString()} <span className="text-xl text-slate-500">MAD</span></div>
          <p className="text-sm text-slate-500 font-medium mt-4 flex items-center gap-1">
            Across all expenses
          </p>
        </motion.div>
      </div>

      <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 border-b border-slate-100 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-slate-900">Expense VAT Breakdown</h2>
          <button className="text-emerald-700 font-bold hover:underline flex items-center gap-2">
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>
        <div tabIndex={0} className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-sm uppercase tracking-wider">
                <th className="p-6 font-medium">Date</th>
                <th className="p-6 font-medium">Merchant</th>
                <th className="p-6 font-medium">Category</th>
                <th className="p-6 font-medium">Total Amount</th>
                <th className="p-6 font-medium">TVA Amount</th>
                <th className="p-6 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {expenses.map((expense) => (
                <tr key={expense.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-6 text-slate-600">{expense.date}</td>
                  <td className="p-6 font-bold text-slate-900">{expense.merchant}</td>
                  <td className="p-6 text-slate-600">{expense.category}</td>
                  <td className="p-6 text-slate-900 font-medium">{expense.amount.toLocaleString()} {expense.currency}</td>
                  <td className="p-6 text-slate-900 font-medium">{expense.taxAmount.toLocaleString()} {expense.currency}</td>
                  <td className="p-6">
                    {expense.vatStatus === 'recoverable' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                        <CheckCircle className="w-3 h-3" /> Recoverable
                      </span>
                    )}
                    {expense.vatStatus === 'pending' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-100 text-amber-700 text-xs font-bold">
                        <Clock className="w-3 h-3" /> Pending
                      </span>
                    )}
                    {expense.vatStatus === 'ineligible' && (
                      <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold">
                        <AlertCircle className="w-3 h-3" /> Ineligible
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
