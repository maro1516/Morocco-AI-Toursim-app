import React, { memo, useMemo } from 'react';
import { Avatar } from './atoms/Avatar';
import { ownProduct, primaryNavFor, scopeNavToSpace, secondaryNav, travellerFeaturesOn } from '../services/navigation';
import { hostSpace } from '../services/spaceHost';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ClipboardList, Bookmark, Compass, CalendarDays, Plane, Map as MapIcon,
  PieChart, ShieldAlert, ClipboardCheck, Wallet, User as UserIcon, 
  LogOut, Menu, X as CloseIcon, Leaf, Briefcase, Calculator, CreditCard, Users, Wind, FileText,
  MoreHorizontal, LayoutDashboard
} from 'lucide-react';
import { User, USER_ROLES } from '../types';
import { GlobalSearch } from './GlobalSearch';
import { NotificationBell } from './NotificationProvider';
import { LanguageSwitcher } from './atoms/LanguageSwitcher';
import { useI18n } from '../services/i18n';
import { BRAND } from '../services/brand';
import { useDemoRole } from '../services/demo';
import { roleKey } from '../services/roles';
import { can, isSupportStaff } from '../services/iam';
import { useMenu } from '../hooks/useMenu';
import { Logo } from './atoms/Logo';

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
  const { t } = useI18n();
  const demoRole = useDemoRole();
  const [isMoreMenuOpen, setIsMoreMenuOpen] = React.useState(false);
  const moreMenuRef = useMenu('more', isMoreMenuOpen, setIsMoreMenuOpen);
  const userMenuRef = useMenu('user', isUserMenuOpen, setIsUserMenuOpen);
  const [pendingRole, setPendingRole] = React.useState<User['role']>(activeRole);

  // ADR-019 step 3: on driver., partner. and business. the menu holds that space's screens only.
  const space = typeof window === 'undefined' ? undefined : hostSpace(window.location.hostname)?.space;
  const visibleItems = primaryNavFor(space);
  // business. and partner. are kept apart from the traveller experience: no destination search, requests list, trip
  // draft or bookings; their badge names the space and the logo leads to the space's home.
  const traveller = travellerFeaturesOn(space);
  const product = ownProduct(space);
  const moreGroups = useMemo(() => scopeNavToSpace(secondaryNav(activeRole, !!currentUser, currentUser?.role, currentUser?.permissions ?? [], isSupportStaff(currentUser)), space), [activeRole, currentUser, space]);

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
        <a href="/" aria-label={`${BRAND}, home`} className="flex-shrink-0 flex items-center gap-2 md:gap-3 min-h-[44px] cursor-pointer group" onClick={(e) => { e.preventDefault(); setActiveTab(product?.home ?? 'home'); }}>
          <Logo />
          <div className="hidden sm:flex w-10 h-10 md:w-12 md:h-12 items-center justify-center bg-gold/10 rounded-2xl shadow-inner border border-gold/30 group-hover:scale-110 transition-transform relative overflow-hidden">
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
        </a>
        {product && <span data-testid="space-badge" className="hidden sm:inline-flex ms-2 px-3 py-1 rounded-full bg-cedar text-white text-[11px] font-bold whitespace-nowrap">{t(product.nameKey)}</span>}
        
        <div className="hidden md:flex flex-1 justify-center px-4 items-center">
          <div className="flex items-center gap-1">
            {/* MSJ-389: four main links (the tour builder moved to More). */}
            <div className="flex gap-1">
              {visibleItems.map((item) => (
                <button 
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  aria-label={t(item.key)}
                  aria-current={activeTab === item.id ? 'page' : undefined}
                  title={t(item.key)}
                  className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 transition-all whitespace-nowrap ${
                    activeTab === item.id 
                      ? 'bg-gold text-white shadow-md' 
                      : 'text-slate-500 hover:text-cedar hover:bg-white/50'
                  }`}
                >
                  <item.icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden lg:inline">{t(item.key)}</span>
                </button>
              ))}
            </div>
            <div className="h-4 w-px bg-slate-200 mx-2"></div>

            {/* MSJ-309: main links first, the overflow menu last. */}
            <div className="relative" ref={moreMenuRef}>
              <button
                onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                className={`inline-flex items-center gap-1.5 min-w-[44px] min-h-[44px] px-3 rounded-full text-xs font-bold transition-all hover:bg-slate-100 ${isMoreMenuOpen ? 'text-gold-deep bg-slate-50' : 'text-slate-600'}`}
                title={t('nav.more')} aria-label={t('nav.more')} aria-expanded={isMoreMenuOpen} aria-haspopup="true"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
                <span className="hidden lg:inline">{t('nav.more')}</span>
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
                      className="absolute end-0 mt-2 w-64 bg-white rounded-3xl shadow-2xl border border-slate-100 py-3 z-50 grid grid-cols-1 gap-1 max-h-[60vh] overflow-y-auto no-scrollbar"
                    >
                      {moreGroups.map((group) => (
                        <div key={group.title} className="py-1">
                          <p className="px-4 pt-2 pb-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t(group.titleKey)}</p>
                          {group.items.map((item) => (
                            <button
                              key={item.id}
                              onClick={() => { setActiveTab(item.id); setIsMoreMenuOpen(false); }}
                              className={`w-full px-4 py-2 text-start text-sm font-semibold flex items-center gap-3 transition-all ${activeTab === item.id ? 'text-gold-deep bg-gold/5' : 'text-slate-600 hover:bg-slate-50'}`}
                            >
                              <item.icon className="w-4 h-4" />
                              {t(item.key)}
                            </button>
                          ))}
                        </div>
                      ))}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
          <LanguageSwitcher className="hidden lg:inline-flex" />

          {traveller && (
            <div className="hidden sm:block">
              <GlobalSearch />
            </div>
          )}

          {currentUser && <NotificationBell />}

          {traveller && onOpenMyBookings && myBookingsCount > 0 && (
            <button
              type="button"
              onClick={onOpenMyBookings}
              aria-label={`${t('nav.myBookings')}: ${myBookingsCount}`}
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-full border border-slate-300 text-xs font-bold text-slate-600 hover:text-gold hover:border-gold transition-all"
            >
              {t('nav.myBookings')}
              <span className="min-w-[1.25rem] h-5 px-1 bg-slate-700 text-white text-[10px] font-bold rounded-full flex items-center justify-center">{myBookingsCount}</span>
            </button>
          )}

          {traveller && onOpenTripDraft && (
            <button
              type="button"
              onClick={onOpenTripDraft}
              aria-label={`${t('trip.draft')}: ${tripDraftCount}`}
              className="relative hidden sm:flex items-center gap-2 px-3 py-2 rounded-full border border-gold/40 text-xs font-bold text-slate-600 hover:text-gold hover:border-gold transition-all"
            >
              <Bookmark className="w-4 h-4" aria-hidden="true" />
              <span className="hidden 2xl:inline">{t('trip.draft')}</span>
              <span className="min-w-[1.25rem] h-5 px-1 bg-gold text-white text-[10px] font-bold rounded-full flex items-center justify-center">{tripDraftCount}</span>
            </button>
          )}

          {traveller && (
          <button 
            onClick={() => setIsBasketOpen(true)}
            aria-label={reservationsCount > 0 ? `${t('nav.basket')} (${reservationsCount})` : t('nav.basket')}
            data-requests-button
            className="relative inline-flex items-center justify-center gap-1.5 min-w-[44px] min-h-[44px] px-2 text-slate-700 hover:text-gold-deep transition-all"
          >
            {/* MSJ-308: a list of requests, not a shopping cart: bookings are requests until payments exist. */}
            <ClipboardList className="w-5 h-5 md:w-6 md:h-6" aria-hidden="true" />
            <span className="text-sm font-semibold">{t('nav.basket')}</span>
            {reservationsCount > 0 && (
              <span aria-hidden="true" className="absolute top-0 end-0 min-w-4 h-4 px-1 bg-cedar text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {reservationsCount}
              </span>
            )}
          </button>
          )}

          {currentUser ? (
            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                aria-label={currentUser.name}
                aria-expanded={isUserMenuOpen}
                className="flex items-center gap-2 p-1 pe-2 md:pe-3 rounded-full hover:bg-slate-100 transition-all"
              >
                <Avatar name={currentUser.name} src={currentUser.avatar} size={36} />
                <div className="text-start hidden xl:block">
                  <p className="text-xs font-bold text-slate-900 leading-none">{currentUser.name}</p>
                </div>
                <span
                  data-testid="profile-type"
                  title={demoRole ? t('role.demoHint') : undefined}
                  className={`hidden sm:inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${demoRole ? 'bg-amber-100 text-amber-900' : 'bg-slate-100 text-slate-700'}`}
                >
                  {t(roleKey(!demoRole && currentUser.isSuperAdmin ? 'super_admin' : activeRole))}
                  {demoRole && <span className="uppercase tracking-wide text-[9px]">· {t('role.demo')}</span>}
                </span>
              </button>

              <AnimatePresence>
                {isUserMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="absolute end-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50"
                  >
                    <button 
                      onClick={() => {
                        setActiveTab('profile');
                        setIsUserMenuOpen(false);
                      }}
                      className="w-full px-4 py-3 text-start text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-3"
                    >
                      <UserIcon className="w-4 h-4" />
                      {t('nav.profile')}
                    </button>
                    {traveller && (
                    <button
                      onClick={() => { setActiveTab('dashboard'); setIsUserMenuOpen(false); }}
                      className="w-full px-4 py-3 text-start text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-3"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      {t('nav.dashboard')}
                    </button>
                    )}
                    {can(currentUser, 'view_as.use') && (
                      <div className="px-4 py-2 border-t border-slate-100">
                        <label htmlFor="view-as" className="block text-xs font-bold text-slate-600 uppercase tracking-widest mb-2">{t('role.viewAs')}</label>
                        <div className="space-y-2">
                          <select
                            id="view-as"
                            value={activeRole}
                            onChange={(e) => {
                              setActiveRole(e.target.value as User['role']);
                              setIsUserMenuOpen(false);
                            }}
                            className="w-full text-sm bg-slate-50 border border-slate-200 rounded-lg p-2 outline-none focus:border-gold cursor-pointer"
                          >
                            {USER_ROLES.map(role => (
                              <option key={role} value={role}>
                                {t(roleKey(role))}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                    <button 
                      onClick={handleLogout}
                      className="w-full px-4 py-3 text-start text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-3 border-t border-slate-100"
                    >
                      <LogOut className="w-4 h-4" />
                      {t('nav.signOut')}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <button 
              onClick={() => setIsAuthModalOpen(true)}
              className="min-h-[44px] px-4 md:px-6 py-2 md:py-2.5 bg-slate-900 text-white rounded-full text-xs md:text-sm font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-900/10"
            >
              {t('nav.signIn')}
            </button>
          )}
          
          <button 
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden inline-flex items-center justify-center min-w-[44px] min-h-[44px] p-2 text-slate-500 hover:text-gold transition-all bg-slate-50 rounded-full"
            aria-label={isMobileMenuOpen ? t('nav.menuClose') : t('nav.menuOpen')}
            aria-expanded={isMobileMenuOpen}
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
            <div className="px-3 py-3 max-h-[75vh] overflow-y-auto no-scrollbar">
              <div className="flex items-center justify-between px-3 pb-3 mb-1 border-b border-slate-100">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{t('nav.language')}</span>
                <LanguageSwitcher />
              </div>
              {[{ title: '', titleKey: null, items: visibleItems }, ...moreGroups].map((group) => (
                <div key={group.title || 'main'} className={group.titleKey ? 'mt-2 pt-2 border-t border-slate-100' : ''}>
                  {group.titleKey && <p className="px-3 pb-1 text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t(group.titleKey)}</p>}
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }}
                      aria-current={activeTab === item.id ? 'page' : undefined}
                      className={`w-full px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-all ${activeTab === item.id ? 'bg-gold/10 text-cedar' : 'text-slate-700 hover:bg-slate-50'}`}
                    >
                      <item.icon className="w-4 h-4 shrink-0" />
                      {t(item.key)}
                    </button>
                  ))}
                </div>
              ))}

              {!currentUser && (
                <button 
                  onClick={() => {
                    setIsAuthModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full mt-4 py-4 bg-slate-900 text-white rounded-2xl font-bold"
                >
                  {t('nav.signIn')}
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
