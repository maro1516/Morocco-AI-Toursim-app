import React from 'react';

interface FooterProps {
  setActiveTab: (tab: any) => void;
  setExploreTab: (tab: any) => void;
}

export const Footer: React.FC<FooterProps> = ({ setActiveTab, setExploreTab }) => {
  return (
    <footer className="bg-slate-50 border-t border-slate-200 py-16 px-6 mt-20">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-12">
        <div className="col-span-1 md:col-span-2">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex flex-col -space-y-1">
              <span className="text-[10px] font-bold tracking-[0.2em] text-cedar uppercase">Morocco</span>
              <span className="text-2xl font-script text-gold">Sojourn</span>
            </div>
          </div>
          <p className="text-slate-500 max-w-sm mb-8">
            Empowering local artisans and explorers through smart, AI-driven tourism experiences in the heart of North Africa.
          </p>
          <div className="flex gap-4">
            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-gold hover:text-white transition-colors cursor-pointer text-xs font-bold">IG</div>
            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-gold hover:text-white transition-colors cursor-pointer text-xs font-bold">TW</div>
            <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center hover:bg-gold hover:text-white transition-colors cursor-pointer text-xs font-bold">FB</div>
          </div>
        </div>
        <div>
          <h4 className="font-bold mb-6">Explore</h4>
          <ul className="space-y-4 text-slate-500 text-sm">
            <li onClick={() => { setActiveTab('home'); setExploreTab('cities'); }} className="hover:text-gold cursor-pointer">City Guides</li>
            <li onClick={() => { setActiveTab('home'); setExploreTab('riads'); }} className="hover:text-gold cursor-pointer">Riad Collection</li>
            <li onClick={() => { setActiveTab('home'); setExploreTab('treks'); }} className="hover:text-gold cursor-pointer">Sahara Treks</li>
            <li onClick={() => { setActiveTab('home'); setExploreTab('events'); }} className="hover:text-gold cursor-pointer">Cultural Events</li>
            <li onClick={() => { setActiveTab('home'); setExploreTab('food'); }} className="hover:text-gold cursor-pointer">Explore Menus</li>
          </ul>
        </div>
        <div>
          <h4 className="font-bold mb-6">Company</h4>
          <ul className="space-y-4 text-slate-500 text-sm">
            <li className="hover:text-gold cursor-pointer">About Us</li>
            <li className="hover:text-gold cursor-pointer">Host a Stall</li>
            <li className="hover:text-gold cursor-pointer">Sustainability</li>
            <li className="hover:text-gold cursor-pointer">Support</li>
          </ul>
        </div>
      </div>
      <div className="max-w-7xl mx-auto pt-16 mt-16 border-t border-slate-200 flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-400">
        <p>© 2024 MoroccoSoJourn AI. All rights reserved.</p>
        <div className="flex gap-6">
          <span>Privacy Policy</span>
          <span>Terms of Service</span>
          <span>Cookie Settings</span>
        </div>
      </div>
    </footer>
  );
};
