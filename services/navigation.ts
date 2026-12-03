// One definition of the app's navigation, grouped by who it is for.
// Travellers see travel features only; company tools appear for company roles.
import {
  Compass, MapPinned, Plane, Map as MapIcon, ShoppingBag, CalendarDays, Sun, Leaf, Wallet, Briefcase,
  Calculator, CreditCard, Users, Wind, FileText, PieChart, ShieldAlert, ClipboardCheck, UserRound, Eye, BookOpen, Syringe,
  type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '../types';
import type { Key } from './i18n';

/** `label` is the English text (tests, analytics); `key` is what the UI shows, translated. */
export interface NavItem { id: string; label: string; key: Key; icon: LucideIcon }
export interface NavGroup { title: string; titleKey: Key; items: NavItem[] }

/** Shown in the top bar on desktop. */
export const PRIMARY_NAV: NavItem[] = [
  { id: 'home', label: 'Explore', key: 'nav.home', icon: Compass },
  { id: 'destinations', label: 'Destinations', key: 'nav.destinations', icon: MapPinned },
  { id: 'planner', label: 'Trip Planner', key: 'nav.planner', icon: Plane },
  { id: 'builder', label: 'Tour Builder', key: 'nav.builder', icon: MapIcon },
  { id: 'bazaar', label: 'Bazaar', key: 'nav.bazaar', icon: ShoppingBag },
];

const TRAVEL_MORE: NavItem[] = [
  { id: 'roadmap', label: 'My roadmap', key: 'nav.roadmap', icon: CalendarDays },
  { id: 'sahara', label: 'Sahara mode', key: 'nav.sahara', icon: Sun },
  { id: 'kit', label: 'Travel kit', key: 'nav.kit', icon: Syringe },
  { id: 'profiles', label: 'View as a profile', key: 'nav.profiles', icon: Eye },
];

/** Internal strategy and scope documents: the admin profile. */
const COMPANY: NavItem[] = [
  { id: 'plan', label: 'Business plan & specs', key: 'nav.plan', icon: BookOpen },
];

/** Prototypes with simulated purchases or invented figures: admins only, never shown to visitors (MSJ-157). */
const PREVIEW: NavItem[] = [
  { id: 'eco', label: 'Eco-tourism', key: 'nav.eco', icon: Leaf },
  { id: 'carbon', label: 'Carbon offset', key: 'nav.carbon', icon: Wind },
];

const BUSINESS: NavItem[] = [
  { id: 'spend', label: 'Expenses', key: 'nav.expenses', icon: Wallet },
  { id: 'events', label: 'Company events', key: 'nav.events', icon: Briefcase },
  { id: 'vat', label: 'VAT recovery', key: 'nav.vat', icon: Calculator },
  { id: 'cards', label: 'Virtual cards', key: 'nav.cards', icon: CreditCard },
  { id: 'team', label: 'Team', key: 'nav.team', icon: Users },
  { id: 'policy', label: 'Travel policy', key: 'nav.policy', icon: FileText },
  { id: 'wallet', label: 'Wallet', key: 'nav.wallet', icon: Wallet },
  { id: 'flight', label: 'Flight status', key: 'nav.flight', icon: Plane },
];

const BUSINESS_ROLES: UserRole[] = ['admin', 'employee', 'finance_manager', 'travel_manager'];
const MANAGEMENT_ROLES: UserRole[] = ['admin', 'artisan', 'hotel_manager', 'trip_planner', 'agency_manager', 'travel_manager'];

/** Secondary navigation ("More" on desktop, the phone menu after the primary items). */
export function secondaryNav(role: UserRole | undefined, signedIn: boolean, realRole: UserRole | undefined = role): NavGroup[] {
  const groups: NavGroup[] = [{ title: 'Travel', titleKey: 'nav.groupTravel', items: TRAVEL_MORE }];
  if (role && BUSINESS_ROLES.includes(role)) groups.push({ title: 'Business travel', titleKey: 'nav.groupBusiness', items: BUSINESS });
  if (role === 'admin') groups.push({ title: 'In preview', titleKey: 'nav.groupPreview', items: PREVIEW });
  if (role === 'admin') groups.push({ title: 'Company', titleKey: 'nav.groupCompany', items: COMPANY });
  if (signedIn) {
    const account: NavItem[] = [
      { id: 'profile', label: 'My profile', key: 'nav.profile', icon: UserRound },
      { id: 'dashboard', label: 'Dashboard', key: 'nav.dashboard', icon: PieChart },
    ];
    // Consoles show real data, so they follow the account's real role, never a demo profile.
    if (realRole && MANAGEMENT_ROLES.includes(realRole)) account.push({ id: 'admin', label: realRole === 'admin' ? 'Admin' : 'Management', key: realRole === 'admin' ? 'nav.admin' : 'nav.management', icon: ShieldAlert });
    if (realRole === 'admin') account.push({ id: 'audit', label: 'Audit', key: 'nav.audit', icon: ClipboardCheck });
    groups.push({ title: 'Account', titleKey: 'nav.groupAccount', items: account });
  }
  return groups;
}

/**
 * Whether a screen may be drawn for this role. The menu hides gated screens, and the app
 * also refuses to render them (NotFound), so they cannot be reached another way.
 */
export function canOpen(tab: string, role: UserRole | undefined, signedIn: boolean, realRole: UserRole | undefined = role): boolean {
  if (BUSINESS.some((i) => i.id === tab)) return Boolean(role && BUSINESS_ROLES.includes(role));
  if (PREVIEW.some((i) => i.id === tab) || COMPANY.some((i) => i.id === tab)) return role === 'admin';
  if (tab === 'admin') return Boolean(signedIn && realRole && MANAGEMENT_ROLES.includes(realRole));
  if (tab === 'audit') return signedIn && realRole === 'admin';
  return true;
}
