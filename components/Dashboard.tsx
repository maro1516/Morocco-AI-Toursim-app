
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area 
} from 'recharts';
import { ANALYTICS_DATA, POPULAR_CITIES } from '../constants';
import { 
  TrendingUp, Users, Calendar, DollarSign, Heart, Package, Clock, MapPin,
  Bell, Share2, Award, MessageSquare, Zap, Gift, Globe, ShieldCheck, 
  CreditCard, Briefcase, ChevronRight, ArrowUpRight, Sparkles
} from 'lucide-react';
import { storageService } from '../services/storageService';
import { User as UserType, Booking, SavedItinerary } from '../types';
import { SmartImage } from './SmartImage';
import { aiApiService, apiCall } from '../services/apiService';
import { Badge } from './atoms/Badge';

interface DashboardProps {
  user?: UserType | null;
  onSignIn?: () => void;
  onNavigate?: (tab: any) => void;
}

const NOTIFICATIONS = [
  { id: 1, title: 'Booking Confirmed', message: 'Your Riad stay in Marrakech is confirmed!', time: '2h ago', type: 'success' },
  { id: 2, title: 'New Message', message: 'Artisan Ahmed replied to your inquiry.', time: '5h ago', type: 'info' },
  { id: 3, title: 'Loyalty Reward', message: 'You just earned 500 Atlas Points!', time: '1d ago', type: 'reward' },
];

const SOCIAL_FEED = [
  { id: 1, user: 'Elena M.', action: 'shared a photo from', target: 'Chefchaouen', time: '1h ago', image: 'https://picsum.photos/seed/blue/400/300' },
  { id: 2, user: 'Marcus K.', action: 'completed the', target: 'Atlas Trek', time: '3h ago', image: 'https://picsum.photos/seed/mountain/400/300' },
];

