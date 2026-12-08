
import { citySlug } from '../services/slug';
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useCities } from '../services/cityService';
import { 
  TrendingUp, Users, Calendar, DollarSign, Heart, Package, Clock, MapPin,
  Bell, Award, MessageSquare, Zap, Gift, Globe, ShieldCheck, 
  CreditCard, Briefcase, ChevronRight, ArrowUpRight, Sparkles
} from 'lucide-react';
import BookingTypeIcon from './atoms/BookingTypeIcon';
import { dataService } from '../services/dataService';
import { canOpen } from '../services/navigation';
import { reportError } from '../services/telemetry';
import { aiService } from '../services/aiService';
import { User as UserType, Booking, SavedItinerary, Expense, VirtualCard } from '../types';
import { SmartImage } from './SmartImage';
import { Badge } from './atoms/Badge';
import { AccountData } from './AccountData';
import { SavedTripModal } from './SavedTripModal';
import { ConfirmModal } from './atoms/ConfirmModal';
import { PHOTOS } from '../data/photos';

interface DashboardProps {
  user?: UserType | null;
  onSignIn?: () => void;
  onNavigate?: (tab: any) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ user: propUser, onSignIn, onNavigate }) => {
  const currentUser = propUser ?? null;
  const cities = useCities();
  const [userBookings, setUserBookings] = useState<Booking[]>([]);
  const [userItineraries, setUserItineraries] = useState<SavedItinerary[]>([]);
  const [userExpenses, setUserExpenses] = useState<Expense[]>([]);
  const [userCards, setUserCards] = useState<VirtualCard[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'bookings' | 'roadmaps' | 'favorites'>('overview');
  const [isGeneratingInsights, setIsGeneratingInsights] = useState(false);
  const [dynamicInsights, setDynamicInsights] = useState<string[]>([]);
  const [openTrip, setOpenTrip] = useState<SavedItinerary | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [cancelError, setCancelError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;
    Promise.allSettled([
      dataService.getBookings(), dataService.getItineraries(), dataService.getExpenses(), dataService.getCards(),
    ]).then(([b, i, e, c]) => {
      if (cancelled) return;
      if (b.status === 'fulfilled') setUserBookings(b.value.filter((x) => x.userId === currentUser.id));
      if (i.status === 'fulfilled') setUserItineraries(i.value.filter((x) => x.userId === currentUser.id));
      if (e.status === 'fulfilled') setUserExpenses(e.value.filter((x) => x.userId === currentUser.id));
      if (c.status === 'fulfilled') setUserCards(c.value.filter((x) => x.userId === currentUser.id));
      const failed = [b, i, e, c].filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
      failed.forEach((r) => reportError(r.reason, 'dashboard data'));
      setLoadFailed(failed.length > 0);
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser?.id, reloadKey]);

  const totalSpend = userExpenses.reduce((s, x) => s + x.amount, 0);
  const activeBookings = userBookings.filter((b) => b.status !== 'cancelled' && new Date(b.date) >= new Date()).length;
  const compliance = userExpenses.length
    ? Math.round((userExpenses.filter((x) => x.isCompliant).length / userExpenses.length) * 100)
    : 100;
  const nextBooking = userBookings
    .filter((b) => b.status !== 'cancelled' && new Date(b.date) >= new Date())
    .sort((a, b) => +new Date(a.date) - +new Date(b.date))[0];
  const latestTrip = userItineraries[0];
  // Spend figures and the wallet are company tools: travellers never see them (MSJ-157).
  const business = canOpen('spend', currentUser?.role, true);
  const stats = [
    ...(business ? [{ label: 'Total Spend', value: `${totalSpend.toLocaleString()} MAD`, change: '', icon: DollarSign, color: 'text-blue-600', bg: 'bg-blue-50' }] : []),
    { label: 'Active Bookings', value: String(activeBookings), change: '', icon: Calendar, color: 'text-gold-deep', bg: 'bg-gold/10' },
    ...(business
      ? [{ label: 'Compliance', value: `${compliance}%`, change: '', icon: ShieldCheck, color: 'text-emerald-600', bg: 'bg-emerald-50' }]
      : [{ label: 'Favourite places', value: String(currentUser?.favorites?.length ?? 0), change: '', icon: Heart, color: 'text-rose-600', bg: 'bg-rose-50' }]),
    { label: 'Saved Trips', value: String(userItineraries.length), change: '', icon: Award, color: 'text-purple-600', bg: 'bg-purple-50' },
  ];

  const handleGenerateInsights = async () => {
    if (!currentUser) return;
    setIsGeneratingInsights(true);
    try {
      const favourites = cities.filter((c) => currentUser.favorites?.includes(c.id)).map((c) => c.name);
      const trips = userItineraries.slice(0, 3).map((i) => i.title);
      const fallbackCity = cities.find((c) => !favourites.includes(c.name)) ?? cities[0];
      const text = await aiService.summarize(
        `Favourite places: ${favourites.join(', ') || 'none yet'}. Saved trips: ${trips.join('; ') || 'none yet'}.`,
        'Give exactly 2 short personalised Morocco travel recommendations for this traveller, one per line, no numbering.',
        `Explore ${fallbackCity.name}: ${fallbackCity.highlights.slice(0, 2).join(' and ')}.\nSpring and autumn are the most comfortable seasons to travel across Morocco.`,
      );
      setDynamicInsights(text.split('\n').map((s) => s.replace(/^[-*\d.\s]+/, '').trim()).filter(Boolean).slice(0, 2));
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
          <div className={`grid grid-cols-1 md:grid-cols-2 ${stats.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"} gap-6`}>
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

  const favoriteCities = cities.filter(city => currentUser.favorites?.includes(city.id));

  return (
    <div className="max-w-7xl mx-auto px-6 py-16">
      {loadFailed && (
        <div role="alert" className="mb-8 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
          <span>Some of your trips or bookings could not be loaded. Check your connection and try again.</span>
          <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="rounded-xl bg-amber-900 px-4 py-2 font-bold text-white hover:bg-amber-800">
            Try again
          </button>
        </div>
      )}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-12 gap-6">
        <div>
          <h2 className="text-4xl font-serif font-bold text-slate-900 mb-2">Salam, {currentUser.name?.split(' ')[0] || 'Explorer'}!</h2>
          <p className="text-slate-600">Welcome to your personalized Morocco AI Tour dashboard.</p>
        </div>
      </div>

      <div className="flex gap-2 p-1 bg-slate-100 rounded-2xl w-fit mb-10 overflow-x-auto no-scrollbar max-w-full">
        {(['overview', 'bookings', 'roadmaps', 'favorites'] as const).map((tab) => (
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
            <div className={`grid grid-cols-1 md:grid-cols-2 ${stats.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"} gap-6`}>
              {stats.map((stat, i) => (
                <div key={i} className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100">
                  <div className={`w-10 h-10 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center mb-4`}>
                    <stat.icon className="w-5 h-5" />
                  </div>
                  <p className="text-slate-500 text-xs font-bold uppercase tracking-widest mb-1">{stat.label}</p>
                  <div className="flex items-end gap-2">
                    <h4 className="text-2xl font-black text-slate-900">{stat.value}</h4>
                    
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

                {/* Next trip: the nearest upcoming booking, else the latest saved trip */}
                <section className="relative overflow-hidden bg-slate-900 rounded-[40px] p-8 text-white">
                  <div className="relative z-10">
                    {nextBooking ? (
                      <>
                        <div className="flex items-center gap-2 mb-6">
                          <Badge variant="info">Upcoming</Badge>
                          <span className="text-xs text-white/60 font-medium">{new Date(nextBooking.date).toLocaleDateString()}</span>
                        </div>
                        <h3 className="text-3xl sm:text-4xl font-serif font-bold mb-2">{nextBooking.itemName}</h3>
                        <p className="text-white/60 mb-8 max-w-md">Status: {nextBooking.status}. The provider confirms availability and how to pay.</p>
                        <button onClick={() => setActiveTab('bookings')} className="px-6 py-3 bg-gold text-white rounded-2xl font-bold text-sm flex items-center gap-2 hover:bg-gold/90 transition-all">
                          My bookings <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : latestTrip ? (
                      <>
                        <div className="flex items-center gap-2 mb-6">
                          <Badge variant="info">Latest saved trip</Badge>
                          <span className="text-xs text-white/60 font-medium">{latestTrip.itinerary.length} days</span>
                        </div>
                        <h3 className="text-3xl sm:text-4xl font-serif font-bold mb-2">{latestTrip.title}</h3>
                        <p className="text-white/60 mb-8 max-w-md line-clamp-2">{latestTrip.summary}</p>
                        <button onClick={() => setOpenTrip(latestTrip)} className="px-6 py-3 bg-gold text-white rounded-2xl font-bold text-sm flex items-center gap-2 hover:bg-gold/90 transition-all">
                          View itinerary <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        <h3 className="text-3xl font-serif font-bold mb-2">No trip planned yet</h3>
                        <p className="text-white/60 mb-8 max-w-md">Tell the planner how many days you have and what you like. It builds a day-by-day plan you can save here.</p>
                        <button onClick={() => onNavigate?.('planner')} className="px-6 py-3 bg-gold text-white rounded-2xl font-bold text-sm flex items-center gap-2 hover:bg-gold/90 transition-all">
                          Plan a trip <ArrowUpRight className="w-4 h-4" />
                        </button>
                      </>
                    )}
                  </div>
                  <div className="absolute top-0 right-0 w-1/2 h-full opacity-20 pointer-events-none">
                    <img src={PHOTOS.marrakech} alt="" className="w-full h-full object-cover" />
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
                              <BookingTypeIcon type={booking.type} />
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
                {/* Spend Widget (company roles only) */}
                {business ? (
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
                          <div className="text-[10px] font-bold">**** {card.lastFour}</div>
                        </div>
                        <div className="text-xl font-bold mb-1">{(card.limit - card.spent).toLocaleString()} MAD</div>
                        <div className="text-[10px] opacity-50">Available Balance</div>
                      </div>
                    ))}

                    <div className="space-y-3">
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Recent Expenses</p>
                      {userExpenses.slice(0, 2).map(exp => (
                        <div key={exp.id} className="flex justify-between items-center">
                          <div className="text-sm font-medium text-slate-900 truncate max-w-[120px]">{exp.merchant}</div>
                          <div className="text-sm font-bold text-slate-900">{exp.amount} {exp.currency}</div>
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
                ) : (
                <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100">
                  <h3 className="text-lg font-bold mb-2">Travelling off-grid?</h3>
                  <p className="text-sm text-slate-600 mb-6">Save your trip on this phone before you leave. Sahara mode keeps your plan, the nearest towns and emergency numbers working without signal.</p>
                  <button
                    onClick={() => onNavigate?.('sahara')}
                    className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-cedar transition-all flex items-center justify-center gap-2"
                  >
                    Open Sahara mode <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
                )}

              </div>
            </div>
            <AccountData />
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
            <h3 className="text-xl font-bold mb-2">All Bookings</h3>
            <p className="text-sm text-slate-500 mb-8">Bookings are requests. You can cancel a request free of charge until the provider confirms it.</p>
            {userBookings.length === 0 && <p className="text-slate-500">No booking requests yet.</p>}
            <div className="space-y-4">
              {userBookings.map((booking) => (
                <div key={booking.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center text-2xl shadow-sm">
                      <BookingTypeIcon type={booking.type} />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900">{booking.itemName}</h4>
                      <p className="text-xs text-slate-500">{new Date(booking.date).toLocaleDateString()} • {booking.type}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900">${booking.amount}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                      booking.status === 'confirmed' ? 'bg-green-100 text-green-700' : booking.status === 'cancelled' ? 'bg-slate-200 text-slate-700' : 'bg-orange-100 text-orange-800'
                    }`}>
                      {booking.status}
                    </span>
                    {booking.status === 'pending' && (
                      <button type="button" onClick={() => setCancelling(booking)}
                        className="block ms-auto mt-2 text-xs font-bold text-red-700 hover:underline">
                        Cancel request
                      </button>
                    )}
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
                <button
                  type="button"
                  key={itinerary.id}
                  onClick={() => setOpenTrip(itinerary)}
                  aria-label={`Open ${itinerary.title}`}
                  className="text-start bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm hover:shadow-xl transition-all group focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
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
                        <div className="px-3 py-1 bg-gold/10 text-gold-deep rounded-lg text-[10px] font-bold uppercase tracking-widest">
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
                        {itinerary.itinerary[0]?.location ?? '—'}
                      </div>
                    </div>
                    <span className="flex items-center gap-1 text-sm font-bold text-gold">
                      Open <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </div>
                </button>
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
              // MSJ-386: the card looked clickable and did nothing; it now opens the city guide.
              <a key={city.id} href={`/destinations/${citySlug(city)}`} className="group relative block h-64 rounded-[32px] overflow-hidden">
                <SmartImage src={city.image} alt={city.name} className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-8 flex flex-col justify-end pointer-events-none">
                  <h4 className="text-2xl font-bold text-white">{city.name}</h4>
                  <p className="text-white/60 text-sm">Morocco</p>
                </div>
              </a>
            ))}
          </motion.div>
        )}


      </AnimatePresence>

      <ConfirmModal
        isOpen={!!cancelling}
        title="Cancel this request?"
        message={cancelling ? `Your request for ${cancelling.itemName} will be cancelled. The provider has not confirmed it yet, so this is free.` : ''}
        confirmLabel="Cancel request"
        cancelLabel="Keep it"
        isDanger
        onClose={() => setCancelling(null)}
        onConfirm={async () => {
          const b = cancelling;
          if (!b) return;
          try {
            await dataService.updateBookingStatus(b.id, 'cancelled');
            setUserBookings((list) => list.map((x) => (x.id === b.id ? { ...x, status: 'cancelled' } : x)));
            setCancelError('');
          } catch (err) {
            reportError(err, 'cancel booking');
            setCancelError(`Could not cancel the request: ${(err as Error).message}`);
          }
        }}
      />
      {cancelError && <p role="alert" className="fixed bottom-24 inset-x-4 mx-auto max-w-md rounded-2xl bg-red-50 p-4 text-sm text-red-800 shadow-lg z-[130]">{cancelError}</p>}

      {openTrip && (
        <SavedTripModal
          trip={openTrip}
          cities={cities}
          onClose={() => setOpenTrip(null)}
          onDeleted={(id) => {
            setUserItineraries((list) => list.filter((x) => x.id !== id));
            setOpenTrip(null);
          }}
        />
      )}
    </div>
  );
};
