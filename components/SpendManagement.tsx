import React, { useState, useEffect, Suspense, lazy } from 'react';
import { motion } from 'framer-motion';
import { aiService } from '../services/aiService';
import type { SpendingAnalysis } from '../services/guide';
import { reportError, track } from '../services/telemetry';
import { parseExpenseCsv } from '../services/csvImport';
import { ExpenseExportDialog } from './ExpenseExportDialog';
import { 
  Wallet, 
  Receipt, 
  ShieldCheck, 
  TrendingUp, 
  Plus, 
  Filter, 
  Download, 
  Upload,
  AlertCircle,
  CheckCircle2,
  XCircle,
  CreditCard,
  PieChart as PieChartIcon,
  Sparkles,
  Building2,
  Users
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { User, Expense, TravelPolicy, VirtualCard } from '../types';
import { dataService } from '../services/dataService';
import { ExpenseInsights } from './ExpenseInsights';
import { CardsPanel } from './CardsPanel';
import { AITooltip } from './AITooltip';
import { NewExpenseModal } from './NewExpenseModal';
import { ApprovalInbox } from './ApprovalInbox';
import { useBizI18n } from '../services/i18nBusiness';

// MSJ-217: the company tools load only when their tab is opened, so the Spend screen stays light.
const BusinessHub = lazy(() => import('./business/BusinessHub').then((m) => ({ default: m.BusinessHub })));

interface SpendManagementProps {
  user: User;
  onShowNotification?: (message: string, type?: any) => void;
}

type Tab = 'overview' | 'expenses' | 'valuation' | 'vat' | 'audit' | 'cards' | 'policy' | 'tools';
const TAB_LABEL: Record<Tab, string> = {
  overview: 'Overview', expenses: 'Expenses', valuation: 'Eligibility & value', vat: 'VAT on receipts', audit: 'Audit', cards: 'Cards & balance', policy: 'Policy', tools: 'Company tools',
};
/** Audit findings are for the people who approve and control spend. */
const AUDIT_ROLES = ['admin', 'finance_manager', 'travel_manager'];

export const SpendManagement: React.FC<SpendManagementProps> = ({ user, onShowNotification }) => {
  const { t: bt } = useBizI18n();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [policy, setPolicy] = useState<TravelPolicy | null>(null);
  const [cards, setCards] = useState<VirtualCard[]>([]);
  const [aiInsights, setAiInsights] = useState<SpendingAnalysis | null>(null);
  const [aiNotice, setAiNotice] = useState<string | undefined>();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [isNewExpenseModalOpen, setIsNewExpenseModalOpen] = useState(false);
  const [cardBusy, setCardBusy] = useState<string | null>(null);

  const toggleCard = async (card: VirtualCard) => {
    setCardBusy(card.id);
    try {
      const next = card.status === 'active' ? 'frozen' : 'active';
      const saved = await dataService.setCardStatus(card.id, next);
      setCards((cs) => cs.map((c) => (c.id === saved.id ? saved : c)));
      onShowNotification?.(next === 'frozen' ? `Card •••• ${card.lastFour} frozen.` : `Card •••• ${card.lastFour} unfrozen.`, 'success');
    } catch (e) {
      reportError(e, 'card status');
      onShowNotification?.(e instanceof Error ? e.message : 'The card could not be updated.', 'error');
    } finally {
      setCardBusy(null);
    }
  };

  useEffect(() => {
    if (!user || user.id === 'guest') return;

    const unsubscribeExpenses = dataService.subscribeToUserExpenses(user.id, setExpenses);
    const unsubscribeCards = dataService.subscribeToUserCards(user.id, setCards);
    dataService.getTravelPolicy(user.companyId).then(setPolicy).catch((e) => {
      reportError(e, 'travel policy');
      onShowNotification?.(bt('spend.policy.loadError'), 'error');
    });

    return () => {
      unsubscribeExpenses();
      unsubscribeCards();
    };
  }, [user]);

  const runAiAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const { data, notice } = await aiService.analyzeSpending(expenses, user.role, policy);
      setAiInsights(data);
      setAiNotice(notice);
    } catch (error) {
      reportError(error, 'spending analysis');
      setAiNotice('The analysis could not be run right now. Please try again in a moment.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const [importing, setImporting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  /** MSJ-77: one claim per valid row; the database sets status and compliance as for any claim. */
  const importCsv = async (file: File) => {
    if (!user || user.id === 'guest') { onShowNotification?.(bt('spend.import.signIn'), 'error'); return; }
    if (file.size > 1_000_000) { onShowNotification?.(bt('spend.import.tooLarge'), 'error'); return; }
    const { rows, errors } = parseExpenseCsv(await file.text());
    if (!rows.length) { onShowNotification?.(errors[0] ?? 'No valid rows found.', 'error'); return; }
    setImporting(true);
    let saved = 0;
    const failed: string[] = [...errors];
    for (const r of rows) {
      try {
        await dataService.addExpense({ ...r, taxAmount: 0 });
        saved++;
      } catch (err) {
        failed.push(err instanceof Error ? err.message : String(err));
        if (saved === 0) break; // same error for every row (e.g. demo profile): stop early
      }
    }
    setImporting(false);
    if (saved) track('expense_submitted', { receipt: false, imported: saved });
    onShowNotification?.(
      `${saved} of ${rows.length} expense${rows.length === 1 ? '' : 's'} imported${failed.length ? `. ${failed.length} problem${failed.length === 1 ? '' : 's'}: ${failed[0]}` : '.'}`,
      saved && !failed.length ? 'success' : saved ? 'info' : 'error',
    );
  };

  const complianceScore = expenses.length > 0 
    ? Math.round((expenses.filter(e => e.isCompliant).length / expenses.length) * 100)
    : 0;

  const displayComplianceScore = complianceScore;

  const COLORS = ['#E11D48', '#F59E0B', '#10B981', '#6366F1', '#8B5CF6'];

  const categoryData = expenses.reduce((acc: any[], exp) => {
    const existing = acc.find(a => a.name === exp.category);
    if (existing) {
      existing.value += exp.amount;
    } else {
      acc.push({ name: exp.category, value: exp.amount });
    }
    return acc;
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 lg:p-12">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
          <div>
            <h1 className="text-4xl font-bold font-serif text-slate-900 mb-2">{bt('spend.title')}</h1>
            <p className="text-slate-500 flex items-center gap-2">
              {user.role === 'finance_manager' ? (
                <><Building2 className="w-4 h-4" /> {bt('spend.subtitle.corporate')}</>
              ) : user.role === 'travel_manager' ? (
                <><Users className="w-4 h-4" /> {bt('spend.subtitle.team')}</>
              ) : (
                <><Wallet className="w-4 h-4" /> {bt('spend.subtitle.personal')}</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className={`flex cursor-pointer items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold hover:bg-slate-50 transition-all focus-within:ring-2 focus-within:ring-gold ${importing ? 'opacity-60 pointer-events-none' : ''}`}>
              <Upload className="w-5 h-5" aria-hidden="true" />
              {importing ? 'Importing…' : 'Import CSV'}
              <input type="file" accept=".csv,text/csv" className="sr-only"
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importCsv(f); }} />
            </label>
            <button 
              onClick={() => (expenses.length ? setExportOpen(true) : onShowNotification?.(bt('spend.export.empty'), 'error'))}
              className="flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold hover:bg-slate-50 transition-all"
            >
              <Download className="w-5 h-5" />
              Export
            </button>
            <button 
              onClick={runAiAnalysis}
              disabled={isAnalyzing}
              className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-50"
            >
              {isAnalyzing ? (
                <Sparkles className="w-5 h-5 animate-pulse" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
              AI Insights
            </button>
            <button 
              onClick={() => setIsNewExpenseModalOpen(true)}
              className="flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold hover:bg-slate-50 transition-all"
            >
              <Plus className="w-5 h-5" />
              {bt('spend.newExpense')}
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <div className="w-12 h-12 bg-red-50 rounded-2xl flex items-center justify-center text-red-600 mb-4">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div className="text-slate-500 text-sm font-medium mb-1">
              <AITooltip topic={bt('spend.totalSpent')} context="Corporate travel expenses">
                {bt('spend.totalSpent')}
              </AITooltip>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">
              {expenses.reduce((sum, e) => sum + e.amount, 0).toLocaleString()} MAD
            </h3>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-700 mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="text-slate-500 text-sm font-medium mb-1">
              <AITooltip topic={bt('spend.pending')} context="Expense reports waiting for manager review">
                {bt('spend.pending')}
              </AITooltip>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">
              {expenses.filter(e => e.status === 'pending').length} Expenses
            </h3>
            <p className="text-slate-500 text-xs mt-2">{bt('spend.pending.hint')}</p>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-700 mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="text-slate-500 text-sm font-medium mb-1">
              <AITooltip topic={bt('spend.compliance')} context="Percentage of expenses that strictly follow the corporate travel policy">
                {bt('spend.compliance')}
              </AITooltip>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">
              {displayComplianceScore}%
            </h3>
            <div className="w-full bg-slate-100 h-1.5 rounded-full mt-3 overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${displayComplianceScore}%` }}
                className={`h-full ${displayComplianceScore > 80 ? 'bg-emerald-500' : displayComplianceScore > 50 ? 'bg-amber-500' : 'bg-red-500'}`}
              />
            </div>
            <p className="text-slate-500 text-xs mt-2">
              {expenses.filter(e => e.isCompliant).length} of {expenses.length} compliant
            </p>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 mb-4">
              <CreditCard className="w-6 h-6" />
            </div>
            <div className="text-slate-500 text-sm font-medium mb-1">
              <AITooltip topic={bt('spend.cards')} context="Active single-use or multi-use digital cards issued for specific travel expenses">
                {bt('spend.cards')}
              </AITooltip>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">
              {cards.filter(c => c.status === 'active').length} Active
            </h3>
            <p className="text-slate-500 text-xs mt-2">Total limit: 15,000 MAD</p>
          </div>
        </div>

        {/* AI Insights Panel */}
        {aiInsights && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-12 bg-indigo-900 rounded-[32px] p-8 md:p-12 text-white relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-12 opacity-10">
              <Sparkles className="w-64 h-64" />
            </div>
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h2 className="text-2xl font-bold font-serif">{bt('spend.aiInsights')}</h2>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                  <h4 className="font-bold mb-3 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" /> Summary
                  </h4>
                  <p className="text-indigo-100 text-sm leading-relaxed">
                    {aiInsights.summary}
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                  <h4 className="font-bold mb-3 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> {bt('spend.policyWarnings')}
                  </h4>
                  <p className="text-indigo-100 text-sm leading-relaxed">
                    {aiInsights.violations?.length ? aiInsights.violations.join(' ') : 'No policy issues found.'}
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                  <h4 className="font-bold mb-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Recommendations
                  </h4>
                  <p className="text-indigo-100 text-sm leading-relaxed">
                    {aiInsights.suggestions?.join(' ')}
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 lg:col-span-3">
                  <h4 className="font-bold mb-3 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" /> Recoverable VAT (estimate)
                  </h4>
                  <p className="text-indigo-100 text-sm leading-relaxed">
                    {Number(aiInsights.vatEstimate || 0).toLocaleString()} MAD
                    {aiNotice && <span className="block mt-2 text-xs italic text-indigo-200">{aiNotice}</span>}
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Approvals waiting for this person (MSJ-218); renders nothing when there is nothing to decide */}
        <ApprovalInbox user={user} onShowNotification={onShowNotification} />

        {/* Main Content Tabs */}
        <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
          <div className="flex border-b border-slate-100 overflow-x-auto">
            {(Object.keys(TAB_LABEL) as Tab[]).filter((tab) => tab !== 'audit' || AUDIT_ROLES.includes(user.role)).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-8 py-6 font-bold text-sm uppercase tracking-widest transition-all relative whitespace-nowrap ${
                  activeTab === tab ? 'text-red-600' : 'text-slate-500 hover:text-slate-600'
                }`}
              >
                {tab === 'tools' ? bt('hub.title') : TAB_LABEL[tab]}
                {activeTab === tab && (
                  <motion.div 
                    layoutId="activeTab"
                    className="absolute bottom-0 left-0 right-0 h-1 bg-red-600"
                  />
                )}
              </button>
            ))}
          </div>

          <div className="p-8">
            {activeTab === 'overview' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
                <div>
                  <h4 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-red-600" /> {bt('spend.trends')}
                  </h4>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={expenses}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                        <Tooltip 
                          contentStyle={{borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                        />
                        <Bar dataKey="amount" fill="#E11D48" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div>
                  <h4 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
                    <PieChartIcon className="w-5 h-5 text-indigo-600" /> {bt('spend.categories')}
                  </h4>
                  <div className="h-[300px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {categoryData.map((entry: any, index: number) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'expenses' && (
              <div tabIndex={0} className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left border-b border-slate-100">
                      <th className="pb-4 font-bold text-slate-500 text-xs uppercase tracking-widest">Merchant</th>
                      <th className="pb-4 font-bold text-slate-500 text-xs uppercase tracking-widest">Category</th>
                      <th className="pb-4 font-bold text-slate-500 text-xs uppercase tracking-widest">Date</th>
                      <th className="pb-4 font-bold text-slate-500 text-xs uppercase tracking-widest">Amount</th>
                      <th className="pb-4 font-bold text-slate-500 text-xs uppercase tracking-widest">Status</th>
                      <th className="pb-4 font-bold text-slate-500 text-xs uppercase tracking-widest">Compliance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {expenses.map((expense) => (
                      <tr key={expense.id} className="group hover:bg-slate-50/50 transition-all">
                        <td className="py-6">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-500">
                              <Receipt className="w-5 h-5" />
                            </div>
                            <span className="font-bold text-slate-900">{expense.merchant}</span>
                          </div>
                        </td>
                        <td className="py-6 text-slate-500">{expense.category}</td>
                        <td className="py-6 text-slate-500">{expense.date}</td>
                        <td className="py-6 font-bold text-slate-900">{expense.amount} {expense.currency}</td>
                        <td className="py-6">
                          <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                            expense.status === 'approved' ? 'bg-emerald-50 text-emerald-700' :
                            expense.status === 'rejected' ? 'bg-red-50 text-red-600' :
                            'bg-amber-50 text-amber-700'
                          }`}>
                            {expense.status}
                          </span>
                        </td>
                        <td className="py-6">
                          {expense.isCompliant ? (
                            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                          ) : (
                            <XCircle className="w-5 h-5 text-red-500" />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'cards' && (
              <CardsPanel cards={cards} onToggle={toggleCard} busyId={cardBusy} />
            )}

            {activeTab === 'policy' && policy && (
              <div className="max-w-2xl">
                <h4 className="text-lg font-bold text-slate-900 mb-8">{bt('spend.policy.title')}</h4>
                <div className="space-y-8">
                  <div className="flex items-center justify-between p-6 bg-slate-50 rounded-2xl">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                        <Building2 className="w-5 h-5 text-slate-500" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{bt('spend.policy.maxHotel')}</p>
                        <p className="text-xs text-slate-500">{bt('spend.policy.perNight')}</p>
                      </div>
                    </div>
                    <span className="font-bold text-slate-900">{policy.maxHotelPricePerNight} MAD</span>
                  </div>
                  <div className="flex items-center justify-between p-6 bg-slate-50 rounded-2xl">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                        <TrendingUp className="w-5 h-5 text-slate-500" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">{bt('spend.policy.maxFlight')}</p>
                        <p className="text-xs text-slate-500">{bt('spend.policy.economy')}</p>
                      </div>
                    </div>
                    <span className="font-bold text-slate-900">{policy.maxFlightPrice} MAD</span>
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 mb-4">{bt('spend.policy.categories')}</p>
                    <div className="flex flex-wrap gap-3">
                      {policy.allowedCategories.map((cat) => (
                        <span key={cat} className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-600">
                          {cat}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'tools' && (
              <Suspense fallback={<p role="status" className="text-slate-600">{bt('common.loading')}</p>}>
                <BusinessHub user={user} />
              </Suspense>
            )}

            {(activeTab === 'valuation' || activeTab === 'vat' || activeTab === 'audit') && (
              <ExpenseInsights view={activeTab} expenses={expenses} policy={policy} />
            )}
          </div>
        </div>
      </div>

      <ExpenseExportDialog open={exportOpen} onClose={() => setExportOpen(false)} expenses={expenses} owner={user?.name || 'Expenses'} onNotify={onShowNotification} />

      <NewExpenseModal 
        isOpen={isNewExpenseModalOpen}
        onClose={() => setIsNewExpenseModalOpen(false)}
        onShowNotification={onShowNotification}
        onSubmit={async (expense) => {
          try {
            await dataService.addExpense(expense); // the realtime subscription refreshes the list
            track('expense_submitted', { receipt: Boolean(expense.receiptUrl) });
            onShowNotification?.(bt('spend.submitted'), 'success');
          } catch (err) {
            onShowNotification?.(err instanceof Error ? err.message : 'Could not save the expense.', 'error');
          }
        }}
      />
    </div>
  );
};
