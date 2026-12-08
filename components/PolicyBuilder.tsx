import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, FileText, Settings, CheckCircle, Building, Users, Wallet, Leaf, AlignLeft, ThumbsUp, ThumbsDown } from 'lucide-react';
import { aiService } from '../services/aiService';
import { CompanyPolicyCard } from './molecules/CompanyPolicyCard';
import { useBizI18n } from '../services/i18nBusiness';

export const PolicyBuilder: React.FC = () => {
  const { t: bt } = useBizI18n();
  const [isGenerating, setIsGenerating] = useState(false);
  const [policyText, setPolicyText] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  
  const [formData, setFormData] = useState({
    companyName: '',
    industry: 'Technology',
    size: '1-50',
    budgetTier: 'Standard',
    sustainability: 'High'
  });

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    setSummary(null);
    
    // Template-based draft (no AI call); the short delay only shows progress.
    setTimeout(() => {
      const generatedPolicy = `
# Corporate Travel Policy: ${formData.companyName || 'Your Company'}

## 1. Purpose and Scope
This policy outlines the guidelines and procedures for all business travel conducted by employees of ${formData.companyName || 'the company'}. Our goal is to ensure traveler safety, control costs, and align with our ${formData.sustainability === 'High' ? 'strong commitment to sustainability' : 'corporate values'}.

## 2. Booking Procedures
* All travel must be booked through the approved corporate travel platform.
* Flights should be booked at least 14 days in advance.
* ${formData.budgetTier === 'Premium' ? 'Business class is permitted for flights over 6 hours.' : 'All flights must be economy class regardless of duration.'}

## 3. Accommodation
* Nightly hotel rates should not exceed the standard tier limits for the destination city.
* ${formData.sustainability === 'High' ? 'Employees are strongly encouraged to select eco-certified accommodations (e.g., Eco-Tour partners).' : 'Standard corporate partner hotels should be prioritized.'}

## 4. Ground Transportation
* Public transit and rail should be prioritized over flights for trips under 400km.
* Rental cars are permitted only when other options are unviable.

## 5. Expense Reporting
* All expenses must be submitted within 30 days of trip completion.
* Receipts are required for any expense over 150 MAD.
      `.trim();
      
      setPolicyText(generatedPolicy);
      setIsGenerating(false);
    }, 2500);
  };

  const handleSummarize = async () => {
    if (!policyText) return;
    setIsSummarizing(true);
    const result = await aiService.summarize(
      policyText,
      'Summarise this corporate travel policy in exactly 3 short bullet points.',
      policyText.split('\n').filter((l) => l.trim().startsWith('*')).slice(0, 3).join('\n') || policyText.slice(0, 300),
    );
    setSummary(result);
    setIsSummarizing(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-6">
        <div>
          <div className="flex items-center gap-2 text-purple-600 font-bold text-sm uppercase tracking-widest mb-2">
            <FileText className="w-5 h-5" />
            {bt('policy.eyebrow')}
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-serif text-slate-900 mb-4">{bt('policy.title')}</h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            {bt('policy.intro')}
          </p>
        </div>
      </div>

      <CompanyPolicyCard />

      <h2 className="text-2xl font-bold font-serif text-slate-900 mb-2">{bt('policy.draft.title')}</h2>
      <p className="text-sm text-slate-600 mb-6">{bt('policy.draft.text')}</p>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Configuration Panel */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100">
            <h2 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
              <Settings className="w-5 h-5 text-slate-500" />
              {bt('policy.params')}
            </h2>
            
            <form onSubmit={handleGenerate} className="space-y-5">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{bt('policy.companyName')}</label>
                <div className="relative">
                  <Building className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input 
                    type="text" 
                    required
                    value={formData.companyName}
                    onChange={(e) => setFormData({...formData, companyName: e.target.value})}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500"
                    placeholder={bt('policy.companyName.placeholder')}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{bt('policy.companySize')}</label>
                <div className="relative">
                  <Users className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                  <select aria-label={bt('policy.companySize')} 
                    value={formData.size}
                    onChange={(e) => setFormData({...formData, size: e.target.value})}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none"
                  >
                    <option value="1-50">1-50 employees</option>
                    <option value="51-200">51-200 employees</option>
                    <option value="201-1000">201-1000 employees</option>
                    <option value="1000+">1000+ employees</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{bt('policy.budgetTier')}</label>
                <div className="relative">
                  <Wallet className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                  <select aria-label={bt('policy.budgetTier')} 
                    value={formData.budgetTier}
                    onChange={(e) => setFormData({...formData, budgetTier: e.target.value})}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none"
                  >
                    <option value="Strict">Strict (Economy only)</option>
                    <option value="Standard">Standard (Mixed)</option>
                    <option value="Premium">Premium (Comfort focus)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-700 mb-1">{bt('policy.sustainability')}</label>
                <div className="relative">
                  <Leaf className="w-5 h-5 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2" />
                  <select aria-label={bt('policy.sustainability')} 
                    value={formData.sustainability}
                    onChange={(e) => setFormData({...formData, sustainability: e.target.value})}
                    className="w-full pl-11 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none"
                  >
                    <option value="Standard">Standard</option>
                    <option value="High">High (Mandatory eco-choices)</option>
                  </select>
                </div>
              </div>

              <button 
                type="submit"
                disabled={isGenerating || !formData.companyName}
                className="w-full mt-4 bg-slate-900 text-white px-6 py-4 rounded-xl font-bold hover:bg-slate-800 transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <Sparkles className="w-5 h-5 animate-pulse" />
                    {bt('policy.building')}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5" />
                    {bt('policy.build')}
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="lg:col-span-8">
          <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 h-full min-h-[600px] flex flex-col overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-slate-500" />
                {bt('policy.preview')}
              </h2>
              {policyText && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                  <CheckCircle className="w-3 h-3" /> Generated
                </span>
              )}
            </div>
            
            <div className="p-8 flex-1 overflow-y-auto bg-slate-50/50">
              <AnimatePresence mode="wait">
                {isGenerating ? (
                  <motion.div 
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4"
                  >
                    <Sparkles className="w-12 h-12 animate-pulse text-purple-400" />
                    <p className="font-medium">{bt('policy.building.long')}</p>
                  </motion.div>
                ) : policyText ? (
                  <motion.div 
                    key="content"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="prose prose-slate max-w-none"
                  >
                    {!summary && (
                      <div className="mb-6 flex justify-end">
                        <button
                          onClick={handleSummarize}
                          disabled={isSummarizing}
                          className="flex items-center gap-2 px-4 py-2 bg-purple-50 text-purple-700 rounded-xl font-medium hover:bg-purple-100 transition-colors disabled:opacity-50"
                        >
                          {isSummarizing ? (
                            <Sparkles className="w-4 h-4 animate-pulse" />
                          ) : (
                            <AlignLeft className="w-4 h-4" />
                          )}
                          {isSummarizing ? 'Generating TL;DR...' : 'Generate TL;DR'}
                        </button>
                      </div>
                    )}

                    {summary && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="mb-8 p-6 bg-purple-50 rounded-2xl border border-purple-100"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2 text-purple-800 font-bold">
                            <Sparkles className="w-5 h-5" />
                            AI Summary (TL;DR)
                          </div>
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => setFeedback('up')}
                              className={`p-1.5 rounded-lg hover:bg-purple-200 transition-colors ${feedback === 'up' ? 'text-emerald-700 bg-emerald-100' : 'text-purple-400'}`}
                              title={bt('policy.helpful')}
                            >
                              <ThumbsUp className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => setFeedback('down')}
                              className={`p-1.5 rounded-lg hover:bg-purple-200 transition-colors ${feedback === 'down' ? 'text-red-600 bg-red-100' : 'text-purple-400'}`}
                              title={bt('policy.notHelpful')}
                            >
                              <ThumbsDown className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="text-purple-900 whitespace-pre-wrap text-sm leading-relaxed">
                          {summary}
                        </div>
                      </motion.div>
                    )}

                    <div className="whitespace-pre-wrap font-serif text-slate-800 leading-relaxed">
                      {policyText}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="h-full flex flex-col items-center justify-center text-slate-500 space-y-4"
                  >
                    <FileText className="w-16 h-16 opacity-20" />
                    <p className="font-medium">{bt('policy.empty')}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