export const Dashboard: React.FC<DashboardProps> = ({ user: propUser, onSignIn, onNavigate }) => {
  const [currentUser, setCurrentUser] = useState<UserType | null>(propUser || null);
  const [userBookings, setUserBookings] = useState<Booking[]>([]);
  const [userItineraries, setUserItineraries] = useState<SavedItinerary[]>([]);
  const [userExpenses, setUserExpenses] = useState<any[]>([]);
  const [userCards, setUserCards] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'bookings' | 'roadmaps' | 'favorites' | 'social' | 'rewards'>('overview');
  const [language, setLanguage] = useState<'EN' | 'FR' | 'AR'>('EN');
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);
  const [dynamicInsights, setDynamicInsights] = useState<string[]>([
    "Based on your interest in Artisan Crafts, we recommend visiting the copper smiths in Fes el-Bali.",
    "Weather alert: Clear skies in the High Atlas next week. Perfect for your planned trek."
  ]);
  const [stats, setStats] = useState<any[]>([
    { label: 'Total Spend', value: '$0', change: '0%', icon: DollarSign, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Active Bookings', value: '0', change: '0', icon: Calendar, color: 'text-gold', bg: 'bg-gold/10' },
    { label: 'Compliance', value: '100%', change: '0%', icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'Loyalty Points', value: '0', change: '0', icon: Award, color: 'text-purple-600', bg: 'bg-purple-50' },
  ]);
  
  useEffect(() => {
    const user = propUser || storageService.getCurrentUser();
    setCurrentUser(user);
    if (user) {
      setUserBookings(storageService.getUserBookings(user.id));
      setUserItineraries(storageService.getUserItineraries(user.id));
      fetchStats();
      fetchUserData();
    } else {
      setUserBookings([]);
      setUserItineraries([]);
    }
  }, [propUser]);

  const fetchStats = async () => {
    try {
      const data = await aiApiService.getDashboardStats();
      setStats([
        { label: 'Total Spend', value: `$${data.totalSpend.toLocaleString()}`, change: '+12.5%', icon: DollarSign, color: 'text-blue-600', bg: 'bg-blue-50' },
        { label: 'Active Bookings', value: data.activeBookings.toString(), change: '+2', icon: Calendar, color: 'text-gold', bg: 'bg-gold/10' },
        { label: 'Compliance', value: `${data.complianceScore}%`, change: '+5.4%', icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' },
        { label: 'Loyalty Points', value: data.loyaltyPoints.toLocaleString(), change: '+500', icon: Award, color: 'text-purple-600', bg: 'bg-purple-50' },
      ]);
    } catch (error) {
      console.error("Failed to fetch stats:", error);
    }
  };

  const fetchUserData = async () => {
    try {
      const expenses = await apiCall('/expenses/');
      const cards = await apiCall('/cards/');
      setUserExpenses(expenses);
      setUserCards(cards);
    } catch (error) {
      console.error("Failed to fetch user data:", error);
    }
  };

  const handleGenerateInsights = async () => {
    setIsGeneratingInsights(true);
    try {
      const { aiService } = await import('../services/aiService');
      const prompt = `Generate 2 short, personalized travel recommendations for a user traveling to Morocco. 
      Consider they like ${currentUser?.preferences?.join(', ') || 'culture and food'}. 
      Format as a JSON array of 2 strings.`;
      
      const response = await aiService.summarizeText(
        `User Profile: ${JSON.stringify(currentUser)}`,
        prompt
      );
      
      try {
        // Try to parse if it returned JSON
        const parsed = JSON.parse(response.replace(/```json/g, '').replace(/```/g, ''));
        if (Array.isArray(parsed)) {
          setDynamicInsights(parsed);
        } else {
          setDynamicInsights([response]);
        }
      } catch (e) {
        // Fallback if not valid JSON
        setDynamicInsights(typeof response === 'string' ? response.split('\n').filter(s => s.trim().length > 0).slice(0, 2) : []);
      }
    } catch (error) {
      console.error("Failed to generate insights:", error);
    } finally {
      setIsGeneratingInsights(false);
    }
  };

  if (!currentUser) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-8 text-slate-400">
          <Users className="w-12 h-12" />
        </div>
        <h2 className="text-4xl font-serif font-bold text-slate-900 mb-4">Welcome to Your Dashboard</h2>
        <p className="text-slate-600 max-w-md mx-auto mb-10">Sign in to view your personalized travel insights, bookings, and favorite Moroccan treasures.</p>
        
        {onSignIn && (
          <button 
            onClick={onSignIn}
            className="px-8 py-4 bg-gold text-white rounded-2xl font-bold shadow-lg shadow-gold/20 hover:bg-cedar transition-all mb-12"
          >
            Sign In to Your Account
          </button>
        )}

        <div className="bg-white p-12 rounded-[40px] shadow-sm border border-slate-100 max-w-4xl mx-auto">
          <h3 className="text-2xl font-bold mb-8">Platform Overview</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {stats.map((stat, i) => (
              <div key={i} className="text-left">
                <div className={`p-3 rounded-2xl bg-slate-50 w-fit mb-4 ${stat.color}`}>
                  <stat.icon className="w-6 h-6" />
                </div>
                <div className="text-sm text-slate-500 mb-1">{stat.label}</div>
                <div className="text-2xl font-black text-slate-900">{stat.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const favoriteCities = POPULAR_CITIES.filter(city => currentUser.favorites?.includes(city.id));

  return (
    <div className="max-w-7xl mx-auto px-6 py-16">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6">
        <div>
          <h2 className="text-4xl font-serif font-bold text-slate-900 mb-2">Salam, {currentUser.name?.split(' ')[0] || 'Explorer'}!</h2>
          <p className="text-slate-600">Welcome to your personalized Morocco AI Tour dashboard.</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex bg-slate-100 p-1 rounded-xl">
            {(['EN', 'FR', 'AR'] as const).map(lang => (
              <button
                key={lang}
                onClick={() => setLanguage(lang)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${language === lang ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}
              >
                {lang}
              </button>
            ))}
          </div>
          <button className="relative p-3 bg-white border border-slate-100 rounded-2xl text-slate-400 hover:text-gold transition-all">
            <Bell className="w-5 h-5" />
            <span className="absolute top-2 right-2 w-2 h-2 bg-marrakech rounded-full border-2 border-white" />
          </button>
          <div className="flex items-center gap-3 px-4 py-2 bg-gold/10 border border-gold/20 rounded-2xl">
            <Award className="w-5 h-5 text-gold" />
            <div>
              <div className="text-[10px] font-bold text-gold uppercase tracking-widest">Atlas Points</div>
              <div className="text-sm font-black text-slate-900">2,450</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-2 p-1 bg-slate-100 rounded-2xl w-fit mb-10 overflow-x-auto no-scrollbar max-w-full">
        {(['overview', 'bookings', 'roadmaps', 'favorites', 'social', 'rewards'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-2.5 rounded-xl text-sm font-bold capitalize transition-all whitespace-nowrap ${
              activeTab === tab 
                ? 'bg-white text-slate-900 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'overview' && (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {stats.map((stat, i) => (
                <div key={i} className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100">
                  <div className={`w-10 h-10 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center mb-4`}>
                    <stat.icon className="w-5 h-5" />
                  </div>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-1">{stat.label}</p>
                  <div className="flex items-end gap-2">
                    <h4 className="text-2xl font-black text-slate-900">{stat.value}</h4>
                    <span className="text-[10px] font-bold text-emerald-600 mb-1">{stat.change}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-8">
                {/* AI Insights Card */}
                <section className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-[40px] p-8 text-white relative overflow-hidden">
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-6">
                      <div className="p-2 bg-gold/20 rounded-lg">
                        <Zap className="w-5 h-5 text-gold" />
                      </div>
                      <span className="text-xs font-bold uppercase tracking-widest text-gold">AI Travel Insights</span>
                    </div>
                    <h3 className="text-3xl font-serif font-bold mb-4">Personalized Recommendations</h3>
                    <div className="space-y-4 mb-8">
                      {dynamicInsights.map((insight, idx) => (
                        <motion.div 
                          key={idx}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.1 }}
                          className="flex items-start gap-3 p-4 bg-white/5 rounded-2xl border border-white/10"
                        >
                          <div className="w-2 h-2 rounded-full bg-gold mt-2 shrink-0" />
                          <p className="text-sm text-white/80">{insight}</p>
                        </motion.div>
                      ))}
                    </div>
                    <button 
                      onClick={handleGenerateInsights}
                      disabled={isGeneratingInsights}
                      className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-sm font-bold transition-all border border-white/20 disabled:opacity-50 flex items-center gap-2"
                    >
                      {isGeneratingInsights ? (
                        <><Sparkles className="w-4 h-4 animate-pulse" /> Generating...</>
                      ) : (
                        <><Sparkles className="w-4 h-4" /> Generate New Insights</>
                      )}
                    </button>
                  </div>
                  <div className="absolute -right-20 -bottom-20 opacity-10">
                    <Globe className="w-80 h-80" />
                  </div>
                </section>

                {/* Next Trip Card */}
                <section className="relative overflow-hidden bg-slate-900 rounded-[40px] p-8 text-white">
                  <div className="relative z-10">
                    <div className="flex items-center gap-2 mb-6">
                      <Badge variant="info">Upcoming Trip</Badge>
                      <span className="text-xs text-white/60 font-medium">Mar 15 - Mar 22, 2024</span>
                    </div>
                    <h3 className="text-4xl font-serif font-bold mb-2">Marrakech Business Summit</h3>
                    <p className="text-white/60 mb-8 max-w-md">Your stay at La Mamounia is confirmed. 3 meetings scheduled with local partners.</p>
                    
                    <div className="flex flex-wrap gap-4">
                      <button className="px-6 py-3 bg-gold text-white rounded-2xl font-bold text-sm flex items-center gap-2 hover:bg-gold/90 transition-all">
                        View Itinerary <ArrowUpRight className="w-4 h-4" />
                      </button>
                      <button className="px-6 py-3 bg-white/10 backdrop-blur-md text-white rounded-2xl font-bold text-sm hover:bg-white/20 transition-all">
                        Manage Booking
                      </button>
                    </div>
                  </div>
                  <div className="absolute top-0 right-0 w-1/2 h-full opacity-20 pointer-events-none">
                    <img src="https://picsum.photos/seed/marrakech/800/600" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-l from-transparent to-slate-900" />
                  </div>
                </section>

                {/* Recent Bookings */}
                <section className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100">
                  <div className="flex justify-between items-center mb-8">
                    <h3 className="text-xl font-bold flex items-center gap-2">
                      <Briefcase className="w-5 h-5 text-gold" />
                      Recent Bookings
                    </h3>
                    <button onClick={() => setActiveTab('bookings')} className="text-sm font-bold text-gold hover:underline">View All</button>
                  </div>
                  
                  {userBookings.length > 0 ? (
                    <div className="space-y-4">
                      {userBookings.slice(0, 3).map((booking) => (
                        <div key={booking.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl hover:bg-slate-100 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center text-2xl shadow-sm">
                              {booking.type === 'bazaar' ? '🛍️' : booking.type === 'hotel' ? '🏨' : '🐪'}
                            </div>
                            <div>
                              <h4 className="font-bold text-slate-900">{booking.itemName}</h4>
                              <p className="text-xs text-slate-500">{new Date(booking.date).toLocaleDateString()} • {booking.type}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold text-slate-900">${booking.amount}</p>
                            <Badge variant={booking.status === 'confirmed' ? 'success' : 'warning'}>
                              {booking.status}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <p className="text-slate-500 mb-4">No bookings yet. Start your adventure today!</p>
                      <button 
                        onClick={() => onNavigate?.('home')}
                        className="px-6 py-2 bg-gold text-white rounded-xl text-sm font-bold shadow-lg shadow-gold/20"
                      >
                        Explore Experiences
                      </button>
                    </div>
                  )}
                </section>
              </div>

              <div className="space-y-8">
                {/* Spend Widget */}
                <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="text-lg font-bold">Wallet Overview</h3>
                    <CreditCard className="w-5 h-5 text-slate-400" />
                  </div>
                  
                  <div className="space-y-6">
                    {userCards.slice(0, 1).map(card => (
                      <div key={card.id} className="p-4 bg-slate-900 rounded-2xl text-white">
                        <div className="flex justify-between items-start mb-4">
                          <div className="text-[10px] font-bold opacity-50 uppercase tracking-widest">Corporate Card</div>
                          <div className="text-[10px] font-bold">**** {card.last_four}</div>
                        </div>
                        <div className="text-xl font-bold mb-1">${(card.limit - card.spent).toLocaleString()}</div>
                        <div className="text-[10px] opacity-50">Available Balance</div>
                      </div>
                    ))}

                    <div className="space-y-3">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Recent Expenses</p>
                      {userExpenses.slice(0, 2).map(exp => (
                        <div key={exp.id} className="flex justify-between items-center">
                          <div className="text-sm font-medium text-slate-900 truncate max-w-[120px]">{exp.merchant}</div>
                          <div className="text-sm font-bold text-slate-900">${exp.amount}</div>
                        </div>
                      ))}
                    </div>

                    <button 
                      onClick={() => onNavigate?.('spend')}
                      className="w-full py-3 bg-slate-50 text-slate-900 rounded-xl font-bold text-xs hover:bg-slate-100 transition-all flex items-center justify-center gap-2"
                    >
                      Go to Spend Center <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Loyalty Card */}
                <div className="bg-gradient-to-br from-gold to-cedar p-8 rounded-[32px] text-white">
                  <div className="flex items-center gap-3 mb-6">
                    <Award className="w-6 h-6" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Atlas Rewards</span>
                  </div>
                  <h4 className="text-2xl font-serif font-bold mb-2">Gold Explorer</h4>
                  <p className="text-xs text-white/60 mb-6">You have 2,450 points available for redemption.</p>
                  <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden mb-2">
                    <div className="bg-white h-full w-[85%]" />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold">
                    <span>85% to Platinum</span>
                    <span>550 pts left</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

  {activeTab === 'bookings' && (
          <motion.div
            key="bookings"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100"
          >
            <h3 className="text-xl font-bold mb-8">All Bookings</h3>
            <div className="space-y-4">
              {userBookings.map((booking) => (
                <div key={booking.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center text-2xl shadow-sm">
                      {booking.type === 'bazaar' ? '🛍️' : booking.type === 'hotel' ? '🏨' : '🐪'}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">{booking.itemName}</h4>
                      <p className="text-xs text-slate-500">{new Date(booking.date).toLocaleDateString()} • {booking.type}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900">${booking.amount}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      booking.status === 'confirmed' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
                    }`}>
                      {booking.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {activeTab === 'roadmaps' && (
          <motion.div
            key="roadmaps"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-8"
          >
            {userItineraries.length > 0 ? (
              userItineraries.map((itinerary) => (
                <div key={itinerary.id} className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm hover:shadow-xl transition-all group">
                  <div className="flex justify-between items-start mb-6">
                    <div className="flex items-center gap-2">
                      <div className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest ${
                        itinerary.style === 'adventure' ? 'bg-orange-50 text-orange-600' :
                        itinerary.style === 'relaxation' ? 'bg-rose-50 text-rose-600' :
                        itinerary.style === 'business' ? 'bg-slate-900 text-white' :
                        itinerary.style === 'history' ? 'bg-amber-50 text-amber-600' :
                        itinerary.style === 'art' ? 'bg-purple-50 text-purple-600' :
                        itinerary.style === 'coastal' ? 'bg-cyan-50 text-cyan-600' :
                        itinerary.style === 'culinary' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                      }`}>
                        {itinerary.style}
                      </div>
                      {itinerary.isBusinessTrip && (
                        <div className="px-3 py-1 bg-gold/10 text-gold rounded-lg text-[10px] font-bold uppercase tracking-widest">
                          Business
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">{new Date(itinerary.createdAt).toLocaleDateString()}</span>
                  </div>
                  <h4 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-gold transition-colors">{itinerary.title}</h4>
                  <p className="text-sm text-slate-500 mb-8 line-clamp-2">{itinerary.summary}</p>
                  <div className="flex items-center justify-between pt-6 border-t border-slate-50">
                    <div className="flex items-center gap-4 text-xs font-bold text-slate-400">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        {itinerary.itinerary.length} Days
                      </div>
                      <div className="flex items-center gap-1">
                        <MapPin className="w-4 h-4" />
                        {itinerary.itinerary[0].location}
                      </div>
                    </div>
                    <button className="p-2 bg-slate-50 rounded-xl text-slate-400 hover:text-gold transition-all">
                      <Share2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full text-center py-24 bg-slate-50 rounded-[48px] border border-dashed border-slate-200">
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6 text-slate-300">
                  <Globe className="w-10 h-10" />
                </div>
                <h4 className="text-xl font-bold text-slate-900 mb-2">No Roadmaps Yet</h4>
                <p className="text-slate-500 mb-8">Generate your first AI itinerary to see it here.</p>
                <button 
                  onClick={() => onNavigate?.('planner')}
                  className="px-8 py-3 bg-gold text-white rounded-2xl font-bold shadow-lg shadow-gold/20"
                >
                  Plan a Trip
                </button>
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'favorites' && (
          <motion.div
            key="favorites"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {favoriteCities.map((city) => (
              <div key={city.id} className="group relative h-64 rounded-[32px] overflow-hidden cursor-pointer">
                <SmartImage src={city.image} alt={city.name} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-8 flex flex-col justify-end pointer-events-none">
                  <h4 className="text-2xl font-bold text-white">{city.name}</h4>
                  <p className="text-white/60 text-sm">Morocco</p>
                </div>
              </div>
            ))}
          </motion.div>
        )}

        {activeTab === 'social' && (
          <motion.div
            key="social"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-8"
          >
            <div className="lg:col-span-2 space-y-6">
              {SOCIAL_FEED.map(post => (
                <div key={post.id} className="bg-white rounded-[32px] border border-slate-100 shadow-sm overflow-hidden">
                  <div className="p-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center font-bold text-slate-500">
                        {post.user[0]}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {post.user} <span className="font-normal text-slate-500">{post.action}</span> {post.target}
                        </div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{post.time}</div>
                      </div>
                    </div>
                    <button className="p-2 text-slate-300 hover:text-gold transition-all">
                      <Share2 className="w-5 h-5" />
                    </button>
                  </div>
                  <img src={post.image} className="w-full h-80 object-cover" />
                  <div className="p-6 flex items-center gap-6">
                    <button className="flex items-center gap-2 text-slate-500 hover:text-marrakech transition-all">
                      <Heart className="w-5 h-5" /> <span className="text-xs font-bold">124</span>
                    </button>
                    <button className="flex items-center gap-2 text-slate-500 hover:text-gold transition-all">
                      <MessageSquare className="w-5 h-5" /> <span className="text-xs font-bold">12</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="space-y-6">
              <div className="bg-slate-900 rounded-[32px] p-8 text-white">
                <h3 className="text-xl font-bold mb-6">Trending Topics</h3>
                <div className="space-y-4">
                  {['#MarrakechDesign', '#AtlasTrek', '#BerberCulture', '#MoroccanFood'].map(tag => (
                    <div key={tag} className="flex justify-between items-center group cursor-pointer">
                      <span className="text-sm text-white/60 group-hover:text-gold transition-colors">{tag}</span>
                      <span className="text-[10px] font-bold text-white/20">2.4k posts</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'rewards' && (
          <motion.div
            key="rewards"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            <div className="bg-gradient-to-br from-gold to-cedar p-12 rounded-[48px] text-white relative overflow-hidden">
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-6">
                  <Award className="w-8 h-8" />
                  <span className="text-sm font-bold uppercase tracking-[0.2em]">Atlas Loyalty Program</span>
                </div>
                <h3 className="text-5xl font-serif font-bold mb-4">You're a Silver Explorer</h3>
                <p className="text-white/80 max-w-md mb-10">Only 550 points away from Gold status. Unlock free private tours and exclusive Riad upgrades.</p>
                <div className="flex gap-4">
                  <button className="px-8 py-3 bg-white text-slate-900 rounded-2xl font-bold text-sm hover:bg-slate-100 transition-all">
                    Redeem Points
                  </button>
                  <button className="px-8 py-3 bg-white/10 backdrop-blur-md text-white rounded-2xl font-bold text-sm hover:bg-white/20 transition-all">
                    View Benefits
                  </button>
                </div>
              </div>
              <div className="absolute top-1/2 right-0 -translate-y-1/2 translate-x-1/4 opacity-10">
                <Award className="w-96 h-96" />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { title: 'Free Tea Ceremony', cost: '500 pts', icon: Gift },
                { title: 'Souk Guide (2h)', cost: '1200 pts', icon: Zap },
                { title: 'Riad Upgrade', cost: '2500 pts', icon: Award },
              ].map(reward => (
                <div key={reward.title} className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm text-center group">
                  <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-6 text-gold group-hover:scale-110 transition-transform">
                    <reward.icon className="w-8 h-8" />
                  </div>
                  <h4 className="text-xl font-bold text-slate-900 mb-2">{reward.title}</h4>
                  <div className="text-sm font-black text-gold mb-8">{reward.cost}</div>
                  <button className="w-full py-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-900 hover:text-white transition-all">
                    Claim Reward
                  </button>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
