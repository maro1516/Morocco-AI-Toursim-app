import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wallet, ArrowRightLeft, ArrowUpRight, ArrowDownRight, Euro, DollarSign, PoundSterling, X, RefreshCw } from 'lucide-react';

interface Balance {
  currency: string;
  symbol: string;
  amount: number;
  icon: React.ElementType;
  color: string;
}

interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  currency: string;
  type: 'credit' | 'debit' | 'exchange';
}

const INITIAL_BALANCES: Record<string, Balance> = {
  MAD: { currency: 'MAD', symbol: 'DH', amount: 125000, icon: Wallet, color: 'bg-emerald-100 text-emerald-700' },
  EUR: { currency: 'EUR', symbol: '€', amount: 4500, icon: Euro, color: 'bg-blue-100 text-blue-600' },
  USD: { currency: 'USD', symbol: '$', amount: 2100, icon: DollarSign, color: 'bg-green-100 text-green-600' },
  GBP: { currency: 'GBP', symbol: '£', amount: 850, icon: PoundSterling, color: 'bg-purple-100 text-purple-600' },
};

const EXCHANGE_RATES: Record<string, number> = {
  'MAD-EUR': 0.092,
  'EUR-MAD': 10.85,
  'MAD-USD': 0.099,
  'USD-MAD': 10.12,
  'MAD-GBP': 0.079,
  'GBP-MAD': 12.65,
  'EUR-USD': 1.08,
  'USD-EUR': 0.92,
};

const MOCK_TRANSACTIONS: Transaction[] = [
  { id: '1', date: '2026-03-14', description: 'Exchange MAD to EUR', amount: 1000, currency: 'EUR', type: 'exchange' },
  { id: '2', date: '2026-03-12', description: 'Hotel Payment - Paris', amount: -450, currency: 'EUR', type: 'debit' },
  { id: '3', date: '2026-03-10', description: 'Corporate Deposit', amount: 50000, currency: 'MAD', type: 'credit' },
  { id: '4', date: '2026-03-08', description: 'Software Subscription', amount: -120, currency: 'USD', type: 'debit' },
];

