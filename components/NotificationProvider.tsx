import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, AlertCircle, Info, Bell, Clock } from 'lucide-react';
import { supabase } from '../services/supabaseClient';
import { subscribeSession } from '../services/session';
import { useI18n } from '../services/i18n';
import { useMenu } from '../hooks/useMenu';

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
  timestamp: string;
  read?: boolean;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Omit<Notification, 'id' | 'timestamp'>) => void;
  markAsRead: (id: string) => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

/** How long a toast stays on screen before it leaves by itself. */
export const TOAST_DURATION_MS = 5000;
const MAX_TOASTS = 3;

export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  // Toasts are tracked apart from the bell history: each one owns a timer (see ToastItem),
  // so leaving the screen never depends on the read flag.
  const [toastIds, setToastIds] = useState<string[]>([]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAsRead = useCallback((id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToastIds(prev => prev.filter(x => x !== id));
    markAsRead(id);
  }, [markAsRead]);

  const addNotification = useCallback((notif: Omit<Notification, 'id' | 'timestamp'>) => {
    const id = crypto.randomUUID();
    const newNotif: Notification = {
      ...notif,
      id,
      timestamp: new Date().toISOString(),
      read: false
    };
    setNotifications(prev => [newNotif, ...prev].slice(0, 50));
    setToastIds(prev => [id, ...prev].slice(0, MAX_TOASTS));
  }, []);

  const clearAll = () => {
    setNotifications([]);
    setToastIds([]);
  };

  const visibleToasts = toastIds
    .map(id => notifications.find(n => n.id === id))
    .filter((n): n is Notification => !!n && !n.read);

  // Live notifications for the signed-in user (Supabase Realtime; RLS limits rows to that user or everyone).
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    const unsubscribe = subscribeSession((user) => {
      if (channel) supabase.removeChannel(channel);
      channel = null;
      if (!user) return;
      channel = supabase
        .channel(`notifications-${user.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, ({ new: row }) => {
          const r = row as { title: string; message: string; type: Notification['type'] };
          addNotification({ title: r.title, message: r.message, type: r.type });
        })
        .subscribe();
    });
    return () => {
      unsubscribe();
      if (channel) supabase.removeChannel(channel);
    };
  }, [addNotification]);

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, addNotification, markAsRead, clearAll }}>
      {children}
      <NotificationToast notifications={visibleToasts} onDismiss={dismissToast} />
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotifications must be used within a NotificationProvider');
  return context;
};

/** Starts the toast's own countdown on mount and clears it on unmount. */
const ToastTimer: React.FC<{ id: string; onExpire: (id: string) => void }> = ({ id, onExpire }) => {
  useEffect(() => {
    const timer = setTimeout(() => onExpire(id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [id, onExpire]);
  return null;
};

const NotificationToast: React.FC<{ notifications: Notification[], onDismiss: (id: string) => void }> = ({ notifications, onDismiss }) => {
  const { t } = useI18n();
  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none">
      <AnimatePresence>
        {notifications.map((notif) => (
          <motion.div
            key={notif.id}
            initial={{ opacity: 0, x: 50, scale: 0.9 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="pointer-events-auto group bg-white rounded-2xl shadow-xl border border-slate-200/60 p-3 max-w-sm flex gap-3 items-center"
          >
            <ToastTimer id={notif.id} onExpire={onDismiss} />
            <div className={`p-2 rounded-xl shrink-0 ${
              notif.type === 'success' ? 'bg-emerald-500 text-white' :
              notif.type === 'error' ? 'bg-rose-500 text-white' :
              notif.type === 'warning' ? 'bg-amber-500 text-white' :
              'bg-blue-500 text-white'
            }`}>
              {notif.type === 'success' && <CheckCircle2 className="w-4 h-4" />}
              {notif.type === 'error' && <AlertCircle className="w-4 h-4" />}
              {notif.type === 'warning' && <AlertCircle className="w-4 h-4" />}
              {notif.type === 'info' && <Info className="w-4 h-4" />}
            </div>
            <div className="flex-1 min-w-48 pr-4">
              <h4 className="text-sm font-bold text-slate-800 leading-tight">{notif.title}</h4>
              <p className="text-xs text-slate-600 mt-0.5 line-clamp-1 group-hover:line-clamp-3 transition-all duration-300">{notif.message}</p>
            </div>
            {/* MSJ-211 follow-up: the dismiss button needs a name (axe button-name), 3:1 icon contrast and a 32 px target. */}
            <button 
              type="button"
              onClick={() => onDismiss(notif.id)}
              aria-label={`${t('common.close')}: ${notif.title}`}
              className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors ml-auto shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export const NotificationBell: React.FC = () => {
  const { unreadCount, notifications, markAsRead, clearAll } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useMenu('notifications', isOpen, setIsOpen);

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label="Notifications"
        className="relative p-2 text-slate-600 hover:bg-slate-100 rounded-xl transition-all"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center rounded-full border-2 border-white">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 mt-2 w-96 bg-white/80 backdrop-blur-xl rounded-[32px] shadow-2xl border border-white/20 z-50 overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-white/50">
                <div>
                  <h3 className="font-bold text-slate-900 text-lg">Notifications</h3>
                  <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">{unreadCount} unread messages</p>
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={() => notifications.forEach(n => markAsRead(n.id))}
                    className="text-[10px] font-bold text-gold hover:text-cedar uppercase tracking-wider transition-colors"
                  >
                    Mark all read
                  </button>
                  <button 
                    onClick={clearAll}
                    className="text-[10px] font-bold text-slate-400 hover:text-slate-600 uppercase tracking-wider transition-colors"
                  >
                    Clear All
                  </button>
                </div>
              </div>
              <div className="max-h-[450px] overflow-y-auto no-scrollbar">
                {notifications.length === 0 ? (
                  <div className="p-12 text-center">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                      <Bell className="w-8 h-8 text-slate-200" />
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 mb-1">All caught up!</h4>
                    <p className="text-xs text-slate-400">No new notifications at the moment.</p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <motion.div 
                      layout
                      key={notif.id}
                      onClick={() => markAsRead(notif.id)}
                      className={`p-5 border-b border-slate-50 last:border-0 cursor-pointer transition-all hover:bg-white/60 ${notif.read ? 'opacity-60' : 'bg-gold/5'}`}
                    >
                      <div className="flex gap-4">
                        <div className={`mt-1 w-10 h-10 rounded-2xl shrink-0 flex items-center justify-center ${
                          notif.type === 'success' ? 'bg-emerald-100 text-emerald-600' :
                          notif.type === 'error' ? 'bg-rose-100 text-rose-600' :
                          notif.type === 'warning' ? 'bg-amber-100 text-amber-600' :
                          'bg-blue-100 text-blue-600'
                        }`}>
                          {notif.type === 'success' && <CheckCircle2 className="w-5 h-5" />}
                          {notif.type === 'error' && <AlertCircle className="w-5 h-5" />}
                          {notif.type === 'warning' && <AlertCircle className="w-5 h-5" />}
                          {notif.type === 'info' && <Info className="w-5 h-5" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start mb-1">
                            <h4 className="text-sm font-bold text-slate-900 truncate pr-2">{notif.title}</h4>
                            {!notif.read && <div className="w-2 h-2 bg-gold rounded-full shrink-0 mt-1.5" />}
                          </div>
                          <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">{notif.message}</p>
                          <div className="flex items-center gap-2 mt-3">
                            <Clock className="w-3 h-3 text-slate-300" />
                            <span className="text-[10px] font-medium text-slate-400">
                              {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
              {notifications.length > 0 && (
                <div className="p-4 bg-slate-50/50 border-t border-slate-100 text-center">
                  <button className="text-[10px] font-bold text-slate-500 hover:text-slate-900 uppercase tracking-widest transition-colors">
                    View All Activity
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};
