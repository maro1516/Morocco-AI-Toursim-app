import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Wallet, ArrowRightLeft, Plus, ShieldCheck, CreditCard, Send, History } from 'lucide-react';

interface Transaction {
  id: string;
  type: 'deposit' | 'withdrawal' | 'transfer' | 'payment';
  amount: number;
  currency: string;
  date: string;
  description: string;
  status: 'completed' | 'pending' | 'failed';
}

const MOCK_TRANSACTIONS: Transaction[] = [
  { id: 'tx-1', type: 'deposit', amount: 5000, currency: 'MAD', date: '2026-03-10', description: 'Bank Transfer (Add Funds)', status: 'completed' },
  { id: 'tx-2', type: 'payment', amount: -1200, currency: 'MAD', date: '2026-03-12', description: 'Riad Selouane Booking', status: 'completed' },
  { id: 'tx-3', type: 'transfer', amount: -300, currency: 'MAD', date: '2026-03-13', description: 'Send to Guide (Hassan)', status: 'pending' },
];

export const SojournPay: React.FC = () => {
  const [balance, setBalance] = useState(3500);
  const [activeTab, setActiveTab] = useState<'wallet' | 'history'>('wallet');
  const [showAddFunds, setShowAddFunds] = useState(false);
  const [fundAmount, setFundAmount] = useState('');

  const handleAddFunds = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(fundAmount);
    if (!isNaN(amount) && amount > 0) {
      setBalance(prev => prev + amount);
      setShowAddFunds(false);
      setFundAmount('');
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold font-serif text-slate-900 flex items-center gap-3">
            <Wallet className="w-8 h-8 text-indigo-600" />
            Sojourn Pay
          </h1>
          <p className="text-slate-500 mt-1">Your secure digital wallet for seamless travel in Morocco.</p>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 text-emerald-700 px-4 py-2 rounded-full text-sm font-bold">
          <ShieldCheck className="w-4 h-4" />
          Bank-Grade Security
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        {/* Balance Card */}
        <div className="md:col-span-2 bg-gradient-to-br from-indigo-900 to-slate-900 rounded-[32px] p-8 text-white relative overflow-hidden shadow-xl">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <CreditCard className="w-32 h-32" />
          </div>
          <div className="relative z-10">
            <p className="text-indigo-200 text-sm font-medium uppercase tracking-widest mb-2">Available Balance</p>
            <h2 className="text-5xl font-bold font-mono mb-8">{balance.toLocaleString()} <span className="text-2xl text-indigo-300">MAD</span></h2>
            
            <div className="flex gap-4">
              <button 
                onClick={() => setShowAddFunds(true)}
                className="flex-1 bg-white text-indigo-900 py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-50 transition-colors"
              >
                <Plus className="w-5 h-5" /> Add Funds
              </button>
              <button className="flex-1 bg-indigo-800 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-colors border border-indigo-700">
                <Send className="w-5 h-5" /> Send Money
              </button>
              <button className="flex-1 bg-indigo-800 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-colors border border-indigo-700">
                <ArrowRightLeft className="w-5 h-5" /> Convert
              </button>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-[32px] p-6 border border-slate-100 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-slate-900 mb-4">Quick Pay</h3>
            <div className="space-y-3">
              <button className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all text-left">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center font-bold">H</div>
                  <div>
                    <p className="font-bold text-slate-900 text-sm">Hassan (Guide)</p>
                    <p className="text-xs text-slate-500">Last paid: 300 MAD</p>
                  </div>
                </div>
              </button>
              <button className="w-full flex items-center justify-between p-3 rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-100 transition-all text-left">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center font-bold">R</div>
                  <div>
                    <p className="font-bold text-slate-900 text-sm">Riad Selouane</p>
                    <p className="text-xs text-slate-500">Last paid: 1200 MAD</p>
                  </div>
                </div>
              </button>
            </div>
          </div>
          <button className="w-full py-2 text-indigo-600 text-sm font-bold hover:underline mt-4">View All Contacts</button>
        </div>
      </div>

      {showAddFunds && (
        <motion.div 
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm mb-8"
        >
          <h3 className="font-bold text-slate-900 mb-4">Add Funds to Wallet</h3>
          <form onSubmit={handleAddFunds} className="flex gap-4">
            <div className="relative flex-1">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold">MAD</span>
              <input 
                type="number" 
                value={fundAmount}
                onChange={(e) => setFundAmount(e.target.value)}
                placeholder="0.00"
                className="w-full pl-14 pr-4 py-3 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono text-lg"
                required
                min="1"
              />
            </div>
            <button type="submit" className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-colors">
              Confirm Deposit
            </button>
            <button type="button" onClick={() => setShowAddFunds(false)} className="px-6 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl">
              Cancel
            </button>
          </form>
        </motion.div>
      )}

      {/* Tabs */}
      <div className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
        <div className="flex border-b border-slate-100">
          <button 
            onClick={() => setActiveTab('wallet')}
            className={`flex-1 py-4 font-bold text-sm uppercase tracking-widest transition-colors ${activeTab === 'wallet' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            Recent Activity
          </button>
          <button 
            onClick={() => setActiveTab('history')}
            className={`flex-1 py-4 font-bold text-sm uppercase tracking-widest transition-colors ${activeTab === 'history' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
          >
            <span className="flex items-center justify-center gap-2"><History className="w-4 h-4" /> Full Statement</span>
          </button>
        </div>

        <div className="p-0">
          <table className="w-full">
            <tbody className="divide-y divide-slate-50">
              {MOCK_TRANSACTIONS.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-6">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                        tx.type === 'deposit' ? 'bg-emerald-100 text-emerald-600' : 
                        tx.type === 'payment' ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'
                      }`}>
                        {tx.type === 'deposit' ? <Plus className="w-5 h-5" /> : 
                         tx.type === 'payment' ? <CreditCard className="w-5 h-5" /> : <Send className="w-5 h-5" />}
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{tx.description}</p>
                        <p className="text-sm text-slate-500">{tx.date} • {tx.status}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-6 text-right">
                    <p className={`font-bold font-mono text-lg ${tx.amount > 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                      {tx.amount > 0 ? '+' : ''}{tx.amount} MAD
                    </p>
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
