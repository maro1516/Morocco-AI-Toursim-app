import React from 'react';
import { ShieldCheck, Award, Star, Globe, Heart } from 'lucide-react';

export const TrustSignals: React.FC = () => {
  const features = [
    {
      icon: ShieldCheck,
      title: 'Expert Verified',
      description: 'Our travel insights are cross-referenced with local experts and official tourism data.',
      color: 'text-emerald-600',
      bg: 'bg-emerald-50'
    },
    {
      icon: Award,
      title: 'Official Partner',
      description: 'Collaborating directly with Moroccan artisanal collectives and boutique Riads.',
      color: 'text-gold',
      bg: 'bg-gold/10'
    },
    {
      icon: Star,
      title: 'AI Driven Accuracy',
      description: 'Advanced Gemini AI ensures personalized recommendations based on real-time trends.',
      color: 'text-blue-600',
      bg: 'bg-blue-50'
    },
    {
      icon: Heart,
      title: 'Sustainable Tourism',
      description: 'Prioritizing local economies and eco-friendly travel practices across the Kingdom.',
      color: 'text-rose-600',
      bg: 'bg-rose-50'
    }
  ];

  return (
    <section className="bg-white py-24 px-6 border-y border-slate-100">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-5xl font-serif font-bold text-slate-900 mb-4">Why Trust MoroccoSoJourn?</h2>
          <p className="text-slate-500 max-w-2xl mx-auto">We combine cutting-edge technology with deep-rooted local expertise to provide a travel experience that is both modern and authentic.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {features.map((feature, idx) => (
            <div key={idx} className="p-8 rounded-[40px] border border-slate-50 hover:border-gold/20 hover:shadow-xl transition-all group">
              <div className={`w-14 h-14 rounded-2xl ${feature.bg} ${feature.color} flex items-center justify-center mb-6 group-hover:scale-110 transition-transform`}>
                <feature.icon className="w-7 h-7" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-3">{feature.title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
