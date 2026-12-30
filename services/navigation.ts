// One definition of the app's navigation, grouped by who it is for.
// Travellers see travel features only; company tools appear for company roles.
import {
  MapPinned, BedDouble, Plane, ShoppingBag, CalendarDays, Sun, Leaf, Wallet, Briefcase,
  Calculator, CreditCard, Users, Wind, FileText, PieChart, ShieldAlert, ClipboardCheck, UserRound, Eye, BookOpen, Syringe, Store, Inbox,
  type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '../types';
import type { Space } from './route';
import type { Key } from './i18n';
import { featureAllowed, featureOn } from '../config/features';
import accessPolicy from '../iac/access/policy.json';

/** `label` is the English text (tests, analytics); `key` is what the UI shows, translated. */
export interface NavItem { id: string; label: string; key: Key; icon: LucideIcon }
export interface NavGroup { title: string; titleKey: Key; items: NavItem[] }

/** Shown in the top bar on desktop. */
export const PRIMARY_NAV: NavItem[] = [
  // MSJ-413: four links in the order a traveller plans (where → plan → stay and do → crafts). The logo is home.
  { id: 'destinations', label: 'Destinations', key: 'nav.destinations', icon: MapPinned },
  { id: 'planner', label: 'Trip Planner', key: 'nav.planner', icon: Plane },
  { id: 'experiences', label: 'Experiences & Riads', key: 'nav.experiences', icon: BedDouble },
  { id: 'bazaar', label: 'Bazaar', key: 'nav.bazaar', icon: ShoppingBag },
];

const TRAVEL_MORE: NavItem[] = [
  // MSJ-415: the tour builder is now the planner's "Day-by-Day Builder" tab (/tour-builder redirects there).
  { id: 'roadmap', label: 'My roadmap', key: 'nav.roadmap', icon: CalendarDays },
  { id: 'sahara', label: 'Sahara mode', key: 'nav.sahara', icon: Sun },
  { id: 'kit', label: 'Travel kit', key: 'nav.kit', icon: Syringe },
];

/**
 * Internal tools: admin only (MSJ-291). Opened by IAM permissions of the REAL account
 * (business_plan.read, view_as.use), never by a demo profile, so "view as" cannot unlock them.
 */
const COMPANY: NavItem[] = [
  { id: 'plan', label: 'Business plan & specs', key: 'nav.plan', icon: BookOpen },
  { id: 'profiles', label: 'View as a profile', key: 'nav.profiles', icon: Eye },
];

/** Prototypes with simulated purchases or invented figures: admins only, never shown to visitors (MSJ-157). */
const PREVIEW: NavItem[] = [
  { id: 'eco', label: 'Eco-tourism', key: 'nav.eco', icon: Leaf },
  { id: 'carbon', label: 'Carbon offset', key: 'nav.carbon', icon: Wind },
];

const BUSINESS: NavItem[] = [
  { id: 'spend', label: 'Expenses', key: 'nav.expenses', icon: Wallet },
  { id: 'events', label: 'Company events', key: 'nav.events', icon: Briefcase },
  { id: 'vat', label: 'VAT report', key: 'nav.vat', icon: Calculator },
  { id: 'cards', label: 'Virtual cards', key: 'nav.cards', icon: CreditCard },
  { id: 'team', label: 'Team', key: 'nav.team', icon: Users },
  { id: 'policy', label: 'Travel policy', key: 'nav.policy', icon: FileText },
  { id: 'wallet', label: 'Wallet', key: 'nav.wallet', icon: Wallet },
  { id: 'flight', label: 'Flight status', key: 'nav.flight', icon: Plane },
];

// MSJ-366: who opens the role-gated screens comes from the access policy (iac/access/policy.json).
// `npm run access:check` keeps the tabs listed there equal to the ones below.
export const BUSINESS_ROLES = accessPolicy.screens.business.roles as UserRole[];
export const MANAGEMENT_ROLES = accessPolicy.screens.management_console.roles as UserRole[];
// MSJ-495: partner space (lifecycle, checks, recent activity of the partner's organisations).
export const PARTNER_ROLES = accessPolicy.screens.partner_space.roles as UserRole[];
export const BUSINESS_TABS: readonly string[] = BUSINESS.map((i) => i.id);

/**
 * Secondary navigation ("More" on desktop, the phone menu after the primary items).
 * `role` is the role on screen (may be a demo profile); `realRole` and `permissions` belong to the account.
 * `supportStaff` (MSJ-332): the real account is an admin or an active support agent (services/leads.ts isSupportStaff).
 */
export function secondaryNav(role: UserRole | undefined, signedIn: boolean, realRole: UserRole | undefined = role, permissions: readonly string[] = [], supportStaff = false): NavGroup[] {
  const allowed = (items: NavItem[]) => items.filter((i) => featureAllowed(i.id, permissions));
  const groups: NavGroup[] = [{ title: 'Travel', titleKey: 'nav.groupTravel', items: TRAVEL_MORE.filter((i) => featureOn(i.id)) }];
  if (role && BUSINESS_ROLES.includes(role)) groups.push({ title: 'Business travel', titleKey: 'nav.groupBusiness', items: BUSINESS });
  const preview = allowed(PREVIEW);
  if (preview.length) groups.push({ title: 'In preview', titleKey: 'nav.groupPreview', items: preview });
  const company = allowed(COMPANY);
  if (company.length) groups.push({ title: 'Company', titleKey: 'nav.groupCompany', items: company });
  if (signedIn) {
    const account: NavItem[] = [
      { id: 'profile', label: 'My profile', key: 'nav.profile', icon: UserRound },
      { id: 'dashboard', label: 'Dashboard', key: 'nav.dashboard', icon: PieChart },
    ];
    // Consoles show real data, so they follow the account's real role, never a demo profile.
    if (realRole && MANAGEMENT_ROLES.includes(realRole)) account.push({ id: 'admin', label: realRole === 'admin' ? 'Admin' : 'Management', key: realRole === 'admin' ? 'nav.admin' : 'nav.management', icon: ShieldAlert });
    if (featureOn('partner') && realRole && PARTNER_ROLES.includes(realRole)) account.push({ id: 'partner', label: 'Partner space', key: 'nav.partner', icon: Store });
    if (featureAllowed('audit', permissions)) account.push({ id: 'audit', label: 'Audit', key: 'nav.audit', icon: ClipboardCheck });
    if (supportStaff && featureOn('leads')) account.push({ id: 'leads', label: 'Leads inbox', key: 'nav.leads', icon: Inbox });
    groups.push({ title: 'Account', titleKey: 'nav.groupAccount', items: account });
  }
  return groups;
}

/**
 * Whether a screen may be drawn for this role. The menu hides gated screens, and the app
 * also refuses to render them (NotFound), so they cannot be reached another way.
 */
export function canOpen(tab: string, role: UserRole | undefined, signedIn: boolean, realRole: UserRole | undefined = role, permissions: readonly string[] = [], supportStaff = false): boolean {
  if (!featureOn(tab)) return false;
  // MSJ-332: RLS decides which leads each person sees; the screen is drawn only for staff.
  if (tab === 'leads') return signedIn && supportStaff;
  if (BUSINESS.some((i) => i.id === tab)) return Boolean(role && BUSINESS_ROLES.includes(role));
  if (PREVIEW.some((i) => i.id === tab) || COMPANY.some((i) => i.id === tab) || tab === 'audit') {
    return signedIn && featureAllowed(tab, permissions);
  }
  if (tab === 'admin') return Boolean(signedIn && realRole && MANAGEMENT_ROLES.includes(realRole));
  if (tab === 'partner') return Boolean(signedIn && realRole && PARTNER_ROLES.includes(realRole));
  return true;
}

/**
 * ADR-019 step 3: each role subdomain shows only its own screens. The driver, partner and business subdomains keep
 * their space's screens and the account's profile in the menu; the traveller links stay on the main site. The admin
 * subdomain and the main site keep the full menu for now.
 */
/** business. is a separate product for company travel: its own top bar holds its four main screens. */
const BUSINESS_PRIMARY = ['spend', 'events', 'team', 'policy'];
/**
 * partner. is a separate product for riads, agencies, guides and shops (owner's ask 2026-12-19): its top bar holds the
 * partner's two jobs, the file with its offers, commission and terms (tab 'partner') and the bookings with the offer
 * photos (the console, /partner/manage); the menu keeps the profile.
 */
const PARTNER_PRIMARY: NavItem[] = [
  { id: 'partner', label: 'My file & terms', key: 'nav.partnerFile', icon: Store },
  { id: 'admin', label: 'Bookings & photos', key: 'nav.partnerBookings', icon: CalendarDays },
];
const SPACE_MENU: Partial<Record<Space, readonly string[]>> = {
  driver: ['admin', 'profile'],
  partner: ['profile'],
  business: [...BUSINESS.map((i) => i.id).filter((id) => !BUSINESS_PRIMARY.includes(id)), 'admin', 'profile'],
};

/** The links of the top bar on a host: business. and partner. have their own; none on driver. (the menu holds them). */
export function primaryNavFor(space: Space | undefined): NavItem[] {
  if (space === 'business') return BUSINESS.filter((i) => BUSINESS_PRIMARY.includes(i.id));
  if (space === 'partner') return PARTNER_PRIMARY;
  return space && SPACE_MENU[space] ? [] : PRIMARY_NAV;
}

/**
 * The spaces that are their own product, apart from the traveller site: their badge (the space's name), the screen
 * the logo and sign-out lead to, and the tab title. business. since 2026-12-14, partner. since 2026-12-19.
 */
export const OWN_PRODUCT_SPACES = {
  business: { nameKey: 'nav.groupBusiness', home: 'spend' },
  partner: { nameKey: 'nav.partner', home: 'partner' },
} as const satisfies Partial<Record<Space, { nameKey: Key; home: string }>>;

/** The own-product space a host serves (business or partner), or undefined on the traveller site, admin. and driver. */
export function ownProduct(space: Space | undefined): (typeof OWN_PRODUCT_SPACES)[keyof typeof OWN_PRODUCT_SPACES] | undefined {
  return space === 'business' || space === 'partner' ? OWN_PRODUCT_SPACES[space] : undefined;
}

/**
 * Whether a host shows the traveller features around the screens (trip draft, requests list, booking drawers, travel
 * assistant, destination search, install banner, Sahara shortcut, the site footer). business. (owner's ask 2026-12-14)
 * and partner. (2026-12-19) are kept apart from the traveller experience.
 */
export function travellerFeaturesOn(space: Space | undefined): boolean {
  return !ownProduct(space);
}

/** The menu groups narrowed to the screens of the subdomain's space (unchanged on the main site and admin.). */
export function scopeNavToSpace(groups: NavGroup[], space: Space | undefined): NavGroup[] {
  const keep = space && SPACE_MENU[space];
  if (!keep) return groups;
  return groups.map((g) => ({ ...g, items: g.items.filter((i) => keep.includes(i.id)) })).filter((g) => g.items.length > 0);
}

/**
 * Which tabs of the management console each space shows (by address: /driver, /partner/manage, /business/manage, or
 * their subdomains). The admin-only tabs (users, companies, applications, insights, IAM, leads, agents) stay in the
 * admin space. A chauffeur sees only their own console; an admin opening the driver space sees the driver list.
 */
export const SPACE_CONSOLE_TABS: Partial<Record<Space, readonly string[]>> = {
  driver: ['chauffeur', 'chauffeurs'],
  partner: ['overview', 'bookings', 'images'],
  business: ['overview', 'bookings', 'images'],
};

/** The console tabs to draw in a space: the account's tabs, narrowed to the space's (all of them in admin). */
export function consoleTabsFor<T extends string>(space: Space | undefined, tabs: readonly T[]): T[] {
  const keep = space && SPACE_CONSOLE_TABS[space];
  return keep ? tabs.filter((t) => keep.includes(t)) : [...tabs];
}
