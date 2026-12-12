import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Sparkles, User as UserIcon, Bot, LifeBuoy, Compass, Mail, ArrowLeft } from 'lucide-react';
import { supportAnswer, SUPPORT_EMAIL } from '../services/support';
import { aiService, ChatTurn, Source } from '../services/aiService';
import { useAuth } from '../hooks/useAuth';
import { RichText } from './atoms/RichText';
import { AiQuotaLine } from './atoms/AiQuotaLine';
import { track } from '../services/telemetry';
import { t as translate, useI18n, getLang, aiKey, type Lang } from '../services/i18n';
import { AI_ENABLED } from '../services/brand';
import { featureOn } from '../config/features';
// MSJ-332: loaded on first use, so the contact form and its strings stay out of the first bundle.
const ContactForm = React.lazy(() => import('./ContactForm').then((m) => ({ default: m.ContactForm })));

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  notice?: string;
}

import type { AssistantMode } from '../services/assistant';
export { openAssistant, type AssistantMode } from '../services/assistant';

const greeting = (mode: AssistantMode, name?: string, lang: Lang = getLang()): Message => ({
  id: 'welcome',
  role: 'assistant',
  content: translate(mode === 'advice' ? 'chat.greetAdvice' : 'chat.greetSupport', { name: name ? ` ${name.split(' ')[0]}` : '' }, lang),
});

/** The language the AI is asked to answer in (its prompt is in English). */
const AI_LANGUAGE: Record<Lang, string> = { en: 'English', fr: 'French', es: 'Spanish', ar: 'Arabic' };

