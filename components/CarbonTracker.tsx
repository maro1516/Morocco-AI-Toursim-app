import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Wind, TreePine, TrendingDown, CheckCircle, Plus, X, Globe, Activity } from 'lucide-react';

interface EmissionRecord {
  id: string;
  tripName: string;
  date: string;
  type: 'flight' | 'hotel' | 'ground';
  co2Amount: number; // in kg
}

interface OffsetProject {
  id: string;
  name: string;
  description: string;
  costPerTon: number; // in MAD
  image: string;
}

const MOCK_EMISSIONS: EmissionRecord[] = [
  { id: '1', tripName: 'Executive Summit - Marrakech', date: '2026-03-10', type: 'flight', co2Amount: 1250 },
  { id: '2', tripName: 'Executive Summit - Marrakech', date: '2026-03-12', type: 'hotel', co2Amount: 320 },
  { id: '3', tripName: 'Client Meeting - Casablanca', date: '2026-03-05', type: 'ground', co2Amount: 85 },
  { id: '4', tripName: 'Tech Conference - Tangier', date: '2026-02-28', type: 'flight', co2Amount: 890 },
];

const OFFSET_PROJECTS: OffsetProject[] = [
  {
    id: 'p1',
    name: 'High Atlas Reforestation',
    description: 'Planting native trees in the High Atlas mountains to combat desertification and support local communities.',
    costPerTon: 150,
    image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&q=80&w=800'
  },
  {
    id: 'p2',
    name: 'Noor Ouarzazate Solar Power',
    description: 'Supporting one of the world\'s largest concentrated solar power plants to transition to renewable energy.',
    costPerTon: 220,
    image: 'https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&q=80&w=800'
  }
];

