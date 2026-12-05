import React, { useState, useRef, useEffect } from 'react';
import { isValidIce, normaliseIce } from '../services/vat';
import { reportError } from '../services/telemetry';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Sparkles, Loader2, DollarSign, Receipt, FileText, Upload, Camera } from 'lucide-react';
import { aiService } from '../services/aiService';
import { AiError } from '../services/aiClient';
import { dataService } from '../services/dataService';
import { Expense } from '../types';
import { spendApi, invoiceApi, type CostCentre, type DuplicateHit } from '../services/businessService';
import { useBizI18n } from '../services/i18nBusiness';
import { AI_ENABLED } from '../services/brand';

export type NewExpense = Omit<Expense, 'id' | 'userId' | 'status' | 'isCompliant'>;

const RECEIPT_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
/** AI receipt categories → this form's categories. */
const FORM_CATEGORY: Record<string, string> = {
  Hotel: 'Accommodation', Meal: 'Meals', Transport: 'Transport', Flight: 'Transport', Activity: 'Other', Other: 'Other',
};

interface NewExpenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (expense: NewExpense) => void;
  onShowNotification?: (message: string, type?: any) => void;
}

export const NewExpenseModal: React.FC<NewExpenseModalProps> = ({ isOpen, onClose, onSubmit, onShowNotification }) => {
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [category, setCategory] = useState('Meals');
  const [ice, setIce] = useState('');
  const [justification, setJustification] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [receiptPath, setReceiptPath] = useState<string | undefined>();
  // MSJ-222: charge the claim to a cost centre or project (only when the company has some).
  const { t: bt } = useBizI18n();
  const [centres, setCentres] = useState<CostCentre[]>([]);
  const [costCentreId, setCostCentreId] = useState('');
  // MSJ-223: a similar claim of mine (same amount and date, similar merchant) gets a warning first, never a block.
  const [dupHits, setDupHits] = useState<DuplicateHit[] | null>(null);
  // MSJ-224: the receipt's own date (not always today), and whether the AI filled the form (the person checks it).
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [aiFilled, setAiFilled] = useState<'full' | 'partial' | null>(null);
  useEffect(() => {
    if (isOpen) spendApi.listCostCentresSafe().then((cs) => setCentres(cs.filter((c) => c.active)));
  }, [isOpen]);
  const [taxAmount, setTaxAmount] = useState(0);

  /** Stores the receipt privately, then lets the AI read it; manual entry always remains possible. */
  const handleScanReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!RECEIPT_TYPES.includes(file.type) || file.size > MAX_RECEIPT_BYTES) {
      onShowNotification?.('Use a PNG, JPEG or WebP photo under 5 MB.', 'error');
      return;
    }
    setIsScanning(true);
    try {
      setReceiptPath(await dataService.uploadReceipt(file));
      // MSJ-224: with the AI switched off nothing is sent for reading; the receipt is simply attached.
      if (!AI_ENABLED) return;
      const r = await aiService.parseReceipt(file);
      if (r.total != null) setAmount(String(r.total));
      if (r.merchant) setMerchant(r.merchant);
      if (r.date) setDate(r.date);
      if (r.supplierIce) setIce(r.supplierIce);
      setCategory(FORM_CATEGORY[r.category] ?? 'Other');
      setTaxAmount(Number(r.tax) || 0);
      setAiFilled(r.total != null && r.merchant && r.date ? 'full' : 'partial');
    } catch (err) {
      const msg = err instanceof AiError
        ? bt('rcpt.unavailable')
        : err instanceof Error ? err.message : 'Could not attach the receipt.';
      onShowNotification?.(msg, err instanceof AiError ? 'info' : 'error');
    } finally {
      setIsScanning(false);
    }
  };

  const handleGenerateJustification = async () => {
    if (!amount || !merchant) {
      onShowNotification?.("Please enter amount and merchant first.", "error");
      return;
    }
    
    setIsGenerating(true);
    try {
      const prompt = `Write a professional, concise (1-2 sentences) business expense justification for a ${amount} MAD expense at ${merchant} under the category ${category}. It should sound like a standard corporate expense report note.`;
      
      const generated = await aiService.summarize(
        prompt,
        'You write corporate expense report notes. Reply with the note only.',
        `${category} expense of ${amount} MAD at ${merchant}, incurred for business travel.`,
      );
      
      setJustification(generated);
    } catch (error) {
      reportError(error, 'expense justification');
      onShowNotification?.("Could not write a justification right now. Please type one.", "error");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent, confirmed = false) => {
    e.preventDefault();
    const value = parseFloat(amount);
    if (!(value > 0) || !merchant.trim()) {
      onShowNotification?.('Enter an amount above 0 and a merchant.', 'error');
      return;
    }
    const supplierIce = normaliseIce(ice);
    if (!isValidIce(supplierIce)) {
      onShowNotification?.('The supplier ICE has 15 digits. Leave it empty if the invoice does not show it.', 'error');
      return;
    }
    if (!confirmed) {
      const hits = await invoiceApi.findDuplicateExpenses(merchant.trim(), value, date).catch(() => [] as DuplicateHit[]);
      if (hits.length) { setDupHits(hits); return; }
    }
    // Status and policy compliance are set by the database, not the browser.
    onSubmit({ amount: value, merchant: merchant.trim(), category, date, currency: 'MAD', taxAmount, receiptUrl: receiptPath, supplierIce, costCentreId: costCentreId || null });
    setReceiptPath(undefined);
    setCostCentreId('');
    setDupHits(null);
    setAiFilled(null);
    setDate(new Date().toISOString().split('T')[0]);
    setTaxAmount(0);
    setIce('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden"
        >
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-xl font-bold font-serif text-slate-900">New Expense</h2>
            <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-50 transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 border-b border-slate-100 bg-slate-50/50">
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-200 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-slate-400 hover:bg-slate-50 transition-all"
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/png,image/jpeg,image/webp"
                capture="environment"
                onChange={handleScanReceipt}
              />
              {isScanning ? (
                <>
                  <Loader2 aria-hidden="true" className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
                  <p role="status" className="text-sm font-bold text-slate-900">{bt('rcpt.reading')}</p>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 bg-white rounded-full shadow-sm flex items-center justify-center text-slate-400 mb-3">
                    <Camera aria-hidden="true" className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-900">{receiptPath ? bt('rcpt.attached') : AI_ENABLED ? bt('rcpt.ai') : bt('rcpt.attach')}</p>
                  <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                    {AI_ENABLED && <Sparkles aria-hidden="true" className="w-3 h-3 text-indigo-600" />}
                    {AI_ENABLED ? bt('rcpt.ai.then') : bt('rcpt.attach.then')}
                  </p>
                </>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {aiFilled && (
              <p role="status" className="rounded-xl bg-indigo-50 px-4 py-3 text-sm text-indigo-950">
                {bt('rcpt.readNote')}{aiFilled === 'partial' ? ` ${bt('rcpt.partial')}` : ''}
              </p>
            )}
            <div>
              <label htmlFor="expense-date" className="block text-sm font-bold text-slate-700 mb-2">{bt('rcpt.date')}</label>
              <input id="expense-date" type="date" required value={date} max={new Date().toISOString().split('T')[0]} onChange={(e) => setDate(e.target.value)}
                className="w-full min-h-[44px] px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Amount (MAD)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <DollarSign className="w-4 h-4 text-slate-400" />
                  </div>
                  <input
                    type="number"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                    placeholder="0.00"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                >
                  <option>Meals</option>
                  <option>Transport</option>
                  <option>Accommodation</option>
                  <option>Client Entertainment</option>
                  <option>Other</option>
                </select>
              </div>
            </div>

            {centres.length > 0 && (
              <div>
                <label htmlFor="expense-cost-centre" className="block text-sm font-bold text-slate-700 mb-2">{bt('exp.costCentre')}</label>
                <select id="expense-cost-centre" value={costCentreId} onChange={(e) => setCostCentreId(e.target.value)}
                  className="w-full min-h-[44px] px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep">
                  <option value="">{bt('exp.costCentre.none')}</option>
                  {centres.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.name}</option>)}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-2">Merchant</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Receipt className="w-4 h-4 text-slate-400" />
                </div>
                <input
                  type="text"
                  required
                  value={merchant}
                  onChange={(e) => setMerchant(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                  placeholder="e.g., Cafe de Paris"
                />
              </div>
            </div>

            <div>
              <label htmlFor="expense-ice" className="block text-sm font-bold text-slate-700 mb-2">
                Supplier ICE <span className="font-normal text-slate-500">(optional, 15 digits on the invoice)</span>
              </label>
              <input
                id="expense-ice"
                inputMode="numeric"
                autoComplete="off"
                value={ice}
                onChange={(e) => setIce(e.target.value)}
                aria-describedby="expense-ice-help"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all"
                placeholder="e.g., 001234567000089"
              />
              <p id="expense-ice-help" className="text-xs text-slate-500 mt-1">Needed to deduct VAT on business purchases. Hotel, meal and travel VAT is not deductible in Morocco.</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-bold text-slate-700">Business Justification</label>
                {/* MSJ-224: with the AI off this would insert canned text under an AI label (CLAUDE.md rule 6), so it is hidden. */}
                {AI_ENABLED && (
                <button
                  type="button"
                  onClick={handleGenerateJustification}
                  disabled={isGenerating || !amount || !merchant}
                  className="text-xs font-bold text-purple-600 hover:text-purple-700 flex items-center gap-1 disabled:opacity-50"
                >
                  {isGenerating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                  AI Assist
                </button>
                )}
              </div>
              <div className="relative">
                <div className="absolute top-3 left-3 pointer-events-none">
                  <FileText className="w-4 h-4 text-slate-400" />
                </div>
                <textarea
                  required
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  rows={3}
                  className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-slate-900 focus:border-transparent outline-none transition-all resize-none"
                  placeholder="Explain the business purpose of this expense..."
                />
              </div>
            </div>

            <div className="pt-4 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-3 font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors"
              >
                Cancel
              </button>
              {dupHits && (
                <div role="alert" className="w-full rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                  <p className="font-bold">{bt('exp.dup.title')}</p>
                  <ul className="list-disc ps-5">{dupHits.map((h) => <li key={h.id}>{h.supplier}, {h.amount.toFixed(2)} {h.currency}, {h.date}</li>)}</ul>
                  <button type="button" onClick={(ev) => void handleSubmit(ev, true)}
                    className="mt-2 min-h-[44px] rounded-xl bg-amber-800 px-4 font-bold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep">
                    {bt('exp.dup.save')}
                  </button>
                </div>
              )}
              <button
                type="submit"
                className="px-6 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/20"
              >
                Submit Expense
              </button>
            </div>
          </form>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
