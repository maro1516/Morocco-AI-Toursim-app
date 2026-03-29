import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { aiService } from '../services/aiService';
import { 
  Wallet, 
  Receipt, 
  ShieldCheck, 
  TrendingUp, 
  Plus, 
  Filter, 
  Download, 
  AlertCircle,
  CheckCircle2,
  XCircle,
  CreditCard,
  PieChart as PieChartIcon,
  Sparkles,
  ArrowUpRight,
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
import { MOCK_EXPENSES, MOCK_CARDS, MOCK_POLICY } from '../services/mockDataService';
import { SojournPay } from './fintech/SojournPay';
import { AITooltip } from './AITooltip';
import { NewExpenseModal } from './NewExpenseModal';

interface SpendManagementProps {
  user: User;
  onShowNotification?: (message: string, type?: any) => void;
}

export const SpendManagement: React.FC<SpendManagementProps> = ({ user, onShowNotification }) => {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [policy, setPolicy] = useState<TravelPolicy | null>(null);
  const [cards, setCards] = useState<VirtualCard[]>([]);
  const [aiInsights, setAiInsights] = useState<any>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'expenses' | 'cards' | 'policy' | 'sojourn_pay'>('overview');
  const [isNewExpenseModalOpen, setIsNewExpenseModalOpen] = useState(false);

  useEffect(() => {
    if (!user || user.id === 'guest') return;

    // Subscribe to real-time expenses
    const unsubscribeExpenses = dataService.subscribeToUserExpenses(user.id, (data) => {
      if (data.length > 0) {
        setExpenses(data);
      } else {
        // Fallback to mock data if no real data exists yet
        setExpenses(MOCK_EXPENSES.map(e => ({ ...e, userId: user.id })));
      }
    });

    // Subscribe to real-time cards
    const unsubscribeCards = dataService.subscribeToUserCards(user.id, (data) => {
      if (data.length > 0) {
        setCards(data);
      } else {
        setCards(MOCK_CARDS.map(c => ({ ...c, userId: user.id })));
      }
    });

    // Fetch policy
    const fetchPolicy = async () => {
      const policyData = await dataService.getTravelPolicy(user.companyId || 'default');
      if (policyData) {
        setPolicy(policyData);
      } else {
        setPolicy(MOCK_POLICY);
      }
    };

    fetchPolicy();

    return () => {
      unsubscribeExpenses();
      unsubscribeCards();
    };
  }, [user]);

  const runAiAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const data = await aiService.analyzeSpending(expenses, user.role, policy);
      setAiInsights(data);
    } catch (error) {
      console.error('AI Analysis failed:', error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const exportToCSV = () => {
    if (expenses.length === 0) {
      onShowNotification?.('No expenses to export', 'error');
      return;
    }
    
    const headers = ['Merchant', 'Category', 'Date', 'Amount', 'Currency', 'Status', 'Compliant'];
    const rows = expenses.map(e => [
      `"${e.merchant}"`,
      `"${e.category}"`,
      e.date,
      e.amount,
      e.currency,
      e.status,
      e.isCompliant ? 'Yes' : 'No'
    ]);
    
    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `morocco_sojourn_expenses_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onShowNotification?.('Expenses exported to CSV successfully', 'success');
  };

  const complianceScore = expenses.length > 0 
    ? Math.round((expenses.filter(e => e.isCompliant).length / expenses.length) * 100)
    : 0;

  const displayComplianceScore = aiInsights?.complianceScore || aiInsights?.budgetAdherenceScore || complianceScore;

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
            <h1 className="text-4xl font-bold font-serif text-slate-900 mb-2">Spend Management</h1>
            <p className="text-slate-500 flex items-center gap-2">
              {user.role === 'finance_manager' ? (
                <><Building2 className="w-4 h-4" /> Corporate Financial Overview</>
              ) : user.role === 'travel_manager' ? (
                <><Users className="w-4 h-4" /> Team Travel Compliance</>
              ) : (
                <><Wallet className="w-4 h-4" /> Personal Travel Budget</>
              )}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={exportToCSV}
              className="flex items-center gap-2 px-6 py-3 bg-white border border-slate-200 text-slate-700 rounded-2xl font-bold hover:bg-slate-50 transition-all"
            >
              <Download className="w-5 h-5" />
              Export CSV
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
              New Expense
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
              <AITooltip topic="Total Spent" context="Corporate travel expenses">
                Total Spent
              </AITooltip>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">
              {expenses.reduce((sum, e) => sum + e.amount, 0).toLocaleString()} MAD
            </h3>
            <p className="text-emerald-600 text-xs font-bold mt-2 flex items-center gap-1">
              <ArrowUpRight className="w-3 h-3" /> +12% from last month
            </p>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <div className="w-12 h-12 bg-amber-50 rounded-2xl flex items-center justify-center text-amber-600 mb-4">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="text-slate-500 text-sm font-medium mb-1">
              <AITooltip topic="Pending Approval" context="Expense reports waiting for manager review">
                Pending Approval
              </AITooltip>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">
              {expenses.filter(e => e.status === 'pending').length} Expenses
            </h3>
            <p className="text-slate-400 text-xs mt-2">Requires immediate attention</p>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600 mb-4">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="text-slate-500 text-sm font-medium mb-1">
              <AITooltip topic="Compliance Rate" context="Percentage of expenses that strictly follow the corporate travel policy">
                Compliance Rate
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
            <p className="text-slate-400 text-xs mt-2">
              {expenses.filter(e => e.isCompliant).length} of {expenses.length} compliant
            </p>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600 mb-4">
              <CreditCard className="w-6 h-6" />
            </div>
            <div className="text-slate-500 text-sm font-medium mb-1">
              <AITooltip topic="Virtual Cards" context="Active single-use or multi-use digital cards issued for specific travel expenses">
                Virtual Cards
              </AITooltip>
            </div>
            <h3 className="text-2xl font-bold text-slate-900">
              {cards.filter(c => c.status === 'active').length} Active
            </h3>
            <p className="text-slate-400 text-xs mt-2">Total limit: 15,000 MAD</p>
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
                <h2 className="text-2xl font-bold font-serif">AI Spending Insights</h2>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                  <h4 className="font-bold mb-3 flex items-center gap-2">
                    <TrendingUp className="w-4 h-4" /> Summary
                  </h4>
                  <p className="text-indigo-100 text-sm leading-relaxed">
                    {aiInsights.summary || "Your spending is currently 15% under budget for the Marrakech trip. Most expenses are concentrated in high-end dining."}
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                  <h4 className="font-bold mb-3 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> Policy Warnings
                  </h4>
                  <p className="text-indigo-100 text-sm leading-relaxed">
                    {aiInsights.warnings || "One hotel booking at La Mamounia exceeds the 1,500 MAD nightly limit set in the company policy."}
                  </p>
                </div>
                <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10">
                  <h4 className="font-bold mb-3 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" /> Recommendations
                  </h4>
                  <p className="text-indigo-100 text-sm leading-relaxed">
                    {aiInsights.recommendations || "Switch to corporate rates at Riad Selouane to save an additional 10% on future stays."}
                  </p>
                </div>
                {aiInsights.complianceBreakdown && (
                  <div className="bg-white/10 backdrop-blur-md p-6 rounded-2xl border border-white/10 lg:col-span-3">
                    <h4 className="font-bold mb-3 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4" /> Compliance Breakdown
                    </h4>
                    <p className="text-indigo-100 text-sm leading-relaxed">
                      {aiInsights.complianceBreakdown}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Main Content Tabs */}
        <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
          <div className="flex border-b border-slate-100 overflow-x-auto">
            {(['overview', 'expenses', 'cards', 'policy', 'sojourn_pay'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-8 py-6 font-bold text-sm uppercase tracking-widest transition-all relative whitespace-nowrap ${
                  activeTab === tab ? 'text-red-600' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {tab.replace('_', ' ')}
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
                    <TrendingUp className="w-5 h-5 text-red-600" /> Spending Trends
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
                    <PieChartIcon className="w-5 h-5 text-indigo-600" /> Category Breakdown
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
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left border-b border-slate-100">
                      <th className="pb-4 font-bold text-slate-400 text-xs uppercase tracking-widest">Merchant</th>
                      <th className="pb-4 font-bold text-slate-400 text-xs uppercase tracking-widest">Category</th>
                      <th className="pb-4 font-bold text-slate-400 text-xs uppercase tracking-widest">Date</th>
                      <th className="pb-4 font-bold text-slate-400 text-xs uppercase tracking-widest">Amount</th>
                      <th className="pb-4 font-bold text-slate-400 text-xs uppercase tracking-widest">Status</th>
                      <th className="pb-4 font-bold text-slate-400 text-xs uppercase tracking-widest">Compliance</th>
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
                            expense.status === 'approved' ? 'bg-emerald-50 text-emerald-600' :
                            expense.status === 'rejected' ? 'bg-red-50 text-red-600' :
                            'bg-amber-50 text-amber-600'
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
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {cards.map((card) => (
                  <div key={card.id} className="relative group">
                    <div className={`p-8 rounded-[32px] text-white h-56 flex flex-col justify-between shadow-xl transition-all group-hover:scale-[1.02] ${
                      card.status === 'active' ? 'bg-gradient-to-br from-slate-900 to-slate-800' : 'bg-slate-200 grayscale'
                    }`}>
                      <div className="flex justify-between items-start">
                        <CreditCard className="w-8 h-8 opacity-50" />
                        <span className={`text-[10px] uppercase tracking-widest font-bold px-2 py-1 rounded-full ${
                          card.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-400/20 text-slate-500'
                        }`}>
                          {card.status}
                        </span>
                      </div>
                      <div>
                        <p className="text-2xl font-mono tracking-widest mb-2">•••• •••• •••• {card.lastFour}</p>
                        <div className="flex justify-between items-end">
                          <div>
                            <p className="text-[10px] uppercase opacity-50 mb-1">Expires</p>
                            <p className="font-bold">{card.expiry}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[10px] uppercase opacity-50 mb-1">Spent</p>
                            <p className="font-bold">{card.spent} / {card.limit} MAD</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <button className="h-56 border-2 border-dashed border-slate-200 rounded-[32px] flex flex-col items-center justify-center gap-4 text-slate-400 hover:border-red-600 hover:text-red-600 transition-all">
                  <Plus className="w-8 h-8" />
                  <span className="font-bold">Issue New Card</span>
                </button>
              </div>
            )}

            {activeTab === 'policy' && policy && (
              <div className="max-w-2xl">
                <h4 className="text-lg font-bold text-slate-900 mb-8">Corporate Travel Policy</h4>
                <div className="space-y-8">
                  <div className="flex items-center justify-between p-6 bg-slate-50 rounded-2xl">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                        <Building2 className="w-5 h-5 text-slate-400" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">Max Hotel Price</p>
                        <p className="text-xs text-slate-500">Per night limit</p>
                      </div>
                    </div>
                    <span className="font-bold text-slate-900">{policy.maxHotelPricePerNight} MAD</span>
                  </div>
                  <div className="flex items-center justify-between p-6 bg-slate-50 rounded-2xl">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm">
                        <TrendingUp className="w-5 h-5 text-slate-400" />
                      </div>
                      <div>
                        <p className="font-bold text-slate-900">Max Flight Price</p>
                        <p className="text-xs text-slate-500">Economy class standard</p>
                      </div>
                    </div>
                    <span className="font-bold text-slate-900">{policy.maxFlightPrice} MAD</span>
                  </div>
                  <div>
                    <p className="font-bold text-slate-900 mb-4">Allowed Categories</p>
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

            {activeTab === 'sojourn_pay' && (
              <SojournPay />
            )}
          </div>
        </div>
      </div>

      <NewExpenseModal 
        isOpen={isNewExpenseModalOpen}
        onClose={() => setIsNewExpenseModalOpen(false)}
        onShowNotification={onShowNotification}
        onSubmit={(expense) => {
          // In a real app, we would save this to Supabase
          // dataService.addExpense(user.id, expense)
          setExpenses(prev => [{...expense, id: Date.now().toString(), userId: user.id}, ...prev]);
        }}
      />
    </div>
  );
};