export const TravelAssistant: React.FC = () => {
  const { currentUser } = useAuth();
  const { t, lang } = useI18n();
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<AssistantMode>('advice');
  const [threads, setThreads] = useState<Record<AssistantMode, Message[]>>({ advice: [greeting('advice')], support: [greeting('support')] });
  const messages = threads[mode];
  const setMessages = (update: (prev: Message[]) => Message[]) =>
    setThreads((th) => ({ ...th, [mode]: update(th[mode]) }));
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  // MSJ-332: the "Help & support" tab can switch to the contact form (submit_lead).
  const [contactOpen, setContactOpen] = useState(false);
  const showContact = mode === 'support' && contactOpen && featureOn('contact_form');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Untouched conversations follow the user's name and language.
  useEffect(() => {
    setThreads((th) => ({
      advice: th.advice.length === 1 ? [greeting('advice', currentUser?.name, lang)] : th.advice,
      support: th.support.length === 1 ? [greeting('support', currentUser?.name, lang)] : th.support,
    }));
  }, [currentUser?.name, lang]);

  useEffect(() => {
    const open = (e: Event) => {
      const d = (e as CustomEvent<{ mode?: AssistantMode; prefill?: string }>).detail ?? {};
      setMode(d.mode ?? 'advice');
      if (d.prefill) setInput(d.prefill);
      setIsOpen(true);
    };
    window.addEventListener('mat:open-assistant', open);
    return () => window.removeEventListener('mat:open-assistant', open);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = async (preset?: string) => {
    const question = (preset ?? input).trim();
    if (!question || isTyping) return;

    const history: ChatTurn[] = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role === 'user' ? 'user' : 'model', text: m.content }));
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: 'user', content: question }]);
    setInput('');
    setIsTyping(true);

    // Platform questions have exact answers: reply locally, instantly, even offline.
    const local = mode === 'support' ? supportAnswer(question, lang) : null;
    if (local) {
      track('chat_question', { ai: false, mode });
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: 'assistant', content: local }]);
      setIsTyping(false);
      return;
    }

    try {
      track('chat_question', { ai: true, mode });
      const asked = (mode === 'support'
        ? `I am a user of the Morocco AI Tour travel website and need help: ${question}. If it is about the website itself and you do not know, tell me to email ${SUPPORT_EMAIL}.`
        : question) + (lang === 'en' ? '' : `\n\n(Please answer in ${AI_LANGUAGE[lang]}.)`);
      const { data, notice } = await aiService.ask(asked, history);
      setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: 'assistant', content: data.text, sources: data.sources, notice }]);
    } catch (error) {
      console.error('Assistant failed:', error);
      setMessages((prev) => [...prev, {
        id: crypto.randomUUID(), role: 'assistant',
        content: t('chat.error'),
      }]);
    } finally {
      setIsTyping(false);
    }
  };

  const fabLabel = t(aiKey('chat.fab', AI_ENABLED));
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > 120);
  const [tripBar, setTripBar] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 120);
    const onTripBar = (e: Event) => setTripBar(Boolean((e as CustomEvent<boolean>).detail));
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('mat:tripbar', onTripBar);
    setTripBar(Boolean(document.querySelector('[data-trip-bar]')));
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('mat:tripbar', onTripBar); };
  }, []);
  // The label is a first-view hint: it also folds after a few seconds so it never sits on content for long.
  const [settled, setSettled] = useState(false);
  useEffect(() => { const id = window.setTimeout(() => setSettled(true), 6000); return () => window.clearTimeout(id); }, []);
  // MSJ-392: on phones the long label sat over the mood chips in the thumb zone, so the button starts compact
  // there, with a short visible word under the icon (never an unlabelled icon).
  const [isPhone] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 639px)').matches);
  const fabCollapsed = isPhone || scrolled || tripBar || settled;

  return (
    <>
      {/* Floating Action Button */}
      {/* MSJ-309: a visible label on first view that says the mode (offline answers while AI is off,
          CLAUDE.md rule 6), collapsing to the icon once the page scrolls or the trip bar needs the space. */}
      <motion.button
        id="floating-travel-assistant-btn"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(true)}
        aria-label={fabLabel}
        title={fabLabel}
        data-collapsed={fabCollapsed ? 'true' : 'false'}
        className={`fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] end-4 sm:bottom-6 sm:end-6 h-14 bg-slate-900 text-white rounded-full shadow-2xl flex items-center justify-center z-40 hover:bg-cedar transition-all ${fabCollapsed ? 'w-14 flex-col gap-0' : 'gap-2 ps-4 pe-5'}`}
      >
        <Sparkles className={`${fabCollapsed ? 'w-5 h-5' : 'w-6 h-6'} shrink-0`} aria-hidden="true" />
        {fabCollapsed
          ? <span aria-hidden="true" className="text-[10px] leading-none font-bold mt-0.5">{t('chat.fabShort')}</span>
          : <span className="text-sm font-bold whitespace-nowrap">{fabLabel}</span>}
      </motion.button>

      {/* Chat Window */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 end-4 sm:end-6 w-[calc(100vw-2rem)] sm:w-96 h-[min(500px,calc(100vh-8rem))] bg-white rounded-3xl shadow-2xl border border-slate-100 flex flex-col z-50 overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-gold" />
                </div>
                <div>
                  <h3 className="font-bold text-sm">{mode === 'advice' ? t('chat.titleAdvice') : t('chat.tabSupport')}</h3>
                  <p className="text-[10px] text-white/60">{mode === 'advice' ? t(aiKey('chat.subtitle', AI_ENABLED)) : t('chat.subSupport', { email: SUPPORT_EMAIL })}</p>
                </div>
              </div>
              <button 
                id="close-chat-btn"
                onClick={() => setIsOpen(false)}
                aria-label={t('chat.close')}
                className="p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div role="tablist" aria-label={t('chat.modeLabel')} className="grid grid-cols-2 bg-slate-900 px-3 pb-3 gap-2">
              {([['advice', t('chat.tabAdvice'), Compass], ['support', t('chat.tabSupport'), LifeBuoy]] as const).map(([id, label, Icon]) => (
                <button key={id} type="button" role="tab" aria-selected={mode === id} onClick={() => setMode(id)}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold ${mode === id ? 'bg-white text-slate-900' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}>
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              ))}
            </div>

            {showContact ? (
              <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
                <button type="button" onClick={() => setContactOpen(false)}
                  className="mb-3 flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900">
                  <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" /> {t('chat.backToChat')}
                </button>
                <React.Suspense fallback={null}><ContactForm compact /></React.Suspense>
              </div>
            ) : (<>
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
              {messages.map((msg) => (
                <div 
                  key={msg.id} 
                  className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                    msg.role === 'user' ? 'bg-slate-200 text-slate-600' : 'bg-gold/20 text-gold-deep'
                  }`}>
                    {msg.role === 'user' ? <UserIcon className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                  </div>
                  <div className={`max-w-[75%] p-3 rounded-2xl text-sm ${
                    msg.role === 'user' 
                      ? 'bg-slate-900 text-white rounded-tr-sm' 
                      : 'bg-white border border-slate-100 text-slate-700 rounded-tl-sm shadow-sm'
                  }`}>
                    <RichText text={msg.content} />
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 space-y-0.5">
                        {msg.sources.filter((s) => /^https?:\/\//.test(s.uri)).slice(0, 3).map((s) => (
                          <a key={s.uri} href={s.uri} target="_blank" rel="noopener noreferrer" className="block truncate underline hover:text-gold">
                            {s.title || s.uri}
                          </a>
                        ))}
                      </div>
                    )}
                    {msg.notice && <p className="mt-2 text-[11px] italic text-slate-400">{msg.notice}</p>}
                  </div>
                </div>
              ))}
              {isTyping && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-gold/20 text-gold-deep flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="bg-white border border-slate-100 p-4 rounded-2xl rounded-tl-sm shadow-sm flex gap-1">
                    <motion.div className="w-2 h-2 bg-slate-300 rounded-full" animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0 }} />
                    <motion.div className="w-2 h-2 bg-slate-300 rounded-full" animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.2 }} />
                    <motion.div className="w-2 h-2 bg-slate-300 rounded-full" animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 0.6, delay: 0.4 }} />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-4 bg-white border-t border-slate-100">
              {mode === 'support' && featureOn('contact_form') && (
                <button type="button" onClick={() => setContactOpen(true)}
                  className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" /> {t('chat.writeTeam')}
                </button>
              )}
              {messages.length <= 1 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {t(mode === 'support' ? 'chat.sugSupport' : 'chat.sugAdvice').split('|').map((q) => (
                    <button key={q} type="button" onClick={() => handleSend(q)}
                      className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold hover:bg-slate-200">{q}</button>
                  ))}
                </div>
              )}
              <form 
                onSubmit={(e) => { e.preventDefault(); void handleSend(); }}
                className="flex items-center gap-2"
              >
                <input
                  id="chat-input"
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={mode === 'advice' ? t('chat.placeholderAdvice') : t('chat.placeholderSupport')}
                  aria-label={mode === 'advice' ? t('chat.placeholderAdvice') : t('chat.placeholderSupport')}
                  className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent text-sm"
                />
                <button
                  id="chat-submit"
                  type="submit"
                  disabled={!input.trim() || isTyping}
                  aria-label={t('chat.send')}
                  className="p-3 bg-slate-900 text-white rounded-xl hover:bg-gold transition-colors disabled:opacity-50 disabled:hover:bg-slate-900"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
              <p className="mt-2 text-[11px] text-slate-500">{t('chat.privacyNote')}</p>
              {mode === 'advice' && <AiQuotaLine signedIn={!!currentUser} />}
            </div>
            </>)}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
