import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HelpCircle, Sparkles, ThumbsUp, ThumbsDown } from 'lucide-react';
import { aiService } from '../services/aiService';
import { useMenu } from '../hooks/useMenu';

interface AITooltipProps {
  topic: string;
  context: string;
  children: React.ReactNode;
}

export const AITooltip: React.FC<AITooltipProps> = ({ topic, context, children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [explanation, setExplanation] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const containerRef = useMenu('ai-tooltip', isOpen, setIsOpen);

  const handleOpen = async () => {
    setIsOpen(true);
    if (!explanation && !isLoading) {
      setIsLoading(true);
      const prompt = `Explain the concept of "${topic}" in the context of "${context}" for a corporate travel management dashboard. Keep it under 3 sentences and easy to understand.`;
      const result = await aiService.summarize(prompt, 'You explain corporate travel dashboard metrics in plain words.', `${topic}: ${context}.`);
      setExplanation(result);
      setIsLoading(false);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-1 group">
      {children}
      <button 
        onMouseEnter={handleOpen}
        onMouseLeave={() => setIsOpen(false)}
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        className="p-1.5 -m-1 rounded-full text-slate-500 hover:text-indigo-600 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600"
        aria-label={`Explain ${topic}`}
      >
        <HelpCircle className="w-4 h-4" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 5, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 5, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 p-4 bg-slate-900 text-white rounded-2xl shadow-xl border border-slate-800 pointer-events-auto"
            onMouseEnter={() => setIsOpen(true)}
            onMouseLeave={() => setIsOpen(false)}
          >
            <div className="flex items-center gap-2 mb-2 text-indigo-300 font-bold text-xs uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              AI Explanation
            </div>
            {isLoading ? (
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <div className="w-3 h-3 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                Generating...
              </div>
            ) : (
              <>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {explanation}
                </p>
                <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400">Helpful?</span>
                  <div className="flex gap-2">
                    <button 
                      onClick={() => setFeedback('up')}
                      className={`p-1 rounded hover:bg-white/10 transition-colors ${feedback === 'up' ? 'text-emerald-400' : 'text-slate-400'}`}
                    >
                      <ThumbsUp className="w-3 h-3" />
                    </button>
                    <button 
                      onClick={() => setFeedback('down')}
                      className={`p-1 rounded hover:bg-white/10 transition-colors ${feedback === 'down' ? 'text-red-400' : 'text-slate-400'}`}
                    >
                      <ThumbsDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </>
            )}
            {/* Arrow */}
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-1 border-4 border-transparent border-t-slate-900" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
