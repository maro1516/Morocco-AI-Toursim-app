import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plane, Clock, MapPin, AlertCircle, CheckCircle, Search, ArrowRight, Info, Bell, BellOff, RefreshCw, Loader2 } from 'lucide-react';
import { useNotifications } from './NotificationProvider';

type FlightStatusType = 'On Time' | 'Delayed' | 'Boarding' | 'Cancelled' | 'Landed';

interface Flight {
  id: string;
  airline: string;
  flightNumber: string;
  origin: { code: string; city: string; time: string; gate: string; terminal: string };
  destination: { code: string; city: string; time: string; gate: string; terminal: string };
  status: FlightStatusType;
  delayMinutes?: number;
}

const MOCK_FLIGHTS: Flight[] = [
  {
    id: '1',
    airline: 'Royal Air Maroc',
    flightNumber: 'AT 204',
    origin: { code: 'CMN', city: 'Casablanca', time: '10:30 AM', gate: 'A12', terminal: '1' },
    destination: { code: 'JFK', city: 'New York', time: '02:15 PM', gate: 'T4', terminal: '4' },
    status: 'On Time'
  },
  {
    id: '2',
    airline: 'Air France',
    flightNumber: 'AF 1024',
    origin: { code: 'CDG', city: 'Paris', time: '08:45 AM', gate: 'F32', terminal: '2E' },
    destination: { code: 'RAK', city: 'Marrakech', time: '11:10 AM', gate: 'B4', terminal: '1' },
    status: 'Boarding'
  },
  {
    id: '3',
    airline: 'Emirates',
    flightNumber: 'EK 751',
    origin: { code: 'DXB', city: 'Dubai', time: '07:25 AM', gate: 'C15', terminal: '3' },
    destination: { code: 'CMN', city: 'Casablanca', time: '12:45 PM', gate: '-', terminal: '2' },
    status: 'Delayed',
    delayMinutes: 45
  },
  {
    id: '4',
    airline: 'Ryanair',
    flightNumber: 'FR 4052',
    origin: { code: 'STN', city: 'London', time: '06:15 AM', gate: '42', terminal: 'Main' },
    destination: { code: 'FEZ', city: 'Fes', time: '09:30 AM', gate: '1', terminal: '1' },
    status: 'Landed'
  },
  {
    id: '5',
    airline: 'Royal Air Maroc',
    flightNumber: 'AT 401',
    origin: { code: 'CMN', city: 'Casablanca', time: '04:00 PM', gate: 'A5', terminal: '1' },
    destination: { code: 'MAD', city: 'Madrid', time: '06:40 PM', gate: '-', terminal: '4' },
    status: 'Cancelled'
  }
];

