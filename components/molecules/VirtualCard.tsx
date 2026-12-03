import React from 'react';
import { motion } from 'framer-motion';
import { CreditCard, ShieldCheck } from 'lucide-react';
import { maskCardNumber } from '../../services/securityService';

interface VirtualCardProps {
  lastFour: string;
  expiry: string;
  limit: number;
  spent: number;
  status: 'active' | 'frozen';
}

export const VirtualCard: React.FC<VirtualCardProps> = ({ lastFour, expiry, limit, spent, status }) => {
  const progress = (spent / limit) * 100;

  return (
    <motion.div 
      whileHover={{ scale: 1.02 }}
      className={`relative p-6 rounded-3xl overflow-hidden shadow-xl ${status === 'active' ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-500'}`}
    >
      <div className="flex justify-between items-start mb-8">
        <CreditCard className={`w-8 h-8 ${status === 'active' ? 'text-gold' : 'text-slate-400'}`} />
        <ShieldCheck className={`w-5 h-5 ${status === 'active' ? 'text-emerald-400' : 'text-slate-400'}`} />
      </div>

      <div className="mb-8">
        <p className="text-xs opacity-60 mb-1 uppercase tracking-widest">Card Number</p>
        <p className="text-xl font-mono tracking-widest">{maskCardNumber(`000000000000${lastFour}`)}</p>
      </div>

      <div className="flex justify-between items-end">
        <div>
          <p className="text-[10px] opacity-60 uppercase tracking-widest mb-1">Expires</p>
          <p className="text-sm font-bold">{expiry}</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] opacity-60 uppercase tracking-widest mb-1">Spent / Limit</p>
          <p className="text-sm font-bold">${spent} / ${limit}</p>
        </div>
      </div>

      <div className="mt-4 h-1 bg-white/10 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          className={`h-full ${progress > 90 ? 'bg-rose-500' : 'bg-gold'}`}
        />
      </div>
    </motion.div>
  );
};
