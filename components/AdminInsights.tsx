import React, { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Cpu, Users } from 'lucide-react';
import { dataService } from '../services/dataService';

type Insights = Awaited<ReturnType<typeof dataService.getAdminInsights>>;

const STEPS: [string, string][] = [
  ['page_view', 'Visited'], ['destination_opened', 'Opened a destination'], ['chat_question', 'Asked the assistant'],
  ['itinerary_generated', 'Generated an itinerary'], ['sign_up', 'Signed up'], ['itinerary_saved', 'Saved a trip'],
  ['booking_requested', 'Requested a booking'], ['seller_applied', 'Applied as a seller'], ['expense_submitted', 'Submitted an expense'],
];

/** Admin view of real usage: no number on this page is typed in by hand. */
export const AdminInsights: React.FC = () => {
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    dataService.getAdminInsights(30).then(setData).catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);

  if (error) return <p role="alert" className="text-rose-600 text-sm">{error}</p>;
  if (!data) return <p className="text-slate-500 text-sm">Loading insights…</p>;

  const sessions = (name: string) => data.funnel.find((f) => f.name === name)?.sessions ?? 0;
  const visitors = Math.max(1, sessions('page_view'));
  const m = data.metrics;
  const card = (icon: React.ReactNode, label: string, value: React.ReactNode) => (
    <div className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm">
      <div className="text-gold mb-3">{icon}</div>
      <div className="text-sm text-slate-500">{label}</div>
      <div className="text-2xl font-black text-slate-900">{value}</div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {card(<Users className="w-6 h-6" />, 'Accounts', m.users)}
        {card(<Activity className="w-6 h-6" />, 'AI calls (30 days)', m.ai_calls_30d)}
        {card(<Cpu className="w-6 h-6" />, 'AI cost (30 days)', data.cost.est_cost_usd == null ? 'Set price' : `$${data.cost.est_cost_usd}`)}
        {card(<AlertTriangle className="w-6 h-6" />, 'Recent errors', data.errors.length)}
      </div>

      <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
        <h3 className="text-xl font-bold mb-1">Journey funnel (last 30 days)</h3>
        <p className="text-sm text-slate-500 mb-6">Sessions reaching each step; only visitors who accepted analytics are counted.</p>
        <ul className="space-y-3">
          {STEPS.map(([name, label]) => {
            const n = sessions(name);
            return (
              <li key={name}>
                <div className="flex justify-between text-sm mb-1"><span>{label}</span><span className="font-bold">{n}</span></div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden" role="presentation">
                  <div className="h-full bg-gold" style={{ width: `${Math.min(100, (n / visitors) * 100)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
        <h3 className="text-xl font-bold mb-4">AI usage and cost</h3>
        <p className="text-sm text-slate-600">
          {data.cost.calls} calls · {data.cost.tokens.toLocaleString()} tokens · {data.cost.signed_in_users} signed-in users · {data.cost.guest_keys} guest devices.{' '}
          {data.cost.usd_per_million_tokens == null
            ? 'Cost appears once the price per million tokens is set in app_settings (ai_usd_per_million_tokens).'
            : `Estimated $${data.cost.est_cost_usd} total, $${data.cost.est_cost_per_user_usd ?? 0} per active user.`}
        </p>
      </section>

      <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
        <h3 className="text-xl font-bold mb-1">Weekly metrics (last 8 weeks)</h3>
        <p className="text-sm text-slate-500 mb-4">Activation: new users who saved a trip or sent a request within 7 days. Retained: active this week and the week before. Revenue column counts confirmed booking requests only; no payment is taken on the platform.</p>
        <div tabIndex={0} className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead className="text-slate-500"><tr>
              {['Week of', 'New users', 'Activated', 'Sessions (consented)', 'Plans generated', 'Requests', 'Confirmed', 'Confirmed MAD', 'Active', 'Retained', 'AI tokens', 'Feedback'].map((h) => <th key={h} scope="col" className="px-2 py-2 text-start font-semibold whitespace-nowrap">{h}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.weekly.map((w) => (
                <tr key={w.week_start}>
                  <th scope="row" className="px-2 py-2 text-start font-medium whitespace-nowrap">{w.week_start}</th>
                  {[w.new_users, w.activated_users, w.consented_sessions, w.itineraries_generated, w.booking_requests, w.bookings_confirmed, w.confirmed_amount, w.active_users, w.retained_users, w.ai_tokens].map((v, i) => <td key={i} className="px-2 py-2">{Number(v).toLocaleString()}</td>)}
                  <td className="px-2 py-2 whitespace-nowrap">{w.feedback_count ? `${w.feedback_count} · ★ ${w.feedback_avg}` : '0'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
        <h3 className="text-xl font-bold mb-4">Latest feedback</h3>
        {data.feedback.length === 0 ? <p className="text-sm text-slate-500">No feedback yet.</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {data.feedback.map((f) => (
              <li key={f.id} className="py-3">
                <div className="font-medium text-slate-900"><span aria-label={`${f.rating} out of 5`}>{'★'.repeat(f.rating)}{'☆'.repeat(5 - f.rating)}</span> {f.message && <span className="font-normal text-slate-700 break-words">· {f.message}</span>}</div>
                <div className="text-xs text-slate-500">{new Date(f.created_at).toLocaleString()} · {f.path ?? ''}</div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm">
        <h3 className="text-xl font-bold mb-4">Latest client errors</h3>
        {data.errors.length === 0 ? <p className="text-sm text-slate-500">No errors reported. 🎉</p> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {data.errors.map((e) => (
              <li key={e.id} className="py-3">
                <div className="font-medium text-slate-900 break-words">{e.message}</div>
                <div className="text-xs text-slate-500">{new Date(e.created_at).toLocaleString()} · {e.release ?? 'unknown release'} · {e.url ?? ''}</div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
};
