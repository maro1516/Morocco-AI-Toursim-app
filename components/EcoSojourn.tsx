import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Leaf, TreePine, Droplets, Wind, Award, ArrowRight, CheckCircle2 } from 'lucide-react';

interface EcoProject {
  id: string;
  title: string;
  description: string;
  impact: string;
  progress: number;
  goal: number;
  image: string;
}

const MOCK_PROJECTS: EcoProject[] = [
  {
    id: 'eco-1',
    title: 'Atlas Mountain Reforestation',
    description: 'Planting native cedar trees in the High Atlas to combat soil erosion and restore local ecosystems.',
    impact: '1 tree planted per 50 MAD contributed',
    progress: 4500,
    goal: 10000,
    image: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?auto=format&fit=crop&q=80&w=800'
  },
  {
    id: 'eco-2',
    title: 'Sahara Water Conservation',
    description: 'Funding traditional Khettara irrigation systems to preserve water in desert communities.',
    impact: '100L of water saved per 100 MAD',
    progress: 8200,
    goal: 15000,
    image: 'https://images.unsplash.com/photo-1509316785289-025f5b846b35?auto=format&fit=crop&q=80&w=800'
  }
];

export const EcoSojourn: React.FC<{ onShowNotification?: (message: string, type?: any) => void }> = ({ onShowNotification }) => {
  const [carbonOffset, setCarbonOffset] = useState(1250); // kg CO2
  const [treesPlanted, setTreesPlanted] = useState(12);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);

  const handleContribute = (projectId: string) => {
    // In a real app, this would open a payment modal or deduct from Sojourn Pay
    setTreesPlanted(prev => prev + 1);
    setCarbonOffset(prev => prev + 25);
    onShowNotification?.(`Thank you for contributing to project ${projectId}!`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-6 py-12">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-12 gap-6">
        <div>
          <div className="flex items-center gap-2 text-emerald-600 font-bold text-sm uppercase tracking-widest mb-2">
            <Leaf className="w-5 h-5" />
            Sustainability
          </div>
          <h1 className="text-4xl md:text-5xl font-bold font-serif text-slate-900 mb-4">Eco-Sojourn</h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            Travel responsibly. Track your carbon footprint, offset your emissions, and contribute to local Moroccan conservation efforts.
          </p>
        </div>
        <div className="bg-emerald-50 text-emerald-800 px-6 py-4 rounded-2xl border border-emerald-100 flex items-center gap-4 shadow-sm">
          <Award className="w-10 h-10 text-emerald-600" />
          <div>
            <p className="font-bold text-sm uppercase tracking-widest">Eco-Traveler Status</p>
            <p className="text-2xl font-bold font-serif">Gold Tier</p>
          </div>
        </div>
      </div>

      {/* Impact Dashboard */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
        <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 relative overflow-hidden">
          <div className="absolute -right-4 -top-4 opacity-5 text-emerald-600">
            <Wind className="w-48 h-48" />
          </div>
          <div className="relative z-10">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
              <Wind className="w-6 h-6" />
            </div>
            <p className="text-slate-500 font-bold text-sm uppercase tracking-widest mb-2">Carbon Offset</p>
            <h3 className="text-4xl font-bold text-slate-900 mb-2">{carbonOffset} <span className="text-xl text-slate-400">kg CO₂</span></h3>
            <p className="text-sm text-emerald-600 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Equivalent to 3 flights offset
            </p>
          </div>
        </div>

        <div className="bg-white p-8 rounded-[32px] shadow-sm border border-slate-100 relative overflow-hidden">
          <div className="absolute -right-4 -top-4 opacity-5 text-emerald-600">
            <TreePine className="w-48 h-48" />
          </div>
          <div className="relative z-10">
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mb-6">
              <TreePine className="w-6 h-6" />
            </div>
            <p className="text-slate-500 font-bold text-sm uppercase tracking-widest mb-2">Trees Planted</p>
            <h3 className="text-4xl font-bold text-slate-900 mb-2">{treesPlanted} <span className="text-xl text-slate-400">Trees</span></h3>
            <p className="text-sm text-emerald-600 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-4 h-4" /> Atlas Mountain Reforestation
            </p>
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-900 to-slate-900 p-8 rounded-[32px] shadow-xl text-white relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <Droplets className="w-32 h-32" />
          </div>
          <div className="relative z-10">
            <h3 className="text-2xl font-bold font-serif mb-2">Offset Your Trip</h3>
            <p className="text-emerald-100 text-sm mb-6">Calculate and offset the carbon footprint of your upcoming journey.</p>
          </div>
          <button className="w-full bg-white text-emerald-900 py-4 rounded-xl font-bold hover:bg-emerald-50 transition-colors flex items-center justify-center gap-2">
            Calculate Emissions <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Local Projects */}
      <h2 className="text-3xl font-bold font-serif text-slate-900 mb-8">Support Local Initiatives</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {MOCK_PROJECTS.map((project) => (
          <motion.div 
            key={project.id}
            whileHover={{ y: -5 }}
            className="bg-white rounded-[32px] overflow-hidden shadow-sm border border-slate-100 flex flex-col"
          >
            <div className="h-48 relative">
              <img src={project.image} alt={project.title} className="w-full h-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
              <h3 className="absolute bottom-6 left-6 text-2xl font-bold text-white pointer-events-none">{project.title}</h3>
            </div>
            <div className="p-8 flex flex-col flex-grow">
              <p className="text-slate-600 mb-6 flex-grow">{project.description}</p>
              
              <div className="mb-6">
                <div className="flex justify-between text-sm font-bold mb-2">
                  <span className="text-slate-900">{project.progress.toLocaleString()} MAD Raised</span>
                  <span className="text-slate-400">Goal: {project.goal.toLocaleString()} MAD</span>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${(project.progress / project.goal) * 100}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between p-4 bg-emerald-50 rounded-xl mb-6">
                <div className="flex items-center gap-3">
                  <Leaf className="w-5 h-5 text-emerald-600" />
                  <span className="font-bold text-emerald-900 text-sm">{project.impact}</span>
                </div>
              </div>

              <button 
                onClick={() => handleContribute(project.id)}
                className="w-full py-4 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-colors"
              >
                Contribute Now
              </button>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};
