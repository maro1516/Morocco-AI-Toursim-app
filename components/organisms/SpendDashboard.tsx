import React from 'react';
import { motion } from 'framer-motion';
import { Wallet, TrendingUp, ShieldCheck, AlertTriangle } from 'lucide-react';
import { ExpenseRow } from '../molecules/ExpenseRow';
import { VirtualCard } from '../molecules/VirtualCard';
import { Expense, VirtualCard as VirtualCardType } from '../../types';

interface SpendDashboardProps {
  expenses: Expense[];
  cards: VirtualCardType[];
  onViewAudit?: () => void;
}

export const SpendDashboard: React.FC<SpendDashboardProps> = ({ expenses, cards, onViewAudit }) => {
  const totalSpent = expenses.reduce((acc, curr) => acc + curr.amount, 0);
  const violations = expenses.filter(e => !e.isCompliant).length;

  const categories = [
    { name: 'Hotel', spent: expenses.filter(e => e.category === 'Hotel').reduce((a, b) => a + b.amount, 0), limit: 2000, color: 'bg-blue-500' },
    { name: 'Flight', spent: expenses.filter(e => e.category === 'Flight').reduce((a, b) => a + b.amount, 0), limit: 3000, color: 'bg-purple-500' },
    { name: 'Food', spent: expenses.filter(e => e.category === 'Restaurant').reduce((a, b) => a + b.amount, 0), limit: 1000, color: 'bg-amber-500' },
    { name: 'Transport', spent: expenses.filter(e => e.category === 'Transport').reduce((a, b) => a + b.amount, 0), limit: 800, color: 'bg-emerald-500' },
  ];

  return (
    <div className="space-y-8 md:space-y-12">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-8">
        {[
          { label: 'Monthly Spend', value: `$${totalSpent.toLocaleString()}`, icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Compliance Rate', value: `${expenses.length > 0 ? Math.round(((expenses.length - violations) / expenses.length) * 100) : 100}%`, icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
          { label: 'Policy Alerts', value: violations, icon: AlertTriangle, color: 'text-rose-600', bg: 'bg-rose-50' },
        ].map((stat, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="bg-white p-6 md:p-8 rounded-3xl md:rounded-[40px] shadow-sm border border-slate-100"
          >
            <div className={`w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl ${stat.bg} ${stat.color} flex items-center justify-center mb-4 md:mb-6`}>
              <stat.icon className="w-5 h-5 md:w-6 md:h-6" />
            </div>
            <p className="text-slate-500 text-[10px] md:text-sm font-medium uppercase tracking-widest mb-1">{stat.label}</p>
            <p className="text-2xl md:text-4xl font-black text-slate-900">{stat.value}</p>
          </motion.div>
        ))}
      </div>

      {/* Budget Progress */}
      <div className="bg-white p-6 md:p-8 rounded-3xl md:rounded-[40px] shadow-sm border border-slate-100">
        <h3 className="text-xl md:text-2xl font-serif font-bold text-slate-900 mb-6 md:mb-8">Budget Allocation</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 md:gap-8">
          {categories.map((cat, i) => (
            <div key={i}>
              <div className="flex justify-between items-end mb-2">
                <span className="text-xs md:text-sm font-bold text-slate-900">{cat.name}</span>
                <span className="text-[10px] md:text-xs text-slate-400">${cat.spent} / ${cat.limit}</span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <motion.div 
                   initial={{ width: 0 }}
                   animate={{ width: `${Math.min((cat.spent / cat.limit) * 100, 100)}%` }}
                   className={`h-full ${cat.color}`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 md:gap-12">
        {/* Virtual Cards */}
        <div className="lg:col-span-1 space-y-6">
          <div className="flex items-center justify-between mb-4 md:mb-6">
            <h3 className="text-xl md:text-2xl font-serif font-bold text-slate-900">My Cards</h3>
            <button className="text-xs md:text-sm font-bold text-gold hover:underline">+ New Card</button>
          </div>
          <div className="flex overflow-x-auto no-scrollbar gap-4 pb-4 md:block md:space-y-6 md:pb-0">
            {cards.map(card => (
              <div key={card.id} className="min-w-[280px] md:min-w-0">
                <VirtualCard {...card} />
              </div>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between mb-4 md:mb-6">
            <h3 className="text-xl md:text-2xl font-serif font-bold text-slate-900">Recent Activity</h3>
            <button 
              onClick={onViewAudit}
              className="text-xs md:text-sm font-bold text-slate-400 hover:text-slate-900 transition-colors"
            >
              View Audit Trail
            </button>
          </div>
          <div className="space-y-3 md:space-y-4">
            {expenses.map(expense => (
              <ExpenseRow key={expense.id} expense={expense} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