export const MultiCurrencyWallet: React.FC<{ onShowNotification?: (message: string, type?: any) => void }> = ({ onShowNotification }) => {
  const [balances, setBalances] = useState(INITIAL_BALANCES);
  const [transactions, setTransactions] = useState<Transaction[]>(MOCK_TRANSACTIONS);
  const [isExchangeOpen, setIsExchangeOpen] = useState(false);
  
  const [fromCurrency, setFromCurrency] = useState('MAD');
  const [toCurrency, setToCurrency] = useState('EUR');
  const [exchangeAmount, setExchangeAmount] = useState<number | ''>('');
  const [isProcessing, setIsProcessing] = useState(false);

  const rateKey = `${fromCurrency}-${toCurrency}`;
  const rate = EXCHANGE_RATES[rateKey] || 1;
  const estimatedResult = typeof exchangeAmount === 'number' ? exchangeAmount * rate : 0;

  const handleExchange = (e: React.FormEvent) => {
    e.preventDefault();
    if (typeof exchangeAmount !== 'number' || exchangeAmount <= 0) return;
    if (balances[fromCurrency].amount < exchangeAmount) {
      onShowNotification?.('Insufficient funds', 'error');
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      // Update balances
      setBalances(prev => ({
        ...prev,
        [fromCurrency]: { ...prev[fromCurrency], amount: prev[fromCurrency].amount - exchangeAmount },
        [toCurrency]: { ...prev[toCurrency], amount: prev[toCurrency].amount + estimatedResult }
      }));

      // Add transaction
      const newTx: Transaction = {
        id: Date.now().toString(),
        date: new Date().toISOString().split('T')[0],
        description: `Exchange ${fromCurrency} to ${toCurrency}`,
        amount: estimatedResult,
        currency: toCurrency,
        type: 'exchange'
      };
      setTransactions([newTx, ...transactions]);

      setIsProcessing(false);
      setIsExchangeOpen(false);
      setExchangeAmount('');
      onShowNotification?.(`Successfully exchanged ${exchangeAmount} ${fromCurrency} to ${estimatedResult.toFixed(2)} ${toCurrency}`, 'success');
    }, 1500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-6">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-sm uppercase tracking-widest mb-2">
            <Wallet className="w-5 h-5" />
            Treasury Management
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-serif text-slate-900 mb-4">Multi-Currency Wallet</h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            Manage corporate funds across multiple currencies, execute instant exchanges, and track global spending.
          </p>
        </div>
        <button 
          onClick={() => setIsExchangeOpen(true)}
          className="bg-indigo-600 text-white px-6 py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-lg shadow-indigo-600/20"
        >
          <ArrowRightLeft className="w-5 h-5" />
          Exchange Currency
        </button>
      </div>

      {/* Balances Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {Object.values(balances).map((balance: Balance) => {
          const Icon = balance.icon;
          return (
            <motion.div 
              key={balance.currency}
              whileHover={{ y: -5 }} 
              className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100"
            >
              <div className="flex justify-between items-start mb-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${balance.color}`}>
                  <Icon className="w-6 h-6" />
                </div>
                <span className="text-sm font-bold text-slate-500 bg-slate-50 px-3 py-1 rounded-full">
                  {balance.currency}
                </span>
              </div>
              <h3 className="text-slate-500 font-medium mb-1">Available Balance</h3>
              <div className="text-3xl font-bold text-slate-900 flex items-baseline gap-1">
                <span className="text-xl text-slate-500">{balance.symbol}</span>
                {balance.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Transactions List */}
      <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 border-b border-slate-100">
          <h2 className="text-2xl font-bold text-slate-900">Recent Transactions</h2>
        </div>
        <div tabIndex={0} className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-sm uppercase tracking-wider">
                <th className="p-6 font-medium">Date</th>
                <th className="p-6 font-medium">Description</th>
                <th className="p-6 font-medium">Type</th>
                <th className="p-6 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-6 text-slate-600">{tx.date}</td>
                  <td className="p-6 font-bold text-slate-900">{tx.description}</td>
                  <td className="p-6">
                    <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold capitalize
                      ${tx.type === 'credit' ? 'bg-emerald-100 text-emerald-700' : 
                        tx.type === 'debit' ? 'bg-rose-100 text-rose-700' : 
                        'bg-indigo-100 text-indigo-700'}`}
                    >
                      {tx.type === 'credit' && <ArrowDownRight className="w-3 h-3" />}
                      {tx.type === 'debit' && <ArrowUpRight className="w-3 h-3" />}
                      {tx.type === 'exchange' && <RefreshCw className="w-3 h-3" />}
                      {tx.type}
                    </span>
                  </td>
                  <td className={`p-6 text-right font-mono font-bold ${tx.amount > 0 ? 'text-emerald-700' : 'text-slate-900'}`}>
                    {tx.amount > 0 ? '+' : ''}{tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {tx.currency}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Exchange Modal */}
      <AnimatePresence>
        {isExchangeOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <ArrowRightLeft className="w-5 h-5 text-indigo-600" />
                  Exchange Currency
                </h3>
                <button 
                  onClick={() => setIsExchangeOpen(false)}
                  className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <form onSubmit={handleExchange} className="p-6 space-y-6">
                <div className="flex items-center gap-4">
                  <div className="flex-1">
                    <label htmlFor="fromCurrency" className="block text-sm font-bold text-slate-700 mb-1">From</label>
                    <select 
                      id="fromCurrency"
                      value={fromCurrency}
                      onChange={(e) => setFromCurrency(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {Object.keys(balances).map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="pt-6">
                    <button 
                      type="button"
                      onClick={() => {
                        setFromCurrency(toCurrency);
                        setToCurrency(fromCurrency);
                      }}
                      className="p-3 bg-slate-100 text-slate-500 rounded-full hover:bg-slate-200 transition-colors"
                    >
                      <ArrowRightLeft className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex-1">
                    <label htmlFor="toCurrency" className="block text-sm font-bold text-slate-700 mb-1">To</label>
                    <select 
                      id="toCurrency"
                      value={toCurrency}
                      onChange={(e) => setToCurrency(e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {Object.keys(balances).map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="amount" className="block text-sm font-bold text-slate-700 mb-1">Amount to Exchange</label>
                  <div className="relative">
                    <input 
                      id="amount"
                      type="number" 
                      min="1"
                      step="0.01"
                      required
                      value={exchangeAmount}
                      onChange={(e) => setExchangeAmount(e.target.value ? Number(e.target.value) : '')}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold text-lg"
                      placeholder="0.00"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold">
                      {fromCurrency}
                    </div>
                  </div>
                  <div className="mt-2 text-sm text-slate-500 flex justify-between">
                    <span>Available: {balances[fromCurrency].amount.toLocaleString()} {fromCurrency}</span>
                    <span>Rate: 1 {fromCurrency} = {rate} {toCurrency}</span>
                  </div>
                </div>

                <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100">
                  <div className="text-sm text-indigo-600 font-bold mb-1">Estimated You Get</div>
                  <div className="text-3xl font-bold text-indigo-900">
                    {estimatedResult.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-lg">{toCurrency}</span>
                  </div>
                </div>

                <div className="flex gap-3 pt-4">
                  <button 
                    type="button"
                    onClick={() => setIsExchangeOpen(false)}
                    className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={isProcessing || !exchangeAmount || fromCurrency === toCurrency || exchangeAmount > balances[fromCurrency].amount}
                    className="flex-1 px-4 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
                  >
                    {isProcessing ? (
                      <><RefreshCw className="w-5 h-5 animate-spin" /> Processing...</>
                    ) : (
                      'Confirm Exchange'
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
