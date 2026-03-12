
import React, { useEffect, useRef } from 'react';
import mermaid from 'mermaid';

mermaid.initialize({
  startOnLoad: true,
  theme: 'base',
  themeVariables: {
    primaryColor: '#C8A25A',
    primaryTextColor: '#fff',
    primaryBorderColor: '#1e293b',
    lineColor: '#64748b',
    secondaryColor: '#1e293b',
    tertiaryColor: '#f8fafc'
  }
});

interface UMLVisualizerProps {
  chart: string;
  title: string;
  description: string;
}

export const UMLVisualizer: React.FC<UMLVisualizerProps> = ({ chart, title, description }) => {
  const mermaidRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mermaidRef.current) {
      mermaidRef.current.removeAttribute('data-processed');
      mermaid.contentLoaded();
    }
  }, [chart]);

  return (
    <div className="bg-white rounded-[40px] p-8 border border-slate-100 shadow-sm mb-8">
      <div className="mb-6">
        <h3 className="text-2xl font-serif font-bold text-slate-900 mb-2">{title}</h3>
        <p className="text-slate-500 text-sm">{description}</p>
      </div>
      <div className="overflow-x-auto py-8 flex justify-center bg-slate-50 rounded-3xl border border-slate-100">
        <div ref={mermaidRef} className="mermaid">
          {chart}
        </div>
      </div>
    </div>
  );
};
