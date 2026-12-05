// The Bazaar: stalls and their products, from the database. MSJ-205/MSJ-328: every string in EN/FR/AR, requests (no
// cart), and nothing invented: no sample-stall fallback, no made-up address or quote, no controls that do nothing.
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Stall } from '../types';
import { Search, ClipboardList, ArrowRight, MapPin, Tag } from 'lucide-react';
import { SmartImage } from './SmartImage';
import { dataService } from '../services/dataService';
import { useI18n, type Key } from '../services/i18n';
import { priceText } from '../services/pricing';

/** Crafts that have a translated label (same list as the footer's "Host a stall" form). */
const CRAFTS = ['Carpets', 'Spices', 'Leather', 'Ceramics', 'Jewelry', 'Textiles'] as const;

export const BrowseStalls: React.FC<{ onBook: (item: any) => void }> = ({ onBook }) => {
  const { t } = useI18n();
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedStall, setSelectedStall] = useState<Stall | null>(null);
  // null = still loading. An empty list is shown as an empty state, never replaced by sample stalls.
  const [stalls, setStalls] = useState<Stall[] | null>(null);

  useEffect(() => dataService.subscribeToStalls((data) => setStalls(data)), []);

  const craft = (c: string) => ((CRAFTS as readonly string[]).includes(c) ? t(`host.craft.${c}` as Key) : c);
  const categories = ['All', ...CRAFTS];

  const filteredStalls = (stalls ?? []).filter((stall) => {
    const matchesSearch = stall.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         stall.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'All' || stall.products.some((p) => p.category === selectedCategory);
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <AnimatePresence mode="wait">
        {!selectedStall ? (
          <motion.div
            key="stall-grid"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-8">
              <div>
                <h2 className="text-4xl md:text-5xl font-serif font-bold text-slate-900 mb-4">{t('bazaar.title')}</h2>
                <p className="text-slate-600 max-w-xl">{t('bazaar.subtitle')}</p>
              </div>
              <div className="relative w-full md:w-80">
                <Search aria-hidden="true" className="absolute start-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="search"
                  aria-label={t('bazaar.searchPh')}
                  placeholder={t('bazaar.searchPh')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full min-h-[48px] ps-12 pe-4 py-3 bg-white rounded-2xl border border-slate-200 focus:border-gold transition-all shadow-sm"
                />
              </div>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-8 no-scrollbar" role="group" aria-label={t('bazaar.craftLabel')}>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selectedCategory === cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[44px] px-6 rounded-full text-sm font-bold whitespace-nowrap transition-all ${
                    selectedCategory === cat
                      ? 'bg-gold-deep text-white shadow-lg shadow-gold/20'
                      : 'bg-white text-slate-700 border border-slate-200 hover:border-gold/40'
                  }`}
                >
                  {cat === 'All' ? t('mapPage.all') : craft(cat)}
                </button>
              ))}
            </div>

            {stalls === null && <p role="status" className="text-slate-600">{t('bazaar.loading')}</p>}
            {stalls !== null && stalls.length === 0 && <p className="text-slate-600 max-w-xl">{t('bazaar.empty')}</p>}
            {stalls !== null && stalls.length > 0 && filteredStalls.length === 0 && <p className="text-slate-600">{t('bazaar.noMatch')}</p>}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredStalls.map((stall) => (
                <motion.div
                  key={stall.id}
                  layout
                  whileHover={{ y: -10 }}
                  role="button"
                  tabIndex={0}
                  aria-label={`${t('bazaar.visit')}: ${stall.name}`}
                  onClick={() => setSelectedStall(stall)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedStall(stall); } }}
                  className="bg-white rounded-[40px] overflow-hidden shadow-sm border border-slate-100 cursor-pointer group flex flex-col"
                >
                  <div className="relative h-64 overflow-hidden">
                    <SmartImage
                      src={stall.image}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                    <div className="absolute bottom-6 start-6 text-white">
                      {stall.location && (
                        <div className="flex items-center gap-2 mb-1">
                          <MapPin aria-hidden="true" className="w-3 h-3 text-gold" />
                          <span className="text-xs font-bold uppercase tracking-widest">{stall.location}</span>
                        </div>
                      )}
                      <h3 className="text-2xl font-bold font-serif">{stall.name}</h3>
                    </div>
                  </div>
                  <div className="p-8 flex-1 flex flex-col">
                    <p className="text-slate-600 text-sm mb-6 line-clamp-2 leading-relaxed">{stall.description}</p>
                    <div className="mt-auto flex justify-between items-center">
                      <div className="flex -space-x-2">
                        {stall.products.slice(0, 3).map((p, i) => (
                          <div key={i} className="w-8 h-8 rounded-full border-2 border-white overflow-hidden bg-slate-100">
                            <SmartImage src={p.image} alt="" className="w-full h-full object-cover" />
                          </div>
                        ))}
                        {stall.products.length > 3 && (
                          <div className="w-8 h-8 rounded-full border-2 border-white bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-600">
                            +{stall.products.length - 3}
                          </div>
                        )}
                      </div>
                      <span className="text-gold-deep font-bold text-sm flex items-center gap-1 group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform">
                        {t('bazaar.visit')} <ArrowRight aria-hidden="true" className="w-4 h-4 rtl:rotate-180" />
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="stall-detail"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
          >
            <button
              type="button"
              onClick={() => setSelectedStall(null)}
              className="inline-flex min-h-[44px] items-center gap-2 text-slate-600 mb-12 hover:text-gold transition-colors font-bold"
            >
              <ArrowRight aria-hidden="true" className="w-5 h-5 rotate-180 rtl:rotate-0" /> {t('bazaar.back')}
            </button>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-16">
              <div className="lg:col-span-1">
                <div className="lg:sticky lg:top-24">
                  <SmartImage src={selectedStall.image} alt={selectedStall.name} className="w-full aspect-square rounded-[40px] shadow-2xl object-cover mb-8" />
                  <h2 className="text-4xl font-serif font-bold text-slate-900 mb-4">{selectedStall.name}</h2>

                  <div className="p-8 bg-gold/5 rounded-[32px] border border-gold/10 mb-8">
                    <div className="flex items-center gap-4">
                      <div aria-hidden="true" className="w-12 h-12 rounded-full border-2 border-white shadow-sm bg-gold-deep text-white font-bold flex items-center justify-center">{(selectedStall.owner || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}</div>
                      <div>
                        <div className="text-xs font-bold text-gold-deep uppercase tracking-widest mb-0.5">{t('bazaar.owner')}</div>
                        <div className="text-lg font-bold text-slate-900">{selectedStall.owner}</div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {selectedStall.location && (
                      <div className="flex items-center gap-3 text-slate-600">
                        <MapPin aria-hidden="true" className="w-5 h-5 text-gold" />
                        <span className="text-sm">{selectedStall.location}</span>
                      </div>
                    )}
                    {selectedStall.products[0] && (
                      <div className="flex items-center gap-3 text-slate-600">
                        <Tag aria-hidden="true" className="w-5 h-5 text-gold" />
                        <span className="text-sm">{t('bazaar.specializes', { craft: craft(selectedStall.products[0].category) })}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-2">
                <div className="flex justify-between items-center mb-10">
                  <h3 className="text-2xl font-bold text-slate-900">{t('bazaar.works')}</h3>
                  <div className="text-sm text-slate-600 font-medium">{t('bazaar.items', { n: String(selectedStall.products.length) })}</div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                  {selectedStall.products.map((product) => (
                    <motion.div
                      key={product.id}
                      whileHover={{ y: -5 }}
                      className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100 group"
                    >
                      <div className="relative overflow-hidden rounded-2xl mb-6">
                        <SmartImage src={product.image} alt={product.name} className="w-full aspect-[4/3] object-cover transition-transform duration-500 group-hover:scale-105" />
                      </div>
                      <div className="flex justify-between items-start mb-4 gap-3">
                        <div>
                          <div className="text-xs font-bold text-gold-deep uppercase tracking-widest mb-1">{craft(product.category)}</div>
                          <h4 className="text-lg font-bold text-slate-900">{product.name}</h4>
                        </div>
                        <div className="text-sm font-bold text-marrakech text-end">{priceText(product, t('price.onRequest'))}</div>
                      </div>
                      <button
                        type="button"
                        // MSJ-328: opens the booking request; it never went to a basket, so no "added to basket" toast.
                        onClick={() => onBook({ ...product, stall: selectedStall.name })}
                        aria-label={`${t('bazaar.request')}: ${product.name}`}
                        className="btn-primary w-full"
                      >
                        <ClipboardList className="w-5 h-5" aria-hidden="true" /> {t('bazaar.request')}
                      </button>
                    </motion.div>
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
