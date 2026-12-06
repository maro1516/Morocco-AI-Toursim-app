import React, { memo, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ShoppingBag, Bookmark, Compass, CalendarDays, Plane, Map as MapIcon, 
  PieChart, ShieldAlert, ClipboardCheck, Wallet, User as UserIcon, 
  LogOut, Menu, X as CloseIcon, Leaf, Briefcase, Calculator, CreditCard, Users, Wind, FileText,
  MoreHorizontal
} from 'lucide-react';
import { User, USER_ROLES } from '../types';
import { GlobalSearch } from './GlobalSearch';
import { NotificationBell } from './NotificationProvider';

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
  tripDraftCount?: number;
  onOpenTripDraft?: () => void;
  myBookingsCount?: number;
  onOpenMyBookings?: () => void;
  handleLogout: () => void;
  isVisible: boolean;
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
  tripDraftCount = 0,
  onOpenTripDraft,
  myBookingsCount = 0,
  onOpenMyBookings,
  handleLogout,
  isVisible
}) => {
  const [isMoreMenuOpen, setIsMoreMenuOpen] = React.useState(false);
  const [pendingRole, setPendingRole] = React.useState<User['role']>(activeRole);

  const navItems = useMemo(() => [
    { id: 'home', label: 'Explore', icon: Compass },
    { id: 'roadmap', label: 'Roadmap', icon: CalendarDays },
    { id: 'planner', label: 'Trip Planner', icon: Plane },
    { id: 'builder', label: 'Tour Architect', icon: MapIcon },
    { id: 'spend', label: 'Spend', icon: Wallet },
    { id: 'eco', label: 'Eco-Tour', icon: Leaf },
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
    ...(activeRole === 'admin' ? [
      { id: 'admin', label: 'Admin', icon: ShieldAlert },
      { id: 'audit', label: 'Audit', icon: ClipboardCheck }
    ] : [])
  ], [activeRole]);

  const visibleItems = navItems.slice(0, 5);
  const moreItems = navItems.slice(5);

  const handleValidateRole = () => {
    setActiveRole(pendingRole);
    setIsUserMenuOpen(false);
  };

  return (
    <motion.nav 
      initial={{ y: 0, opacity: 1 }}
      animate={{ 
        y: isVisible ? 0 : -100, 
        opacity: isVisible ? 1 : 0 
      }}
      transition={{ 
        type: "spring",
        stiffness: 260,
        damping: 20
      }}
      className="fixed top-0 left-0 w-full z-50 glass-effect border-b border-slate-200/50 shadow-lg h-16 md:h-20"
    >
      <div className="w-full h-full px-4 md:px-8 flex items-center justify-between">
        <div className="flex-shrink-0 flex items-center gap-3 cursor-pointer group" onClick={() => setActiveTab('home')}>
          <div className="flex flex-col -space-y-1">
            <span className="text-[10px] md:text-xs font-bold tracking-[0.2ea] text-cedar uppercase group-hover:text-gold transition-colors">Morocco AI</span>
            <span className="text-xl md:text-2xl font-serif font-black tracking-tight text-gold group-hover:text-cedar transition-colors">TravelTour</span>
          </div>
          <div className="w-10 h-10 md:w-12 h-12 flex items-center justify-center bg-gold/10 rounded-2xl shadow-inner border border-gold/30 group-hover:scale-110 transition-transform relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-gold/20 to-transparent" />
            <svg viewBox="0 0 100 100" className="w-full h-full text-gold fill-current drop-shadow-md relative z-10">
              {/* Outer decorative ring */}
              <circle cx="50" cy="50" r="44" stroke="currentColor" strokeWidth="2" fill="none" className="text-gold/40" />
              <circle cx="50" cy="50" r="40" stroke="currentColor" strokeWidth="1" fill="none" strokeDasharray="4 4" className="text-gold/60" />
              
              {/* Moroccan 8-pointed star by overlaying two rotated squares */}
              <g transform="translate(50, 50) scale(0.65)">
                <rect x="-28" y="-28" width="56" height="56" rx="2" className="fill-gold" />
                <rect x="-28" y="-28" width="56" height="56" rx="2" transform="rotate(45)" className="fill-gold" />
                
                {/* Inner cutout octagram layer */}
                <rect x="-20" y="-20" width="40" height="40" rx="1.5" className="fill-cedar" />
                <rect x="-20" y="-20" width="40" height="40" rx="1.5" transform="rotate(45)" className="fill-cedar" />
                
                {/* Central Sparkle/AI node */}
                <path d="M0,-12 Q0,0 12,0 Q0,0 0,12 Q0,0 -12,0 Q0,0 0,-12 Z" className="fill-gold" />
                <circle cx="0" cy="0" r="3" className="fill-white" />
              </g>
            </svg>
          </div>
        </div>
        
        <div className="hidden md:flex flex-1 justify-center px-4 items-center">
          <div className="flex items-center gap-1">
            {/* More Menu Trigger on the Left */}
            <div className="relative">
              <button 
                onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                className={`p-2 rounded-full transition-all hover:bg-slate-100 ${isMoreMenuOpen ? 'text-gold bg-slate-50' : 'text-slate-500'}`}
                title="More Services"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>

              <AnimatePresence>
                {isMoreMenuOpen && (
                  <>
                    <motion.div 
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="fixed inset-0 z-40"
                      onClick={() => setIsMoreMenuOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 10, scale: 0.95 }}
                      className="absolute left-0 mt-2 w-64 bg-white rounded-3xl shadow-2xl border border-slate-100 py-3 z-50 grid grid-cols-1 gap-1 max-h-[60vh] overflow-y-auto no-scrollbar"
                    >
                      <div className="px-4 py-2 mb-1">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Additional Services</p>
                      </div>
                      {moreItems.map((item) => (
                        <button 
                          key={item.id}
                          onClick={() => {
                            setActiveTab(item.id);
                            setIsMoreMenuOpen(false);
                          }}
                          className={`w-full px-4 py-2.5 text-left text-sm font-bold flex items-center gap-3 transition-all ${
                            activeTab === item.id 
                              ? 'text-gold bg-gold/5' 
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <item.icon className="w-4 h-4" />
                          {item.label}
                        </button>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            <div className="h-4 w-px bg-slate-200 mx-2"></div>

            {/* Visible 5 Items */}
            <div className="flex gap-1">
              {visibleItems.map((item) => (
                <button 
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
                    activeTab === item.id 
                      ? 'bg-gold text-white shadow-md' 
                      : 'text-slate-500 hover:text-cedar hover:bg-white/50'
                  }`}
                >
                  <item.icon className="w-3.5 h-3.5" />
                  <span className="hidden lg:inline">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
          <div className="hidden sm:block">
            <GlobalSearch />
          </div>

          <NotificationBell />

          {onOpenMyBookings && myBookingsCount > 0 && (
            <button
              type="button"
              onClick={onOpenMyBookings}
              aria-label={`My Bookings, ${myBookingsCount} requests`}
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-full border border-slate-300 text-xs font-bold text-slate-600 hover:text-gold hover:border-gold transition-all"
            >
              My Bookings
              <span className="min-w-[1.25rem] h-5 px-1 bg-slate-700 text-white text-[10px] font-bold rounded-full flex items-center justify-center">{myBookingsCount}</span>
            </button>
          )}

          {onOpenTripDraft && (
            <button
              type="button"
              onClick={onOpenTripDraft}
              aria-label={`My Trip Draft, ${tripDraftCount} items`}
              className="relative hidden sm:flex items-center gap-2 px-3 py-2 rounded-full border border-gold/40 text-xs font-bold text-slate-600 hover:text-gold hover:border-gold transition-all"
            >
              <Bookmark className="w-4 h-4" />
              My Trip Draft
              <span className="min-w-[1.25rem] h-5 px-1 bg-gold text-white text-[10px] font-bold rounded-full flex items-center justify-center">{tripDraftCount}</span>
            </button>
          )}

          <button 
            onClick={() => setIsBasketOpen(true)}
            className="relative p-2 text-slate-500 hover:text-gold transition-all"
          >
            <ShoppingBag className="w-5 h-5 md:w-6 h-6" />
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
                className="flex items-center gap-2 p-1 pr-2 md:pr-3 rounded-full hover:bg-slate-100 transition-all"
              >
                <img 
                  src={currentUser.avatar} 
                  alt={currentUser.name} 
                  className="w-8 h-8 md:w-10 h-10 rounded-full border-2 border-white shadow-sm"
                />
                <div className="text-left hidden xl:block">
                  <p className="text-[10px] md:text-xs font-bold text-slate-900 leading-none">{currentUser.name}</p>
                  <p className="text-[8px] md:text-[10px] text-slate-500 mt-1">Explorer</p>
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
                        <div className="space-y-2">
                          <select 
                            value={activeRole}
                            onChange={(e) => {
                              setActiveRole(e.target.value as User['role']);
                              setIsUserMenuOpen(false);
                            }}
                            className="w-full text-sm bg-slate-50 border border-slate-200 rounded-lg p-2 outline-none focus:border-gold cursor-pointer"
                          >
                            {USER_ROLES.map(role => (
                              <option key={role} value={role}>
                                {role?.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') || role}
                              </option>
                            ))}
                          </select>
                        </div>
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
              className="px-4 md:px-6 py-2 md:py-2.5 bg-slate-900 text-white rounded-full text-xs md:text-sm font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10"
            >
              Sign In
            </button>
          )}
          
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 text-slate-500 hover:text-gold transition-all bg-slate-50 rounded-full"
          >
            {isMobileMenuOpen ? <CloseIcon className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-b border-slate-200 overflow-hidden rounded-b-[32px] mx-4 shadow-xl"
          >
            <div className="px-6 py-8 space-y-4 max-h-[70vh] overflow-y-auto no-scrollbar">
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
    </motion.nav>
  );
});

Navbar.displayName = 'Navbar';