export const CarbonTracker: React.FC = () => {
  const [emissions] = useState<EmissionRecord[]>(MOCK_EMISSIONS);
  const [offsetAmount, setOffsetAmount] = useState(1500); // kg already offset
  const [isOffsetModalOpen, setIsOffsetModalOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<string>(OFFSET_PROJECTS[0].id);
  const [tonsToOffset, setTonsToOffset] = useState<number>(1);
  const [isProcessing, setIsProcessing] = useState(false);

  const totalEmissions = emissions.reduce((sum, record) => sum + record.co2Amount, 0);
  const netEmissions = Math.max(0, totalEmissions - offsetAmount);
  const offsetPercentage = Math.min(100, Math.round((offsetAmount / totalEmissions) * 100)) || 0;

  const handlePurchaseOffset = (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    setTimeout(() => {
      setOffsetAmount(prev => prev + (tonsToOffset * 1000));
      setIsProcessing(false);
      setIsOffsetModalOpen(false);
    }, 1500);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-6">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm uppercase tracking-widest mb-2">
            <Wind className="w-5 h-5" />
            Sustainability
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-serif text-slate-900 mb-4">Carbon Offset Tracker</h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            Monitor your corporate travel footprint and invest in verified Moroccan sustainability projects to reach net-zero.
          </p>
        </div>
        <button 
          onClick={() => setIsOffsetModalOpen(true)}
          className="bg-emerald-600 text-white px-6 py-4 rounded-2xl font-bold hover:bg-emerald-700 transition-colors flex items-center gap-2 shadow-lg shadow-emerald-600/20"
        >
          <TreePine className="w-5 h-5" />
          Purchase Offsets
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <motion.div whileHover={{ y: -5 }} className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100">
          <div className="w-12 h-12 bg-slate-100 text-slate-600 rounded-2xl flex items-center justify-center mb-6">
            <Activity className="w-6 h-6" />
          </div>
          <h3 className="text-slate-500 font-medium mb-2">Total Emissions</h3>
          <div className="text-4xl font-bold text-slate-900">{(totalEmissions / 1000).toFixed(1)} <span className="text-xl text-slate-400">tCO₂e</span></div>
        </motion.div>

        <motion.div whileHover={{ y: -5 }} className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
            <CheckCircle className="w-6 h-6" />
          </div>
          <h3 className="text-slate-500 font-medium mb-2">Carbon Offset</h3>
          <div className="text-4xl font-bold text-emerald-600">{(offsetAmount / 1000).toFixed(1)} <span className="text-xl text-emerald-400">tCO₂e</span></div>
        </motion.div>

        <motion.div whileHover={{ y: -5 }} className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-bl-full -z-10"></div>
          <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center mb-6">
            <TrendingDown className="w-6 h-6" />
          </div>
          <h3 className="text-slate-500 font-medium mb-2">Net Footprint</h3>
          <div className="text-4xl font-bold text-slate-900">{(netEmissions / 1000).toFixed(1)} <span className="text-xl text-slate-400">tCO₂e</span></div>
          <div className="mt-4 flex items-center gap-2">
            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${offsetPercentage}%` }}></div>
            </div>
            <span className="text-sm font-bold text-slate-500">{offsetPercentage}%</span>
          </div>
        </motion.div>
      </div>

      <div className="bg-white rounded-[32px] shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-8 border-b border-slate-100">
          <h2 className="text-2xl font-bold text-slate-900">Recent Travel Emissions</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-sm uppercase tracking-wider">
                <th className="p-6 font-medium">Date</th>
                <th className="p-6 font-medium">Trip / Activity</th>
                <th className="p-6 font-medium">Type</th>
                <th className="p-6 font-medium text-right">Emissions (kg CO₂)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {emissions.map((record) => (
                <tr key={record.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-6 text-slate-600">{record.date}</td>
                  <td className="p-6 font-bold text-slate-900">{record.tripName}</td>
                  <td className="p-6">
                    <span className="capitalize text-slate-600 bg-slate-100 px-3 py-1 rounded-full text-sm">
                      {record.type}
                    </span>
                  </td>
                  <td className="p-6 text-right font-mono font-bold text-slate-700">
                    {record.co2Amount.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {isOffsetModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="p-6 border-b border-slate-100 flex justify-between items-center shrink-0">
                <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                  <Globe className="w-5 h-5 text-emerald-600" />
                  Purchase Carbon Offsets
                </h3>
                <button 
                  onClick={() => setIsOffsetModalOpen(false)}
                  className="p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="p-6 overflow-y-auto">
                <h4 className="font-bold text-slate-900 mb-4">Select a Verified Project</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                  {OFFSET_PROJECTS.map(project => (
                    <div 
                      key={project.id}
                      onClick={() => setSelectedProject(project.id)}
                      className={`cursor-pointer rounded-2xl border-2 overflow-hidden transition-all ${
                        selectedProject === project.id ? 'border-emerald-500 shadow-md' : 'border-slate-100 hover:border-emerald-200'
                      }`}
                    >
                      <div className="h-32 w-full relative">
                        <img src={project.image} alt={project.name} className="w-full h-full object-cover" />
                        {selectedProject === project.id && (
                          <div className="absolute top-2 right-2 bg-emerald-500 text-white p-1 rounded-full">
                            <CheckCircle className="w-4 h-4" />
                          </div>
                        )}
                      </div>
                      <div className="p-4">
                        <h5 className="font-bold text-slate-900 mb-1">{project.name}</h5>
                        <p className="text-xs text-slate-500 mb-3 line-clamp-2">{project.description}</p>
                        <div className="text-emerald-600 font-bold text-sm">
                          {project.costPerTon} MAD / ton
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <form id="offset-form" onSubmit={handlePurchaseOffset}>
                  <label htmlFor="tons" className="block text-sm font-bold text-slate-700 mb-2">
                    Amount to Offset (Tons of CO₂)
                  </label>
                  <div className="flex items-center gap-4">
                    <input 
                      id="tons"
                      type="number" 
                      min="1"
                      step="1"
                      required
                      value={tonsToOffset}
                      onChange={(e) => setTonsToOffset(Number(e.target.value))}
                      className="w-32 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold text-lg"
                    />
                    <div className="text-slate-500">
                      Total Cost: <span className="font-bold text-slate-900 text-xl">
                        {(tonsToOffset * (OFFSET_PROJECTS.find(p => p.id === selectedProject)?.costPerTon || 0)).toLocaleString()} MAD
                      </span>
                    </div>
                  </div>
                </form>
              </div>

              <div className="p-6 border-t border-slate-100 flex gap-3 shrink-0 bg-slate-50">
                <button 
                  type="button"
                  onClick={() => setIsOffsetModalOpen(false)}
                  className="flex-1 px-4 py-3 bg-white border border-slate-200 text-slate-700 font-bold rounded-xl hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit"
                  form="offset-form"
                  disabled={isProcessing || tonsToOffset < 1}
                  className="flex-1 px-4 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-50 flex justify-center items-center gap-2"
                >
                  {isProcessing ? 'Processing...' : (
                    <>
                      <TreePine className="w-5 h-5" />
                      Confirm Purchase
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
