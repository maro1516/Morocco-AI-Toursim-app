import React, { useState, useEffect } from 'react';
import { User, City } from '../types';
import { 
  Globe, Calendar, MapPin, Heart, Clock, Award, Share2,
  MessageSquare, Star, Zap, Gift, ChevronRight, LayoutDashboard,
  Route, Bookmark, ShieldCheck, Trophy
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { storageService } from '../services/storageService';
import { SmartImage } from './SmartImage';

interface DashboardProps {
  user: User | null;
  onSignIn?: () => void;
  onNavigate?: (path: string) => void;
}

const SOCIAL_FEED = [
  { id: 1, user: 'Sarah J.', action: 'saved', target: 'Chefchaouen', time: '2h ago', image: 'https://images.unsplash.com/photo-1548013146-72479768bbaa?auto=format&fit=crop&q=80&w=800' },
  { id: 2, user: 'Marco D.', action: 'booked', target: 'Sahara Glamping', time: '5h ago', image: 'https://images.unsplash.com/photo-1489493512598-d08130f49bea?auto=format&fit=crop&q=80&w=800' },
  { id: 3, user: 'Yuki K.', action: 'shared', target: 'Marrakech Food Tour', time: 'Yesterday', image: 'https://images.unsplash.com/photo-1539667468225-bda0c11af318?auto=format&fit=crop&q=80&w=800' },
];

export const Dashboard: React.FC<DashboardProps> = ({ user, onSignIn, onNavigate }) => {
  const [activeTab, setActiveTab] = useState<'roadmaps' | 'favorites' | 'social' | 'rewards'>('roadmaps');
  const [savedItineraries, setSavedItineraries] = useState<any[]>([]);
  const [favoriteCities, setFavoriteCities] = useState<City[]>([]);

  useEffect(() => {
    if (user) {
      setSavedItineraries(storageService.getSavedItineraries(user.id));
      const favorites = storageService.getFavorites(user.id);
      // Mock city fetching or filtering from a larger list
      setFavoriteCities(favorites.map(id => ({ id, name: id.charAt(0).toUpperCase() + id.slice(1).replace('-', ' '), image: `https://picsum.photos/seed/${id}/800/600` } as City)));
    }
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-24 text-center">
        <div className="w-24 h-24 bg-gold/10 rounded-full flex items-center justify-center mx-auto mb-8 text-gold">
          <Globe className="w-12 h-12" />
        </div>
        <h2 className="text-4xl font-serif font-bold text-slate-900 mb-4">Your Private Gateway</h2>
        <p className="text-slate-500 max-w-lg mx-auto mb-10 text-lg leading-relaxed">
          Sign in to access your personalized itineraries, travel insights, and exclusive artisan connections.
        </p>
        <button
          onClick={onSignIn}
          className="px-10 py-4 bg-slate-900 text-white rounded-2xl font-bold text-lg hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/20"
        >
          Sign in to Dashboard
        </button>
      </div>
    );
  }

  const stats = [
    { label: 'Destinations', value: favoriteCities.length, icon: MapPin, color: 'text-blue-500' },
    { label: 'Roadmaps', value: savedItineraries.length, icon: Route, color: 'text-emerald-500' },
    { label: 'Loyalty Points', value: '1,240', icon: Trophy, color: 'text-gold' },
    { label: 'Rewards', value: '2', icon: Gift, color: 'text-marrakech' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-8 mb-16">
        <div className="flex items-center gap-8">
          <div className="relative">
            <img src={user.avatar} className="w-32 h-32 rounded-[48px] border-4 border-white shadow-2xl object-cover" alt={user.name} />
            <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-emerald-500 border-4 border-white rounded-full flex items-center justify-center text-white shadow-lg">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-4xl font-serif font-bold text-slate-900">{user.name}</h1>
              <span className="px-3 py-1 bg-gold/10 text-gold rounded-full text-[10px] font-bold uppercase tracking-widest">
                Silver Explorer
              </span>
            </div>
            <p className="text-slate-500 flex items-center gap-2">
              <MapPin className="w-4 h-4" /> Member since June 2024
            </p>
          </div>
        </div>
        <div className="flex gap-4">
          <button className="p-4 bg-white border border-slate-100 rounded-2xl text-slate-400 hover:text-gold transition-all shadow-sm">
            <Share2 className="w-6 h-6" />
          </button>
          <button className="px-8 py-4 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10">
            Edit Profile
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
        {stats.map(stat => (
          <div key={stat.label} className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
            <div className={`w-12 h-12 rounded-2xl ${stat.color.replace('text', 'bg')}/10 ${stat.color} flex items-center justify-center mb-6`}>
              <stat.icon className="w-6 h-6" />
            </div>
            <div className="text-3xl font-bold text-slate-900 mb-1">{stat.value}</div>
            <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">{stat.label}</div>
          </div>
        ))}
      </div>

      <div className="flex gap-1 mb-12 bg-slate-100 p-1.5 rounded-2xl w-fit">
        {(['roadmaps', 'favorites', 'social', 'rewards'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-8 py-3 rounded-xl text-sm font-bold capitalize transition-all ${
              activeTab === tab 
                ? 'bg-white text-slate-900 shadow-md'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'roadmaps' && (
          <motion.div
            key="roadmaps"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {savedItineraries.length > 0 ? (
              savedItineraries.map((itinerary) => (
                <div key={itinerary.id} className="group bg-white rounded-[48px] p-8 border border-slate-100 shadow-sm hover:shadow-2xl hover:border-gold/20 transition-all">
                  <div className="flex justify-between items-start mb-6">
                    <div className="flex gap-2">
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-8 flex flex-col justify-end">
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
