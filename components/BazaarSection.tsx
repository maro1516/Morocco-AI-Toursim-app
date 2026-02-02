
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { STALLS } from '../constants';
import { Stall, Product } from '../types';
import { Star, ShoppingBag, ArrowLeft, Heart } from 'lucide-react';

export const BazaarSection: React.FC<{ onBook: (item: any) => void }> = ({ onBook }) => {
  const [selectedStall, setSelectedStall] = useState<Stall | null>(null);

  return (
    <div className="max-w-7xl mx-auto px-6 py-16">
      <AnimatePresence mode="wait">
        {!selectedStall ? (
          <motion.div
            key="stall-list"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="mb-12">
              <h2 className="text-4xl font-serif font-bold text-slate-900 mb-2">Grand Bazaar</h2>
              <p className="text-slate-600">Connect directly with Morocco's finest artisans.</p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {STALLS.map((stall) => (
                <motion.div 
                  key={stall.id}
                  whileHover={{ y: -5 }}
                  onClick={() => setSelectedStall(stall)}
                  className="bg-white rounded-3xl overflow-hidden shadow-lg border border-slate-100 cursor-pointer group flex"
                >
                  <div className="w-1/3 overflow-hidden h-48 sm:h-auto">
                    <img src={stall.image} className="h-full w-full object-cover transition-transform group-hover:scale-110" />
                  </div>
                  <div className="p-8 w-2/3">
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="text-2xl font-bold text-slate-900 line-clamp-1">{stall.name}</h3>
                      <div className="flex items-center gap-1 text-orange-500 font-bold shrink-0">
                        <Star className="w-4 h-4 fill-orange-500" />
                        <span>{stall.rating}</span>
                      </div>
                    </div>
                    <p className="text-slate-500 text-sm mb-4 line-clamp-2">{stall.description}</p>
                    <div className="flex flex-wrap gap-2">
                      <span className="text-[10px] uppercase font-bold bg-slate-100 px-3 py-1 rounded-full text-slate-600">Verified Artisan</span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={`stall-detail-${selectedStall.id}`}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.3 }}
          >
            <button 
              onClick={() => setSelectedStall(null)}
              className="flex items-center gap-2 text-slate-600 mb-8 hover:text-red-600 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" /> Back to Bazaar
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
              <div className="lg:col-span-1">
                <img src={selectedStall.image} className="w-full rounded-3xl shadow-xl aspect-square object-cover mb-6" />
                <h2 className="text-4xl font-serif font-bold mb-4">{selectedStall.name}</h2>
                <div className="p-6 bg-red-50 rounded-2xl border border-red-100 mb-6">
                  <div className="text-sm font-bold text-red-700 mb-1">Owner</div>
                  <div className="text-lg font-bold text-slate-900">{selectedStall.owner}</div>
                  <p className="text-sm text-slate-600 mt-2">Specializing in ancestral techniques passed down through generations.</p>
                </div>
              </div>

              <div className="lg:col-span-2">
                <h3 className="text-2xl font-bold mb-8">Crafted Works</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {selectedStall.products.map((product) => (
                    <div 
                      key={product.id}
                      className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 group"
                    >
                      <div className="relative overflow-hidden rounded-xl mb-4">
                        <img src={product.image} className="w-full aspect-video object-cover transition-transform group-hover:scale-105" />
                        <button className="absolute top-3 right-3 p-2 bg-white/80 backdrop-blur rounded-full hover:bg-white text-slate-400 hover:text-red-500">
                          <Heart className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex justify-between items-end">
                        <div>
                          <div className="text-xs text-slate-400 font-bold uppercase tracking-wider mb-1">{product.category}</div>
                          <h4 className="font-bold text-slate-900">{product.name}</h4>
                          <div className="text-xl font-black text-red-600 mt-1">${product.price}</div>
                        </div>
                        <button 
                          onClick={() => onBook({ ...product, stall: selectedStall.name })}
                          className="bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 hover:bg-slate-800"
                        >
                          <ShoppingBag className="w-4 h-4" /> Order
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
