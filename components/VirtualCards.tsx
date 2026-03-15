import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CreditCard, Plus, Snowflake, LockOpen, RefreshCw, AlertCircle, CheckCircle, Shield } from 'lucide-react';
import { VirtualCard } from '../types';

const MOCK_CARDS: VirtualCard[] = [
  {
    id: 'card-1',
    userId: 'user-1',
    lastFour: '4242',
    expiry: '12/28',
    limit: 10000,
    spent: 3450,
    status: 'active'
  },
  {
    id: 'card-2',
    userId: 'user-1',
    lastFour: '8891',
    expiry: '09/27',
    limit: 5000,
    spent: 4800,
    status: 'active'
  },
  {
    id: 'card-3',
    userId: 'user-1',
    lastFour: '1123',
    expiry: '05/26',
    limit: 2000,
    spent: 0,
    status: 'frozen'
  }
];

export const VirtualCards: React.FC = () => {
  const [cards, setCards] = useState<VirtualCard[]>(MOCK_CARDS);
  const [isCreating, setIsCreating] = useState(false);

  const handleToggleStatus = (cardId: string) => {
    setCards(cards.map(card => {
      if (card.id === cardId) {
        return { ...card, status: card.status === 'active' ? 'frozen' : 'active' };
      }
      return card;
    }));
  };

  const handleCreateCard = () => {
    setIsCreating(true);
    setTimeout(() => {
      const newCard: VirtualCard = {
        id: `card-${Date.now()}`,
        userId: 'user-1',
        lastFour: Math.floor(1000 + Math.random() * 9000).toString(),
        expiry: '12/29',
        limit: 5000,
        spent: 0,
        status: 'active'
      };
      setCards([newCard, ...cards]);
      setIsCreating(false);
    }, 1500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-6">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-sm uppercase tracking-widest mb-2">
            <Shield className="w-5 h-5" />
            Corporate Finance
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-serif text-slate-900 mb-4">Virtual Corporate Cards</h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            Issue, manage, and track single-use or recurring virtual cards for your team's travel expenses.
          </p>
        </div>
        <button 
          onClick={handleCreateCard}
          disabled={isCreating}
          className="bg-indigo-600 text-white px-6 py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-lg shadow-indigo-600/20 disabled:opacity-70"
        >
          {isCreating ? (
            <RefreshCw className="w-5 h-5 animate-spin" />
          ) : (
            <Plus className="w-5 h-5" />
          )}
          {isCreating ? 'Issuing Card...' : 'Issue New Card'}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <AnimatePresence>
          {cards.map((card) => (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={`relative overflow-hidden rounded-[32px] p-8 transition-all ${
                card.status === 'active' 
                  ? 'bg-gradient-to-br from-slate-900 to-slate-800 text-white shadow-xl shadow-slate-900/20' 
                  : 'bg-slate-100 text-slate-400 border border-slate-200'
              }`}
            >
              {card.status === 'frozen' && (
                <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px] z-10 flex items-center justify-center">
                  <div className="bg-white/90 px-4 py-2 rounded-full text-slate-600 font-bold flex items-center gap-2 shadow-sm">
                    <Snowflake className="w-4 h-4" /> Frozen
                  </div>
                </div>
              )}

              <div className="flex justify-between items-start mb-8 relative z-20">
                <div className="flex items-center gap-2">
                  <CreditCard className={`w-8 h-8 ${card.status === 'active' ? 'text-indigo-400' : 'text-slate-400'}`} />
                  <span className="font-bold tracking-widest opacity-80">Virtual</span>
                </div>
                <button 
                  onClick={() => handleToggleStatus(card.id)}
                  className={`p-2 rounded-full transition-colors ${
                    card.status === 'active' 
                      ? 'bg-white/10 hover:bg-white/20 text-white' 
                      : 'bg-white hover:bg-slate-200 text-slate-600 shadow-sm'
                  }`}
                  title={card.status === 'active' ? 'Freeze Card' : 'Unfreeze Card'}
                >
                  {card.status === 'active' ? <Snowflake className="w-4 h-4" /> : <LockOpen className="w-4 h-4" />}
                </button>
              </div>

              <div className="mb-8 relative z-20">
                <div className="text-sm opacity-70 mb-1">Card Number</div>
                <div className="text-2xl font-mono tracking-widest flex items-center gap-3">
                  <span>••••</span>
                  <span>••••</span>
                  <span>••••</span>
                  <span>{card.lastFour}</span>
                </div>
              </div>

              <div className="flex justify-between items-end relative z-20">
                <div>
                  <div className="text-sm opacity-70 mb-1">Valid Thru</div>
                  <div className="font-mono">{card.expiry}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm opacity-70 mb-1">Available Limit</div>
                  <div className="font-bold text-xl">
                    {(card.limit - card.spent).toLocaleString()} <span className="text-sm opacity-70">MAD</span>
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mt-6 relative z-20">
                <div className="flex justify-between text-xs mb-2 opacity-70">
                  <span>Spent: {card.spent.toLocaleString()} MAD</span>
                  <span>Limit: {card.limit.toLocaleString()} MAD</span>
                </div>
                <div className={`h-2 rounded-full overflow-hidden ${card.status === 'active' ? 'bg-white/20' : 'bg-slate-200'}`}>
                  <div 
                    className={`h-full rounded-full ${
                      card.spent / card.limit > 0.9 
                        ? 'bg-red-500' 
                        : card.spent / card.limit > 0.7 
                          ? 'bg-amber-500' 
                          : card.status === 'active' ? 'bg-indigo-400' : 'bg-slate-400'
                    }`}
                    style={{ width: `${(card.spent / card.limit) * 100}%` }}
                  />
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};
