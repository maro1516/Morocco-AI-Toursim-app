import React from 'react';
import { BookOpen, CheckCircle2, Circle } from 'lucide-react';

// Internal page for the admin profile: the business model decided on 2026-12-01 (ADR-010)
// and the functional specification (cahier des charges fonctionnel) of what is built today.
// Only facts about the product and decisions taken: no invented figures, prices or partners.

const Section: React.FC<{ id: string; title: string; children: React.ReactNode }> = ({ id, title, children }) => (
  <section aria-labelledby={id} className="rounded-3xl border border-slate-100 bg-white p-6 md:p-8">
    <h2 id={id} className="text-xl md:text-2xl font-serif font-bold text-slate-900">{title}</h2>
    <div className="mt-4 space-y-3 text-sm md:text-base leading-relaxed text-slate-700">{children}</div>
  </section>
);

const List: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
  <ul className="list-disc space-y-1.5 ps-5">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
);

const Table: React.FC<{ head: string[]; rows: string[][] }> = ({ head, rows }) => (
  <div className="overflow-x-auto rounded-2xl border border-slate-100">
    <table className="w-full text-start text-sm">
      <thead className="bg-slate-50 text-slate-500"><tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-2.5 text-start font-semibold">{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-slate-100">{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className={`px-4 py-2.5 align-top ${i === 0 ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>{c}</td>)}</tr>)}</tbody>
    </table>
  </div>
);

const VALIDATION: { step: string; done: boolean }[] = [
  { step: 'Talk to 10 agencies, riads or bazaar sellers about what they would pay for', done: false },
  { step: 'Sell a paid pilot to 3 of them', done: false },
  { step: 'Check that SEO traffic converts: plan_from_destination → itinerary_generated → booking_requested (consent-based analytics)', done: false },
  { step: 'After 60 days, keep or drop the commission model based on the pilots', done: false },
];

export const BusinessPlanPage: React.FC = () => (
  <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 md:py-14 space-y-6">
    <header>
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gold-deep flex items-center gap-2"><BookOpen className="w-4 h-4" aria-hidden="true" />Internal · decided 1 December 2026</p>
      <h1 className="mt-2 text-3xl md:text-4xl font-serif font-bold text-slate-900">Business plan &amp; functional specification</h1>
      <p className="mt-3 max-w-3xl text-slate-600">How Morocco AI Tour makes money, how we test it before building more, and what the product does today. Figures will be added only once pilots produce them.</p>
    </header>

    <Section id="bp-model" title="1. Business model">
      <p>Inspired by Evaneos: travellers use the AI planner for free; that traffic is what we sell to local providers.</p>
      <Table
        head={['Side', 'What they get', 'How we earn']}
        rows={[
          ['Travellers', 'Free AI trip planner, destination guides, maps, assistant, Sahara mode', 'Nothing: they bring the traffic'],
          ['Agencies and riads', 'Listing, qualified trip requests (leads), a white-label planner for their own site', 'Listing or subscription fee, or a commission on confirmed trips (to be decided by the pilots)'],
          ['Bazaar sellers (artisans)', 'A stall in the Bazaar and requests from travellers', 'Listing fee or commission (to be decided)'],
        ]}
      />
    </Section>

    <Section id="bp-sales" title="2. Sales model and way of working">
      <List items={[
        <><strong>Sales (FareHarbor):</strong> sell a simple tool to local providers first. Bookings stay requests the provider confirms; no payment is taken on the platform until a payment provider is chosen.</>,
        <><strong>Way of working (Nomad List):</strong> small releases, shipped often, measured; build only what the numbers ask for.</>,
        <><strong>Moat:</strong> Moroccan data (destinations, partners, real prices once partners give them), local partners, Darija and French.</>,
      ]} />
    </Section>

    <Section id="bp-validate" title="3. Validation before building more">
      <ul className="space-y-2">
        {VALIDATION.map(({ step, done }) => (
          <li key={step} className="flex gap-2">
            {done ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cedar" aria-label="Done" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" aria-label="To do" />}
            <span>{step}</span>
          </li>
        ))}
      </ul>
    </Section>

    <Section id="bp-users" title="4. Specification: users and profiles">
      <Table
        head={['Profile', 'What they can do']}
        rows={[
          ['Visitor', 'Explore destinations and guides, plan a trip, use the assistant, Sahara mode, the Bazaar'],
          ['Traveller (signed in)', 'Save trips, send booking requests (18+ confirmation), cancel pending requests, profile and dashboard'],
          ['Artisan', 'Apply for a Bazaar stall; admins approve applications'],
          ['Employee, finance and travel managers', 'Business travel tools: expenses with AI receipt reading, travel policy; other company tools are previews on sample data'],
          ['Admin', 'Users and roles, bookings, stall applications, audit log, previews'],
        ]}
      />
    </Section>

    <Section id="bp-modules" title="5. Specification: modules">
      <Table
        head={['Module', 'Status']}
        rows={[
          ['Destinations (40) and travel guides, pre-rendered for search engines', 'Live'],
          ['AI trip planner with route map, saved and shared trips', 'Live (AI answers need the Gemini paid tier, MSJ-125; offline guide otherwise)'],
          ['Travel assistant: travel advice and help & support', 'Live'],
          ['Sahara mode: offline trip pack, nearest towns, emergency numbers', 'Live'],
          ['Bazaar and stall applications', 'Live'],
          ['Booking requests (no payment)', 'Live'],
          ['Expenses and travel policy', 'Live for business roles'],
          ['VAT report (Moroccan rates and deduction rules, CSV for the accountant)', 'Built; switched on when database migration 024 is applied'],
          ['Virtual cards, wallet, team, company events, flight status, eco-tours, carbon offset', 'Preview on sample data: no card issuer, bank or registry connected'],
          ['Languages: English, French, Arabic (right-to-left)', 'Live'],
        ]}
      />
    </Section>

    <Section id="bp-rules" title="6. Specification: business rules and constraints">
      <List items={[
        'Bookings are requests confirmed by the provider; no payment UI until a payment provider is chosen.',
        'Booking requests require an 18+ confirmation; no date of birth is collected.',
        'Analytics only after the visitor consents; errors are reported without personal data.',
        'AI runs on the Gemini paid tier for visitors in the EEA, UK and Switzerland.',
        'Access is enforced by Row Level Security in the database; demo profiles only change what is shown.',
        'Accessibility WCAG 2.1 AA; works on phones; Sahara mode works offline.',
        'Prices, partners and figures are shown only when a partner or a source provides them.',
      ]} />
    </Section>

    <Section id="bp-open" title="7. Open decisions (Jira)">
      <Table
        head={['Key', 'Needed for']}
        rows={[
          ['MSJ-129', 'Legal entity (name, address, registration) on legal pages'],
          ['MSJ-131', 'Counsel review of privacy and terms'],
          ['MSJ-130', 'CNDP declaration'],
          ['MSJ-125', 'Gemini API paid tier (billing)'],
          ['MSJ-153', 'Mail forwarding for the contact address'],
          ['MSJ-172', 'Google Search Console verification'],
        ]}
      />
    </Section>
  </div>
);
