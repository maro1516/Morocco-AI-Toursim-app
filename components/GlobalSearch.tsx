import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Sparkles, X, ArrowRight } from 'lucide-react';
import { aiService } from '../services/aiService';
import { guideChat } from '../services/guide';
import { RichText } from './atoms/RichText';
import { useMenu } from '../hooks/useMenu';

export const GlobalSearch: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useMenu('global-search', isOpen, setIsOpen);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsSearching(true);
    setResult(null);

    // Context for the AI to answer questions about the platform
    // What the platform offers to travellers today; company tools are not public (MSJ-157).
    const platformContext = `
      You are the assistant of "Morocco AI Tour", a free AI travel planner for Morocco.
      Features: destination guides for 40 places, an AI trip planner with a route map, a tour builder,
      travel guides, the Grand Bazaar of Moroccan artisans (booking requests, no online payment),
      and Sahara mode (the trip saved on the phone for use without signal).
      Answer the user's question concisely based on this context. If the question is about a specific destination in Morocco, provide a brief, helpful answer.
    `;

    const answer = await aiService.summarize(query, platformContext, guideChat(query));
    setResult(answer);
    setIsSearching(false);
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 text-slate-500 hover:text-gold transition-all rounded-full hover:bg-slate-100"
        aria-label="Search"
      >
        <Search className="w-5 h-5" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-50"
              onClick={() => setIsOpen(false)}
            />
            <motion.div 
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              className="fixed top-24 left-1/2 -translate-x-1/2 w-full max-w-2xl bg-white rounded-[32px] shadow-2xl border border-slate-100 z-50 overflow-hidden"
            >
              <form onSubmit={handleSearch} className="relative flex items-center p-4 border-b border-slate-100">
                <Search className="w-6 h-6 text-slate-400 absolute left-8" />
                <input 
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Ask anything about the platform or destinations..."
                  className="w-full pl-14 pr-12 py-4 text-lg font-medium text-slate-900 bg-transparent border-none focus:outline-none focus:ring-0 placeholder:text-slate-300"
                />
                <button 
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="absolute right-6 p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </form>

              <div className="p-6 bg-slate-50 min-h-[200px]">
                {isSearching ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 py-12">
                    <Sparkles className="w-8 h-8 animate-pulse text-indigo-400" />
                    <p className="font-medium">Searching knowledge base...</p>
                  </div>
                ) : result ? (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100"
                  >
                    <div className="flex items-center gap-2 text-indigo-600 font-bold mb-3 text-sm uppercase tracking-wider">
                      <Sparkles className="w-4 h-4" />
                      AI Answer
                    </div>
                    <RichText text={result} className="text-slate-700 leading-relaxed" />
                  </motion.div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 py-12">
                    <Search className="w-12 h-12 opacity-20" />
                    <p className="font-medium">Try asking "How do I track expenses?" or "What is Eco-Tour?"</p>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
