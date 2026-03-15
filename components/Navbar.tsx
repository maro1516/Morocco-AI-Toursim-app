import React, { memo, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ShoppingBag, Compass, CalendarDays, Plane, Map as MapIcon, 
  PieChart, ShieldAlert, ClipboardCheck, Wallet, User as UserIcon, 
  LogOut, Menu, X as CloseIcon, Leaf, Briefcase, Calculator, CreditCard, Users, Wind, FileText
} from 'lucide-react';
import { User } from '../types';
import { GlobalSearch } from './GlobalSearch';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: any) => void;
  currentUser: User | null;
  activeRole: User['role'];
  setActiveRole: (role: User['role']) => void;
  isUserMenuOpen: boolean;
  setIsUserMenuOpen: (open: boolean) => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  setIsAuthModalOpen: (open: boolean) => void;
  setIsBasketOpen: (open: boolean) => void;
  reservationsCount: number;
  handleLogout: () => void;
}

/**
 * Navbar Component
 * Optimized with React.memo and useMemo for navItems to prevent unnecessary re-renders.
 */
export const Navbar: React.FC<NavbarProps> = memo(({
  activeTab,
  setActiveTab,
  currentUser,
  activeRole,
  setActiveRole,
  isUserMenuOpen,
  setIsUserMenuOpen,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  setIsAuthModalOpen,
  setIsBasketOpen,
  reservationsCount,
  handleLogout
}) => {
  const navItems = useMemo(() => [
    { id: 'home', label: 'Explore', icon: Compass },
    { id: 'roadmap', label: 'Roadmap', icon: CalendarDays },
    { id: 'planner', label: 'Trip Planner', icon: Plane },
    { id: 'builder', label: 'Tour Architect', icon: MapIcon },
    { id: 'spend', label: 'Spend', icon: Wallet },
    { id: 'eco', label: 'Eco-Sojourn', icon: Leaf },
    { id: 'events', label: 'Corp Events', icon: Briefcase },
    { id: 'vat', label: 'VAT Recovery', icon: Calculator },
    { id: 'cards', label: 'Virtual Cards', icon: CreditCard },
    { id: 'team', label: 'Team', icon: Users },
    { id: 'carbon', label: 'Carbon Offset', icon: Wind },
    { id: 'policy', label: 'Policy Builder', icon: FileText },
    { id: 'wallet', label: 'Wallet', icon: Wallet },
    { id: 'flight', label: 'Flight Status', icon: Plane },
    { id: 'bazaar', label: 'Grand Bazaar', icon: ShoppingBag },
    { id: 'dashboard', label: 'Dashboard', icon: PieChart },
    ...(currentUser?.role === 'admin' ? [
      { id: 'admin', label: 'Admin', icon: ShieldAlert },
      { id: 'audit', label: 'Audit', icon: ClipboardCheck }
    ] : [])
  ], [currentUser?.role]);

  return (
    <nav className="fixed top-0 w-full z-40 glass-effect border-b border-slate-200/50">
      <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setActiveTab('home')}>
          <div className="flex flex-col -space-y-2">
            <span className="text-sm font-bold tracking-[0.2em] text-cedar uppercase">Morocco</span>
            <span className="text-4xl font-script text-gold">Sojourn</span>
          </div>
          <div className="w-8 h-8 flex items-center justify-center">
            <svg viewBox="0 0 100 100" className="w-full h-full text-gold fill-current">
              <path d="M50 0 L60 35 L95 35 L65 55 L75 90 L50 70 L25 90 L35 55 L5 35 L40 35 Z" />
              <circle cx="50" cy="50" r="10" className="text-ivoire fill-current" />
            </svg>
          </div>
        </div>
        
        <div className="hidden md:flex items-center gap-8">
          <div className="flex gap-2">
            {navItems.map((item) => (
              <button 
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-all ${
                  activeTab === item.id 
                    ? 'bg-gold text-white shadow-lg' 
                    : 'text-slate-500 hover:text-cedar hover:bg-white/50'
                }`}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </button>
            ))}
          </div>

          <div className="h-8 w-px bg-slate-200"></div>

          <GlobalSearch />

          <button 
            onClick={() => setIsBasketOpen(true)}
            className="relative p-2 text-slate-500 hover:text-gold transition-all"
          >
            <ShoppingBag className="w-6 h-6" />
            {reservationsCount > 0 && (
              <span className="absolute top-0 right-0 w-4 h-4 bg-marrakech text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {reservationsCount}
              </span>
            )}
          </button>

          {currentUser ? (
            <div className="relative">
              <button 
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center gap-3 p-1 pr-3 rounded-full hover:bg-slate-100 transition-all"
              >
                <img 
                  src={currentUser.avatar} 
                  alt={currentUser.name} 
                  className="w-10 h-10 rounded-full border-2 border-white shadow-sm"
                />
                <div className="text-left hidden lg:block">
                  <p className="text-xs font-bold text-slate-900 leading-none">{currentUser.name}</p>
                  <p className="text-[10px] text-slate-500 mt-1">Explorer</p>
                </div>
              </button>

              <AnimatePresence>
                {isUserMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50"
                  >
                    <button 
                      onClick={() => {
                        setActiveTab('dashboard');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full px-4 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-3"
                    >
                      <UserIcon className="w-4 h-4" />
                      My Profile
                    </button>
                    {currentUser.role === 'admin' && (
                      <div className="px-4 py-2 border-t border-slate-100">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-2">View As</p>
                        <select 
                          value={activeRole}
                          onChange={(e) => setActiveRole(e.target.value as User['role'])}
                          className="w-full text-sm bg-slate-50 border border-slate-200 rounded-lg p-2 outline-none focus:border-gold"
                        >
                          <option value="admin">Admin</option>
                          <option value="hotel_manager">Hotel Manager</option>
                          <option value="artisan">Artisan</option>
                          <option value="user">User</option>
                        </select>
                      </div>
                    )}
                    <button 
                      onClick={handleLogout}
                      className="w-full px-4 py-3 text-left text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-3 border-t border-slate-100"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button 
              onClick={() => setIsAuthModalOpen(true)}
              className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10"
            >
              Sign In
            </button>
          )}
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setIsBasketOpen(true)}
            className="md:hidden relative p-2 text-slate-500 hover:text-gold transition-all"
          >
            <ShoppingBag className="w-6 h-6" />
            {reservationsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-marrakech text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white">
                {reservationsCount}
              </span>
            )}
          </button>
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 text-slate-500 hover:text-gold transition-all bg-slate-50 rounded-xl"
          >
            {isMobileMenuOpen ? <CloseIcon className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-b border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-8 space-y-4">
              {navItems.map((item) => (
                <button 
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsMobileMenuOpen(false);
                  }}
                  className={`w-full px-4 py-4 rounded-2xl text-base font-bold flex items-center gap-4 transition-all ${
                    activeTab === item.id 
                      ? 'bg-gold text-white shadow-lg' 
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <item.icon className="w-5 h-5" />
                  {item.label}
                </button>
              ))}
              
              {!currentUser && (
                <button 
                  onClick={() => {
                    setIsAuthModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full mt-4 py-4 bg-slate-900 text-white rounded-2xl font-bold"
                >
                  Sign In
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
});

Navbar.displayName = 'Navbar';
