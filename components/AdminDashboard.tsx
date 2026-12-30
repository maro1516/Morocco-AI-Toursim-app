
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, Calendar, ShieldAlert, TrendingUp, Search, Filter, 
  MoreVertical, CheckCircle2, XCircle, AlertCircle, Trash2, Edit2,
  Download, PieChart, BarChart3, ArrowUpRight, ArrowDownRight, Plus,
  ShieldCheck
} from 'lucide-react';
import BookingTypeIcon from './atoms/BookingTypeIcon';
import { dataService, StallApplication } from '../services/dataService';
import { bookingMix, confirmedRevenue, monthlySeries, toCsv } from '../services/analytics';
import { User, Booking, USER_ROLES } from '../types';
import { 
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, Cell
} from 'recharts';
import { ImageEditor } from './ImageEditor';
import { AdminInsights } from './AdminInsights';
import { AdminCompanies } from './AdminCompanies';
import { AdminHiddenGem } from './AdminHiddenGem';
import { AdminIam } from './AdminIam';
import { featureAllowed, featureOn } from '../config/features';
import { LeadsInbox } from './LeadsInbox';
import { AdminSupportAgents } from './AdminSupportAgents';
import { useSupportI18n } from '../services/i18nSupport';
import { AdminChauffeurs } from './AdminChauffeurs';
import { ChauffeurConsole } from './ChauffeurConsole';
import { useChauffeurI18n } from '../services/i18nChauffeur';
import { can } from '../services/iam';
import { consoleTabsFor } from '../services/navigation';
import { currentAppPath, spaceOfPath, spacePathFor } from '../services/route';
import { toBrowserUrl } from '../services/spaceHost';
import { useI18n } from '../services/i18n';

type AdminTab = 'overview' | 'insights' | 'users' | 'companies' | 'bookings' | 'applications' | 'images' | 'iam' | 'leads' | 'agents' | 'chauffeur' | 'chauffeurs';

const ROLE_TAB_ACCESS: Record<string, AdminTab[]> = {
  admin: ['overview', 'insights', 'users', 'companies', 'bookings', 'applications', 'images', 'chauffeurs'],
  // Car rental with a chauffeur: the driver manages only their own profile, offers and requests (RLS).
  chauffeur: ['chauffeur'],
  artisan: ['bookings', 'images'],
  hotel_manager: ['bookings', 'images'],
  trip_planner: ['overview', 'images'],
  agency_manager: ['overview', 'bookings', 'images'],
  travel_manager: ['overview', 'bookings', 'images'],
};

