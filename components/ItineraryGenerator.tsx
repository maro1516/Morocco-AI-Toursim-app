
import React, { useState } from 'react';
import { generateItinerary } from '../services/geminiService';
import { ItineraryResponse, ItineraryItem } from '../types';
import { CATEGORIES } from '../constants';

export const ItineraryGenerator: React.FC = () => {
  const [duration, setDuration] = useState(7);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [budget, setBudget] = useState('moderate');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ItineraryResponse | null>(null);

  const toggleInterest = (name: string) => {
    setSelectedInterests(prev => 
      prev.includes(name) ? prev.filter(i => i !== name) : [...prev, name]
    );
  };

  const handleGenerate = async () => {
    if (selectedInterests.length === 0) {
      alert("Please select at least one interest.");
      return;
    }
    setLoading(true);
    try {
      const data = await generateItinerary(duration, selectedInterests, budget);
      setResult(data);
    } catch (error) {
      console.error(error);
      alert("Something went wrong generating your itinerary.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto py-12 px-4">
      <div className="text-center mb-10">
        <h2 className="text-4xl font-bold font-serif mb-4 text-slate-900">AI Trip Planner</h2>
        <p className="text-slate-600">Tell us your preferences and let our AI craft your dream Moroccan adventure.</p>
      </div>

      <div className="bg-white rounded-3xl shadow-xl p-8 border border-slate-100 mb-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Duration (Days)</label>
            <input 
              type="range" min="1" max="14" 
              value={duration} 
              onChange={(e) => setDuration(parseInt(e.target.value))}
              className="w-full accent-red-600 mb-2"
            />
            <div className="text-right text-red-600 font-bold">{duration} Days</div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">Budget Level</label>
            <div className="flex gap-2">
              {['Backpacker', 'Moderate', 'Luxury'].map((b) => (
                <button
                  key={b}
                  onClick={() => setBudget(b.toLowerCase())}
                  className={`flex-1 py-2 rounded-xl border text-sm transition-all ${
                    budget === b.toLowerCase() 
                      ? 'bg-red-600 border-red-600 text-white shadow-md' 
                      : 'bg-white border-slate-200 text-slate-600 hover:border-red-400'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8">
          <label className="block text-sm font-semibold text-slate-700 mb-3">Interests</label>
          <div className="flex flex-wrap gap-3">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.name}
                onClick={() => toggleInterest(cat.name)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full border transition-all ${
                  selectedInterests.includes(cat.name)
                    ? 'bg-green-700 border-green-700 text-white shadow-md'
                    : 'bg-slate-50 border-slate-100 text-slate-600 hover:bg-white hover:border-slate-300'
                }`}
              >
                <span>{cat.icon}</span>
                <span className="text-sm font-medium">{cat.name}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleGenerate}
          disabled={loading}
          className="w-full mt-10 bg-red-600 hover:bg-red-700 text-white py-4 rounded-2xl font-bold text-lg shadow-lg hover:shadow-red-200 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {loading ? (
            <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Crafting your trip...</>
          ) : (
            <>Generate My Itinerary ✨</>
          )}
        </button>
      </div>

      {result && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100">
            <div className="bg-red-600 p-8 text-white">
              <h3 className="text-3xl font-serif font-bold mb-2">{result.title}</h3>
              <p className="opacity-90 leading-relaxed">{result.summary}</p>
            </div>
            <div className="p-8">
              <div className="space-y-8">
                {result.itinerary.map((item: ItineraryItem) => (
                  <div key={item.day} className="flex gap-6">
                    <div className="flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-green-700 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-md">
                        {item.day}
                      </div>
                      <div className="w-px flex-1 bg-slate-100 mt-2" />
                    </div>
                    <div className="pb-4">
                      <h4 className="text-lg font-bold text-slate-900 mb-3">{item.location}</h4>
                      <ul className="space-y-2 mb-4">
                        {item.activities.map((act, i) => (
                          <li key={i} className="flex items-start gap-2 text-slate-600 text-sm">
                            <span className="text-green-600 mt-1">•</span>
                            {act}
                          </li>
                        ))}
                      </ul>
                      <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-700 flex gap-2">
                        <span className="font-bold">💡 Pro Tip:</span>
                        <span>{item.tips}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-12 pt-8 border-t border-slate-100">
                <h4 className="text-xl font-bold font-serif mb-4 flex items-center gap-2">
                  <span className="text-2xl">🍯</span> Cultural Insights
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {result.culturalAdvice.map((advice, i) => (
                    <div key={i} className="flex items-start gap-3 p-4 bg-orange-50/50 rounded-2xl border border-orange-100">
                      <div className="text-orange-500 font-bold">•</div>
                      <p className="text-slate-700 text-sm leading-relaxed">{advice}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
