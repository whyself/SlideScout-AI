import React from 'react';
import { ExtractedFrame } from '../types';

interface SlideCardProps {
  frame: ExtractedFrame;
  onAnalyze: (id: string) => void;
  onDelete: (id: string) => void;
  index: number;
}

export const SlideCard: React.FC<SlideCardProps> = ({ frame, onAnalyze, onDelete, index }) => {
  
  const formatTime = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${min}:${sec.toString().padStart(2, '0')}`;
  };

  return (
    <div className="bg-slate-800 rounded-lg overflow-hidden border border-slate-700 hover:border-blue-500 transition-colors group flex flex-col h-full">
      <div className="relative aspect-video bg-black">
        <img 
          src={frame.imageUrl} 
          alt={`Slide at ${frame.timestamp}`} 
          className="w-full h-full object-contain"
        />
        <div className="absolute top-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded backdrop-blur-sm">
          #{index + 1} • {formatTime(frame.timestamp)}
        </div>
        
        <button 
          onClick={() => onDelete(frame.id)}
          className="absolute top-2 right-2 bg-red-500/80 hover:bg-red-600 text-white w-8 h-8 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          title="Delete Slide"
        >
          <i className="fas fa-trash-alt text-xs"></i>
        </button>
      </div>

      <div className="p-4 flex flex-col flex-grow">
        {frame.analysis ? (
          <div className="flex-grow">
            <h4 className="font-bold text-white text-sm mb-1 line-clamp-1" title={frame.analysis.title}>
              {frame.analysis.title}
            </h4>
            <p className="text-xs text-slate-400 line-clamp-3">
              {frame.analysis.summary}
            </p>
          </div>
        ) : (
          <div className="flex-grow flex items-center justify-center text-slate-500 text-xs italic py-2">
            No analysis data
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-slate-700">
           <button 
             onClick={() => onAnalyze(frame.id)}
             disabled={frame.isProcessing || !!frame.analysis}
             className={`w-full py-1.5 px-3 rounded text-xs font-medium flex items-center justify-center gap-2 transition-colors
               ${frame.analysis 
                 ? 'bg-green-500/10 text-green-400 cursor-default' 
                 : frame.isProcessing 
                    ? 'bg-slate-700 text-slate-400 cursor-wait'
                    : 'bg-blue-600 hover:bg-blue-500 text-white'}`}
           >
             {frame.isProcessing ? (
               <><i className="fas fa-spinner fa-spin"></i> Analyzing...</>
             ) : frame.analysis ? (
               <><i className="fas fa-check"></i> Analyzed</>
             ) : (
               <><i className="fas fa-magic"></i> Analyze Text</>
             )}
           </button>
        </div>
      </div>
    </div>
  );
};
