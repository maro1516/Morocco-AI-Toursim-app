import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Briefcase, Calendar, Users, MapPin, Plus, Building2, ArrowRight } from 'lucide-react';

interface CorporateEvent {
  id: string;
  title: string;
  location: string;
  date: string;
  attendees: number;
  budget: number;
  status: 'planning' | 'confirmed' | 'completed';
  image: string;
}

const MOCK_EVENTS: CorporateEvent[] = [
  {
    id: 'evt-1',
    title: 'Annual Leadership Retreat',
    location: 'Marrakech (La Mamounia)',
    date: 'Oct 15 - Oct 18, 2026',
    attendees: 25,
    budget: 150000,
    status: 'confirmed',
    image: 'https://images.unsplash.com/photo-1597211684565-dca64d72bdce?auto=format&fit=crop&q=80&w=800'
  },
  {
    id: 'evt-2',
    title: 'Tech Team Offsite',
    location: 'Taghazout Bay',
    date: 'Nov 05 - Nov 10, 2026',
    attendees: 40,
    budget: 85000,
    status: 'planning',
    image: 'https://images.unsplash.com/photo-1552074284-5e88ef1aef18?auto=format&fit=crop&q=80&w=800'
  }
];

export const CorporateEventHub: React.FC = () => {
  const [events, setEvents] = useState<CorporateEvent[]>(MOCK_EVENTS);
  const [showCreateModal, setShowCreateModal] = useState(false);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-6">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-sm uppercase tracking-widest mb-2">
            <Building2 className="w-5 h-5" />
            Corporate Travel
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-serif text-slate-900 mb-4">Event Hub</h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            Plan, manage, and track corporate retreats, team offsites, and conferences across Morocco.
          </p>
        </div>
        <button 
          onClick={() => setShowCreateModal(true)}
          className="bg-indigo-600 text-white px-6 py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2 shadow-lg shadow-indigo-600/20"
        >
          <Plus className="w-5 h-5" />
          Create New Event
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {events.map((event) => (
          <motion.div 
            key={event.id}
            whileHover={{ y: -5 }}
            className="bg-white rounded-[32px] overflow-hidden shadow-sm border border-slate-100 flex flex-col"
          >
            <div className="h-48 relative">
              <img src={event.image} alt={event.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
              <div className="absolute top-4 right-4 bg-white/20 backdrop-blur-md px-3 py-1 rounded-full text-white text-xs font-bold uppercase tracking-widest pointer-events-none">
                {event.status}
              </div>
            </div>
            <div className="p-8 flex flex-col flex-grow">
              <h3 className="text-2xl font-bold text-slate-900 mb-4">{event.title}</h3>
              
              <div className="space-y-3 mb-8 flex-grow">
                <div className="flex items-center gap-3 text-slate-600">
                  <MapPin className="w-5 h-5 text-slate-400" />
                  <span>{event.location}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-600">
                  <Calendar className="w-5 h-5 text-slate-400" />
                  <span>{event.date}</span>
                </div>
                <div className="flex items-center gap-3 text-slate-600">
                  <Users className="w-5 h-5 text-slate-400" />
                  <span>{event.attendees} Attendees</span>
                </div>
                <div className="flex items-center gap-3 text-slate-600">
                  <Briefcase className="w-5 h-5 text-slate-400" />
                  <span>Budget: {event.budget.toLocaleString()} MAD</span>
                </div>
              </div>

              <button className="w-full py-4 bg-slate-50 text-indigo-600 rounded-xl font-bold hover:bg-slate-100 transition-colors flex items-center justify-center gap-2">
                Manage Event <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[32px] p-8 max-w-lg w-full shadow-2xl"
          >
            <h2 className="text-2xl font-bold font-serif text-slate-900 mb-6">Create Corporate Event</h2>
            <div className="space-y-4 mb-8">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Event Title</label>
                <input type="text" className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="e.g. Q3 Marketing Offsite" />
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">Destination</label>
                <select className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500">
                  <option>Marrakech</option>
                  <option>Casablanca</option>
                  <option>Taghazout</option>
                  <option>Agafay Desert</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Attendees</label>
                  <input type="number" className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="0" />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">Budget (MAD)</label>
                  <input type="number" className="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500" placeholder="0" />
                </div>
              </div>
            </div>
            <div className="flex gap-4">
              <button 
                onClick={() => setShowCreateModal(false)}
                className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-50 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={() => setShowCreateModal(false)}
                className="flex-1 py-3 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 transition-colors"
              >
                Save Event
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
