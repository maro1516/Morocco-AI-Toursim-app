
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { HERO_IMAGES } from '../constants';
import { SmartImage } from './SmartImage';

interface HeroCarouselProps {
  setActiveTab?: (tab: any) => void;
}

export const HeroCarousel: React.FC<HeroCarouselProps> = ({ setActiveTab }) => {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % HERO_IMAGES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative min-h-[60vh] sm:min-h-[70vh] md:min-h-[80vh] lg:min-h-[85vh] w-full overflow-hidden bg-black flex items-center justify-center py-24">
      <AnimatePresence mode="wait">
        <motion.div
          key={current}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2 }}
          className="absolute inset-0"
        >
          <SmartImage 
            src={HERO_IMAGES[current].url} 
            className="w-full h-full object-cover object-center scale-105" 
            alt={HERO_IMAGES[current].title} 
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/70 pointer-events-none" />
        </motion.div>
      </AnimatePresence>

      <div className="relative z-10 flex flex-col items-center justify-center text-center px-4 sm:px-6 md:px-12 w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={`hero-text-${current}`}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -30, opacity: 0 }}
            transition={{ duration: 0.8 }}
            className="w-full max-w-7xl mx-auto"
          >
            <h1 className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl xl:text-9xl font-serif font-black text-white mb-4 sm:mb-6 drop-shadow-2xl leading-tight tracking-tight">
              {HERO_IMAGES[current].title}
            </h1>
            <p className="text-base sm:text-lg md:text-xl lg:text-2xl xl:text-3xl text-white/90 font-light max-w-5xl mx-auto drop-shadow-lg mb-8 sm:mb-12 line-clamp-2 sm:line-clamp-none">
              {HERO_IMAGES[current].subtitle}
            </p>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 justify-center items-center">
              <button 
                onClick={() => setActiveTab?.('planner')}
                className="w-full sm:w-auto px-8 sm:px-12 py-4 sm:py-5 bg-gold hover:bg-cedar text-white rounded-full font-bold shadow-2xl transition-all hover:scale-105 text-sm sm:text-base uppercase tracking-widest"
              >
                Explore Now
              </button>
              <button className="w-full sm:w-auto px-8 sm:px-12 py-4 sm:py-5 glass-effect text-white rounded-full font-bold transition-all hover:bg-white/20 text-sm sm:text-base uppercase tracking-widest">
                Watch Film
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute bottom-6 sm:bottom-10 left-1/2 -translate-x-1/2 sm:left-10 sm:translate-x-0 flex gap-2 sm:gap-3">
        {HERO_IMAGES.map((_, i) => (
          <button 
            key={i}
            onClick={() => setCurrent(i)}
            className={`h-1 rounded-full transition-all duration-500 ${current === i ? 'w-12 bg-white' : 'w-4 bg-white/30'}`}
          />
        ))}
      </div>
    </section>
  );
};
