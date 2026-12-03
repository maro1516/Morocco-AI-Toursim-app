import React from 'react';
import { motion } from 'framer-motion';
import { Badge } from '../atoms/Badge';
import { CheckCircle2, AlertCircle, Clock, Receipt } from 'lucide-react';
import { Expense } from '../../types';

interface ExpenseRowProps {
  expense: Expense;
}

export const ExpenseRow: React.FC<ExpenseRowProps> = ({ expense }) => {
  const getStatusIcon = () => {
    switch (expense.status) {
      case 'approved': return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'rejected': return <AlertCircle className="w-4 h-4 text-rose-500" />;
      default: return <Clock className="w-4 h-4 text-amber-500" />;
    }
  };

  return (
    <motion.div 
      whileHover={{ scale: 1.01, x: 5 }}
      className="flex flex-col md:flex-row items-start md:items-center justify-between p-4 bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all gap-4"
    >
      <div className="flex items-center gap-4 w-full md:w-auto">
        <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400 shrink-0">
          <Receipt className="w-5 h-5 md:w-6 md:h-6" />
        </div>
        <div className="min-w-0">
          <h4 className="font-bold text-slate-900 truncate">{expense.merchant}</h4>
          <p className="text-[10px] md:text-xs text-slate-500 truncate">{expense.date} • {expense.category}</p>
        </div>
      </div>

      <div className="flex items-center justify-between md:justify-end w-full md:w-auto gap-4 md:gap-8">
        <div className="text-left md:text-right">
          <p className="font-bold text-slate-900">${expense.amount}</p>
          <p className="text-[10px] text-slate-400">Tax: ${expense.taxAmount}</p>
        </div>
        
        <div className="flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5">
            {getStatusIcon()}
            <span className={`text-[10px] md:text-xs font-bold uppercase tracking-wider ${
              expense.status === 'approved' ? 'text-emerald-600' : 
              expense.status === 'rejected' ? 'text-rose-600' : 'text-amber-600'
            }`}>
              {expense.status}
            </span>
          </div>
          <Badge variant={expense.isCompliant ? 'success' : 'error'}>
            <span className="text-[9px] md:text-[10px]">
              {expense.isCompliant ? 'Compliant' : 'Policy Violation'}
            </span>
          </Badge>
        </div>
      </div>
    </motion.div>
  );
};