export const FlightStatus: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [trackedFlights, setTrackedFlights] = useState<string[]>([]);
  const { addNotification } = useNotifications();

  const filteredFlights = MOCK_FLIGHTS.filter(flight => 
    flight.flightNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
    flight.origin.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
    flight.destination.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
    flight.origin.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
    flight.destination.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      addNotification({
        title: 'Flight Data Updated',
        message: 'Latest flight statuses have been synchronized.',
        type: 'info'
      });
    }, 1500);
  };

  const toggleTrackFlight = (flight: Flight) => {
    const isTracked = trackedFlights.includes(flight.id);
    if (isTracked) {
      setTrackedFlights(prev => prev.filter(id => id !== flight.id));
      addNotification({
        title: 'Tracking Stopped',
        message: `You will no longer receive updates for ${flight.flightNumber}.`,
        type: 'info'
      });
    } else {
      setTrackedFlights(prev => [...prev, flight.id]);
      addNotification({
        title: 'Flight Tracked',
        message: `You will be notified of any status changes for ${flight.flightNumber}.`,
        type: 'success'
      });

      // Simulate a status change notification after 8 seconds
      setTimeout(() => {
        addNotification({
          title: 'Flight Update',
          message: `${flight.flightNumber} to ${flight.destination.city} is now Boarding at Gate ${flight.origin.gate}.`,
          type: 'warning'
        });
      }, 8000);
    }
  };

  const getStatusColor = (status: FlightStatusType) => {
    switch (status) {
      case 'On Time': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'Boarding': return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'Delayed': return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'Cancelled': return 'bg-rose-100 text-rose-700 border-rose-200';
      case 'Landed': return 'bg-slate-100 text-slate-700 border-slate-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getStatusIcon = (status: FlightStatusType) => {
    switch (status) {
      case 'On Time': return <CheckCircle className="w-4 h-4" />;
      case 'Boarding': return <Plane className="w-4 h-4 animate-pulse" />;
      case 'Delayed': return <Clock className="w-4 h-4" />;
      case 'Cancelled': return <AlertCircle className="w-4 h-4" />;
      case 'Landed': return <MapPin className="w-4 h-4" />;
      default: return <Info className="w-4 h-4" />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-6">
        <div>
          <div className="flex items-center gap-2 text-sky-600 font-bold text-sm uppercase tracking-widest mb-2">
            <Plane className="w-5 h-5" />
            Live Tracking
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-serif text-slate-900 mb-4">Real-Time Flight Status</h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            Track corporate flights, monitor delays, and receive instant updates on gate changes and arrivals.
          </p>
        </div>
        <button 
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold text-sm hover:bg-gold transition-all shadow-xl shadow-slate-900/10 disabled:opacity-50"
        >
          {isRefreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          Refresh Status
        </button>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 mb-8 flex items-center gap-4">
        <Search className="w-6 h-6 text-slate-500 ml-2" />
        <input 
          type="text"
          placeholder="Search by flight number, city, or airport code (e.g., AT 204, Casablanca, CDG)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 bg-transparent border-none focus:outline-none text-lg text-slate-900 placeholder:text-slate-500"
        />
        {searchQuery && (
          <button 
            onClick={() => setSearchQuery('')}
            className="p-2 text-slate-500 hover:bg-slate-100 rounded-full transition-colors"
          >
            <AlertCircle className="w-5 h-5 rotate-45" />
          </button>
        )}
      </div>

      <div className="space-y-4">
        {filteredFlights.length > 0 ? (
          filteredFlights.map((flight) => (
            <motion.div 
              key={flight.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-[24px] shadow-sm border border-slate-100 p-6 hover:shadow-md transition-shadow"
            >
              <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
                
                {/* Airline & Flight Info */}
                <div className="flex items-center gap-4 w-full lg:w-1/4">
                  <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-xl flex items-center justify-center shrink-0">
                    <Plane className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-bold text-slate-900 text-lg">{flight.flightNumber}</div>
                    <div className="text-slate-500 text-sm">{flight.airline}</div>
                  </div>
                </div>

                {/* Route Info */}
                <div className="flex items-center justify-between w-full lg:w-2/4 px-4">
                  <div className="text-center lg:text-left">
                    <div className="text-3xl font-bold text-slate-900 mb-1">{flight.origin.time}</div>
                    <div className="text-slate-500 font-medium">{flight.origin.city} ({flight.origin.code})</div>
                    <div className="text-xs text-slate-500 mt-1">Terminal {flight.origin.terminal} • Gate {flight.origin.gate}</div>
                  </div>
                  
                  <div className="flex flex-col items-center px-4 shrink-0">
                    <div className="text-slate-300 mb-1"><ArrowRight className="w-6 h-6" /></div>
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Direct</div>
                  </div>

                  <div className="text-center lg:text-right">
                    <div className="text-3xl font-bold text-slate-900 mb-1">{flight.destination.time}</div>
                    <div className="text-slate-500 font-medium">{flight.destination.city} ({flight.destination.code})</div>
                    <div className="text-xs text-slate-500 mt-1">Terminal {flight.destination.terminal} • Gate {flight.destination.gate}</div>
                  </div>
                </div>

                {/* Status Badge & Actions */}
                <div className="w-full lg:w-1/4 flex flex-col items-end gap-3">
                  <div className={`flex flex-col items-end`}>
                    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full font-bold text-sm border ${getStatusColor(flight.status)}`}>
                      {getStatusIcon(flight.status)}
                      {flight.status}
                    </div>
                    {flight.status === 'Delayed' && flight.delayMinutes && (
                      <div className="text-amber-700 text-sm font-medium mt-2">
                        Estimated delay: {flight.delayMinutes} mins
                      </div>
                    )}
                  </div>
                  <button 
                    onClick={() => toggleTrackFlight(flight)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      trackedFlights.includes(flight.id)
                        ? 'bg-gold text-white shadow-lg shadow-gold/20'
                        : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {trackedFlights.includes(flight.id) ? (
                      <><BellOff className="w-3.5 h-3.5" /> Tracking Active</>
                    ) : (
                      <><Bell className="w-3.5 h-3.5" /> Track Flight</>
                    )}
                  </button>
                </div>

              </div>
            </motion.div>
          ))
        ) : (
          <div className="text-center py-20 bg-white rounded-[32px] border border-slate-100">
            <Plane className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-slate-900 mb-2">No flights found</h3>
            <p className="text-slate-500">Try adjusting your search criteria.</p>
          </div>
        )}
      </div>
    </div>
  );
};