export const AdminDashboard: React.FC<{
  user: User | null;
  onShowNotification?: (message: string, type?: any) => void;
}> = ({ user: currentUser, onShowNotification }) => {
  const roleTabs: AdminTab[] = (currentUser && ROLE_TAB_ACCESS[currentUser.role]) || ['overview'];
  // MSJ-291: the IAM tab follows the account's IAM permission (admin only), not the role name.
  const perms = currentUser?.permissions ?? [];
  // ADR-019 step 3: the driver, partner and business spaces show only their own tabs (see SPACE_CONSOLE_TABS).
  const space = spaceOfPath(currentAppPath());
  const availableTabs: AdminTab[] = consoleTabsFor(space, [
    ...roleTabs,
    ...(featureAllowed('admin.iam', perms) ? ['iam' as const] : []),
    // MSJ-332: leads inbox and support agents (migration 033), opened by IAM permissions.
    ...(featureOn('leads') && can(currentUser, 'leads.read_all') ? ['leads' as const] : []),
    ...(featureAllowed('admin.agents', perms) ? ['agents' as const] : []),
  ]);
  const { st } = useSupportI18n();
  const [activeTab, setActiveTab] = useState<AdminTab>(availableTabs[0]);
  const [users, setUsers] = useState<User[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [applications, setApplications] = useState<StallApplication[]>([]);
  const isAdmin = currentUser?.role === 'admin';
  const { ct } = useChauffeurI18n();
  const { t } = useI18n();

  const load = async () => {
    const tasks: Promise<unknown>[] = [dataService.getBookings().then(setBookings)];
    if (isAdmin) {
      tasks.push(dataService.listUsers().then(setUsers), dataService.listStallApplications().then(setApplications));
    }
    const results = await Promise.allSettled(tasks);
    results.forEach((r) => r.status === 'rejected' && onShowNotification?.(String(r.reason?.message ?? r.reason), 'error'));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role]);

  const handleUpdateBooking = async (id: string, status: 'confirmed' | 'cancelled') => {
    try {
      await dataService.updateBookingStatus(id, status);
      setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
      onShowNotification?.(`Booking ${status}`, 'success');
    } catch (err) {
      onShowNotification?.(err instanceof Error ? err.message : 'Could not update the booking.', 'error');
    }
  };

  const handleUpdateUserRole = async (id: string, newRole: User['role']) => {
    try {
      await dataService.setUserRole(id, newRole);
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role: newRole } : u)));
      onShowNotification?.(`Role updated to ${newRole.replace('_', ' ')}`, 'success');
    } catch (err) {
      onShowNotification?.(err instanceof Error ? err.message : 'Could not update the role.', 'error');
    }
  };

  const handleReview = async (app: StallApplication, approve: boolean) => {
    try {
      await dataService.reviewStallApplication(app, approve);
      setApplications((prev) => prev.map((a) => (a.id === app.id ? { ...a, status: approve ? 'approved' : 'rejected' } : a)));
      onShowNotification?.(approve ? `${app.stallName} is now live in the Bazaar` : `${app.stallName} was declined`, 'success');
    } catch (err) {
      onShowNotification?.(err instanceof Error ? err.message : 'Could not review the application.', 'error');
    }
  };

  const handleExport = () => {
    const csv = toCsv(bookings.map((b) => ({
      id: b.id, item: b.itemName, type: b.type, date: b.date, amount: b.amount, status: b.status, customer: b.customerName,
    })));
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `bookings-${new Date().toISOString().slice(0, 10)}.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredBookings = bookings.filter(b => {
    const matchesSearch = b.customerName?.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         b.itemName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || b.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const pendingApplications = applications.filter((a) => a.status === 'pending').length;
  const stats = [
    { label: 'Confirmed Revenue', value: `$${confirmedRevenue(bookings).toLocaleString()}`, icon: TrendingUp, color: 'text-emerald-500', bg: 'bg-emerald-50' },
    { label: 'Total Users', value: isAdmin ? users.length : '—', icon: Users, color: 'text-blue-500', bg: 'bg-blue-50' },
    { label: 'Pending Bookings', value: bookings.filter(b => b.status === 'pending').length, icon: Calendar, color: 'text-amber-500', bg: 'bg-amber-50' },
    { label: 'Pending Applications', value: isAdmin ? pendingApplications : '—', icon: ShieldAlert, color: 'text-rose-500', bg: 'bg-rose-50' },
  ];
  const series = monthlySeries(bookings);
  const mix = bookingMix(bookings);

  // The account opened another role's space (a chauffeur on partner.…): point to its own space instead of an empty console.
  if (availableTabs.length === 0) {
    const own = typeof window === 'undefined' ? null : toBrowserUrl(spacePathFor('admin', currentUser?.role) ?? '/', window.location.hostname);
    return (
      <div className="max-w-md mx-auto my-24 px-6 text-center" data-testid="console-other-space">
        <h2 className="text-2xl font-serif font-bold text-slate-900">{t('space.otherAccount')}</h2>
        {own && <a href={own.url} className="btn-primary inline-flex mt-6 min-h-[48px] px-8 items-center">{t('space.openOwn')}</a>}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-6">
        <div>
          {/* partner. is its own product (owner's ask 2026-12-19): the console reads as the partner's bookings, not the platform's. */}
          <h2 className="text-4xl font-serif font-bold text-slate-900 mb-2">
            {space === 'partner' ? t('nav.partnerBookings') : currentUser?.role === 'admin' ? 'Admin Command Center' : 'Management Center'}
          </h2>
          <p className="text-slate-600">{space === 'partner' ? t('console.partnerIntro') : 'Oversee the Morocco AI Tour ecosystem and manage platform growth.'}</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleExport} disabled={!bookings.length} className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all disabled:opacity-50">
            <Download className="w-4 h-4" /> Export bookings (CSV)
          </button>
        </div>
      </div>

      <div className="flex gap-2 p-1 bg-slate-100 rounded-2xl w-fit mb-10 overflow-x-auto max-w-full">
        {availableTabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-2.5 rounded-xl text-sm font-bold capitalize transition-all whitespace-nowrap ${
              activeTab === tab 
                ? 'bg-white text-slate-900 shadow-sm' 
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab === 'iam' ? 'IAM & environments' : tab === 'leads' ? st('tab.leads') : tab === 'agents' ? st('tab.agents') : tab === 'chauffeur' ? ct('tab.chauffeur') : tab === 'chauffeurs' ? ct('tab.chauffeurs') : tab === 'images' && space === 'partner' ? t('console.offerPhotos') : tab}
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
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {stats.map((stat, i) => (
                <div key={i} className="bg-white p-6 rounded-[32px] shadow-sm border border-slate-100">
                  <div className={`w-12 h-12 ${stat.bg} ${stat.color} rounded-2xl flex items-center justify-center mb-4`}>
                    <stat.icon className="w-6 h-6" />
                  </div>
                  <div className="text-sm text-slate-500 mb-1">{stat.label}</div>
                  <div className="flex items-end gap-2">
                    <div className="text-2xl font-black text-slate-900">{stat.value}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
                <div className="flex justify-between items-center mb-8">
                  <h3 className="text-xl font-bold">Revenue & Bookings</h3>
                  <div className="flex gap-4">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-gold" />
                      <span className="text-xs text-slate-500">Revenue</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full bg-cedar" />
                      <span className="text-xs text-slate-500">Bookings</span>
                    </div>
                  </div>
                </div>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={series}>
                      <defs>
                        <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#C8A25A" stopOpacity={0.1}/>
                          <stop offset="95%" stopColor="#C8A25A" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}
                      />
                      <Area type="monotone" dataKey="revenue" stroke="#C8A25A" strokeWidth={3} fillOpacity={1} fill="url(#colorRevenue)" />
                      <Area type="monotone" dataKey="bookings" stroke="#5A5A40" strokeWidth={3} fill="transparent" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100">
                <h3 className="text-xl font-bold mb-8">Category Distribution</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={mix}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                      <Tooltip 
                        contentStyle={{ borderRadius: '20px', border: 'none', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)' }}
                      />
                      <Bar dataKey="value" radius={[10, 10, 0, 0]}>
                        {[0, 1, 2].map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={['#C8A25A', '#5A5A40', '#8B4513'][index]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'users' && (
          <motion.div
            key="users"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden"
          >
            <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
              <div className="relative w-full md:w-96">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search users by name or email..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:border-gold transition-all"
                />
              </div>
              <div className="flex gap-2">
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-widest">
                    <th className="px-8 py-4">User</th>
                    <th className="px-8 py-4">Role</th>
                    <th className="px-8 py-4">Roles held</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-3">
                          <img src={user.avatar} className="w-10 h-10 rounded-full border border-slate-100" />
                          <div>
                            <div className="font-bold text-slate-900">{user.name}</div>
                            <div className="text-xs text-slate-500">{user.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-2">
                          {user.isSuperAdmin ? (
                            <span className="px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider bg-rose-100 text-rose-800">Super admin</span>
                          ) : (<>
                          <select
                            defaultValue={user.role}
                            id={`role-select-${user.id}`}
                            aria-label={`Role of ${user.name}`}
                            disabled={user.role === 'admin' && !currentUser?.isSuperAdmin}
                            className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider outline-none cursor-pointer ${
                              user.role === 'admin' ? 'bg-rose-50 text-rose-600' : 
                              user.role === 'artisan' ? 'bg-gold/10 text-gold-deep' : 
                              user.role === 'hotel_manager' ? 'bg-emerald-50 text-emerald-600' :
                              'bg-blue-50 text-blue-600'
                            }`}
                          >
                            {USER_ROLES.map((role) => (
                              <option key={role} value={role} disabled={role === 'admin' && !currentUser?.isSuperAdmin}>
                                {role.replace(/_/g, ' ').toUpperCase()}
                              </option>
                            ))}
                          </select>
                          <button 
                            onClick={() => {
                              const select = document.getElementById(`role-select-${user.id}`) as HTMLSelectElement;
                              const role = USER_ROLES.find((r) => r === select.value);
                              if (role) handleUpdateUserRole(user.id, role);
                            }}
                            className="p-1.5 bg-slate-900 text-white rounded-lg hover:bg-gold transition-all"
                            title="Validate Role Change"
                            aria-label={`Save role of ${user.name}`}
                            disabled={user.role === 'admin' && !currentUser?.isSuperAdmin}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          </>)}
                        </div>
                      </td>
                      <td className="px-8 py-5 text-xs text-slate-500">
                        {(user.roles ?? [user.role]).map((r) => r.replace(/_/g, ' ')).join(', ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {activeTab === 'bookings' && (
          <motion.div
            key="bookings"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-white rounded-[40px] shadow-sm border border-slate-100 overflow-hidden"
          >
            <div className="p-8 border-b border-slate-100 flex flex-col md:flex-row justify-between items-center gap-4">
              <div className="flex gap-2">
                {['all', 'pending', 'confirmed', 'cancelled'].map((status) => (
                  <button
                    key={status}
                    onClick={() => setFilterStatus(status)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold capitalize transition-all ${
                      filterStatus === status 
                        ? 'bg-slate-900 text-white shadow-md' 
                        : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
              <div className="relative w-full md:w-72">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search bookings..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-xl focus:outline-none focus:border-gold transition-all"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-widest">
                    <th className="px-8 py-4">Customer</th>
                    <th className="px-8 py-4">Item</th>
                    <th className="px-8 py-4">Amount</th>
                    <th className="px-8 py-4">Status</th>
                    <th className="px-8 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filteredBookings.map((booking) => (
                    <tr key={booking.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-8 py-5">
                        <div className="font-bold text-slate-900">{booking.customerName}</div>
                        <div className="text-xs text-slate-500">{new Date(booking.date).toLocaleDateString()}</div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-sm">
                            <BookingTypeIcon type={booking.type} />
                          </div>
                          <div className="text-sm font-medium text-slate-700">{booking.itemName}</div>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="font-bold text-slate-900">${booking.amount}</div>
                      </td>
                      <td className="px-8 py-5">
                        <span className={`px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                          booking.status === 'confirmed' ? 'bg-emerald-50 text-emerald-600' : 
                          booking.status === 'pending' ? 'bg-amber-50 text-amber-600' : 
                          'bg-rose-50 text-rose-600'
                        }`}>
                          {booking.status}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-right">
                        {booking.status === 'pending' && (
                          <div className="flex justify-end gap-2">
                            <button 
                              onClick={() => handleUpdateBooking(booking.id, 'confirmed')}
                              className="p-2 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-100 transition-all"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleUpdateBooking(booking.id, 'cancelled')}
                              className="p-2 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 transition-all"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {activeTab === 'companies' && (
          <motion.div key="companies" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <AdminCompanies onNotify={onShowNotification} />
            {/* MSJ-248: a person picks the weekly hidden gem. */}
            <div className="mt-6"><AdminHiddenGem onNotify={onShowNotification} /></div>
          </motion.div>
        )}

        {activeTab === 'iam' && (
          <motion.div key="iam" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <AdminIam canManage={can(currentUser, 'iam.manage')} onNotify={onShowNotification} />
          </motion.div>
        )}

        {activeTab === 'leads' && (
          <motion.div key="leads" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <LeadsInbox user={currentUser} embedded />
          </motion.div>
        )}

        {activeTab === 'agents' && (
          <motion.div key="agents" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <AdminSupportAgents />
          </motion.div>
        )}

        {activeTab === 'chauffeur' && (
          <motion.div key="chauffeur" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <ChauffeurConsole user={currentUser} onNotify={onShowNotification} />
          </motion.div>
        )}

        {activeTab === 'chauffeurs' && isAdmin && (
          <motion.div key="chauffeurs" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <AdminChauffeurs onNotify={onShowNotification} />
          </motion.div>
        )}

        {activeTab === 'insights' && (
          <motion.div key="insights" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <AdminInsights />
          </motion.div>
        )}
        {activeTab === 'applications' && (
          <motion.div
            key="applications"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {applications.length === 0 && (
              <div className="col-span-full bg-white p-10 rounded-[40px] border border-slate-100 text-center text-slate-500">
                No seller applications yet.
              </div>
            )}
            {applications.map((app) => (
              <div key={app.id} className="bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 flex flex-col">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <div className="text-xs font-bold text-gold uppercase tracking-widest">{app.kind}{app.city ? ` · ${app.city}` : ''}</div>
                    <h4 className="text-lg font-bold text-slate-900">{app.stallName}</h4>
                    <div className="text-sm text-slate-500">{app.ownerName}{app.contactEmail ? ` · ${app.contactEmail}` : ''}</div>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-1 rounded-lg uppercase ${
                    app.status === 'pending' ? 'bg-amber-50 text-amber-600' : app.status === 'approved' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'
                  }`}>{app.status}</span>
                </div>
                <p className="text-sm text-slate-600 mb-6 leading-relaxed flex-1">{app.description}</p>
                {app.status === 'pending' && (
                  <div className="flex gap-2 pt-4 border-t border-slate-50">
                    <button onClick={() => handleReview(app, true)} className="flex-1 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 flex items-center justify-center gap-1">
                      <CheckCircle2 className="w-4 h-4" /> Approve
                    </button>
                    <button onClick={() => handleReview(app, false)} className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-200 flex items-center justify-center gap-1">
                      <XCircle className="w-4 h-4" /> Decline
                    </button>
                  </div>
                )}
              </div>
            ))}
          </motion.div>
        )}
        {activeTab === 'images' && (
          <motion.div
            key="images"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <ImageEditor user={currentUser} />
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
};
