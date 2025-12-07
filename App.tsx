import React, { useState, useRef, useEffect } from 'react';
import { processVideo } from './services/videoProcessor';
import { analyzeSlideWithGemini } from './services/geminiService';
import { ExtractedFrame, ProcessingSettings, ProcessingStatus } from './types';
import { SettingsPanel } from './components/SettingsPanel';
import { SlideCard } from './components/SlideCard';

const App: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<ProcessingStatus>(ProcessingStatus.IDLE);
  const [progress, setProgress] = useState(0);
  const [frames, setFrames] = useState<ExtractedFrame[]>([]);
  const [settings, setSettings] = useState<ProcessingSettings>({
    threshold: 85, // Default sensitivity
    interval: 1.0, // Default 1 second
    minDuration: 2
  });
  
  // Ref for auto-scrolling the gallery if needed, or keeping track of active operations
  const framesEndRef = useRef<HTMLDivElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const selectedFile = event.target.files[0];
      setFile(selectedFile);
      setVideoUrl(URL.createObjectURL(selectedFile));
      setFrames([]);
      setStatus(ProcessingStatus.IDLE);
      setProgress(0);
    }
  };

  const startExtraction = async () => {
    if (!file) return;

    setStatus(ProcessingStatus.PROCESSING);
    setFrames([]);
    setProgress(0);

    try {
      const extracted = await processVideo(file, settings, (prog, frame) => {
        setProgress(Math.round(prog));
        if (frame) {
          setFrames(prev => [...prev, frame]);
        }
      });
      setStatus(ProcessingStatus.COMPLETED);
    } catch (error) {
      console.error(error);
      setStatus(ProcessingStatus.ERROR);
    }
  };

  const handleAnalyzeSlide = async (id: string) => {
    const frameIndex = frames.findIndex(f => f.id === id);
    if (frameIndex === -1) return;

    // Update state to loading
    const updatedFrames = [...frames];
    updatedFrames[frameIndex] = { ...updatedFrames[frameIndex], isProcessing: true };
    setFrames(updatedFrames);

    try {
      const result = await analyzeSlideWithGemini(updatedFrames[frameIndex].blob);
      
      setFrames(current => {
        const idx = current.findIndex(f => f.id === id);
        if (idx === -1) return current;
        const newFrames = [...current];
        newFrames[idx] = { 
            ...newFrames[idx], 
            analysis: result, 
            isProcessing: false 
        };
        return newFrames;
      });
    } catch (error) {
      console.error("Analysis failed", error);
      setFrames(current => {
        const idx = current.findIndex(f => f.id === id);
        if (idx === -1) return current;
        const newFrames = [...current];
        newFrames[idx] = { ...newFrames[idx], isProcessing: false }; // Just clear processing flag
        return newFrames;
      });
    }
  };

  const handleAnalyzeAll = async () => {
    // Process sequentially to avoid rate limits if any, or just fire all
    // Let's do a simple loop
    for (const frame of frames) {
        if (!frame.analysis && !frame.isProcessing) {
            handleAnalyzeSlide(frame.id);
        }
    }
  };

  const handleDeleteSlide = (id: string) => {
    setFrames(prev => prev.filter(f => f.id !== id));
  };

  const handleDownloadPPTConfig = () => {
      // Since we can't easily bundle pptxgenjs, we will create a structured JSON 
      // that a python script or another tool could ingest, OR just download images.
      // Ideally, in a real app, we'd use pptxgenjs here.
      alert("In a full build environment, this would trigger PptxGenJS to download a .pptx file with " + frames.length + " slides.");
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 py-4 px-6 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-500/20">
              <i className="fas fa-layer-group text-xl text-white"></i>
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">SlideScout AI</h1>
              <p className="text-xs text-slate-400">Video-to-Presentation Extractor</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
             {frames.length > 0 && (
                <div className="text-sm text-slate-400">
                    <span className="text-white font-bold">{frames.length}</span> slides found
                </div>
             )}
            <a 
              href="https://github.com" 
              target="_blank" 
              rel="noreferrer" 
              className="text-slate-400 hover:text-white transition-colors"
            >
              <i className="fab fa-github text-xl"></i>
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow p-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Controls & Preview */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Upload Area */}
            <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-all duration-300
              ${file ? 'border-slate-600 bg-slate-800/50' : 'border-blue-500/50 bg-slate-800 hover:bg-slate-750 hover:border-blue-400'}`}>
              <input 
                type="file" 
                accept="video/*" 
                onChange={handleFileChange} 
                className="hidden" 
                id="video-upload"
              />
              <label htmlFor="video-upload" className="cursor-pointer block">
                {file ? (
                  <div>
                    <i className="fas fa-file-video text-4xl text-blue-400 mb-3"></i>
                    <p className="text-white font-medium truncate max-w-[200px] mx-auto">{file.name}</p>
                    <p className="text-sm text-slate-400 mt-1">{(file.size / (1024*1024)).toFixed(1)} MB</p>
                    <button className="text-xs text-red-400 mt-4 hover:underline" onClick={(e) => {
                        e.preventDefault();
                        setFile(null);
                        setVideoUrl(null);
                    }}>Remove</button>
                  </div>
                ) : (
                  <div>
                    <i className="fas fa-cloud-upload-alt text-4xl text-slate-500 mb-3"></i>
                    <p className="text-slate-200 font-medium">Click to upload video</p>
                    <p className="text-xs text-slate-500 mt-2">MP4, WEBM, MOV supported</p>
                  </div>
                )}
              </label>
            </div>

            {/* Video Preview */}
            {videoUrl && (
              <div className="rounded-xl overflow-hidden shadow-lg border border-slate-700 bg-black relative">
                 <video src={videoUrl} controls className="w-full aspect-video" />
                 {status === ProcessingStatus.PROCESSING && (
                     <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center backdrop-blur-sm z-10">
                        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                        <p className="text-white font-bold">Extracting Slides...</p>
                        <p className="text-blue-300 text-sm mt-1">{progress}% Complete</p>
                     </div>
                 )}
              </div>
            )}

            {/* Settings & Actions */}
            <SettingsPanel 
                settings={settings} 
                onChange={setSettings} 
                disabled={status === ProcessingStatus.PROCESSING}
            />

            <button
              onClick={startExtraction}
              disabled={!file || status === ProcessingStatus.PROCESSING}
              className={`w-full py-4 rounded-xl font-bold text-lg shadow-lg flex items-center justify-center gap-2 transition-all transform active:scale-95
                ${!file || status === ProcessingStatus.PROCESSING
                  ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-blue-500/25'}`}
            >
              {status === ProcessingStatus.PROCESSING ? 'Processing...' : 'Start Extraction'}
            </button>
            
            {status === ProcessingStatus.ERROR && (
                <div className="bg-red-500/10 border border-red-500/50 text-red-400 px-4 py-3 rounded-lg text-sm">
                    <i className="fas fa-exclamation-circle mr-2"></i> Error processing video. Try a different file or format.
                </div>
            )}

          </div>

          {/* Right Column: Results */}
          <div className="lg:col-span-8 flex flex-col h-[calc(100vh-140px)]">
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-bold text-white">Extracted Slides</h2>
                <div className="flex gap-2">
                    {frames.length > 0 && (
                        <>
                            <button 
                                onClick={handleAnalyzeAll}
                                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                            >
                                <i className="fas fa-wand-magic-sparkles"></i> AI Analyze All
                            </button>
                            <button 
                                onClick={handleDownloadPPTConfig}
                                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                            >
                                <i className="fas fa-file-powerpoint"></i> Export PPT
                            </button>
                        </>
                    )}
                </div>
            </div>

            <div className="flex-grow bg-slate-800/30 border border-slate-700/50 rounded-2xl p-6 overflow-y-auto relative">
                {frames.length === 0 ? (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500">
                        <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-4">
                            <i className="fas fa-images text-3xl opacity-50"></i>
                        </div>
                        <p className="text-lg">No slides extracted yet.</p>
                        <p className="text-sm opacity-70">Upload a video and click Start Extraction.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {frames.map((frame, idx) => (
                            <SlideCard 
                                key={frame.id} 
                                index={idx}
                                frame={frame} 
                                onAnalyze={handleAnalyzeSlide}
                                onDelete={handleDeleteSlide}
                            />
                        ))}
                    </div>
                )}
                <div ref={framesEndRef} />
            </div>
          </div>

        </div>
      </main>
    </div>
  );
};

export default App;
