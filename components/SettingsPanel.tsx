import React from 'react';
import { ProcessingSettings } from '../types';

interface SettingsPanelProps {
  settings: ProcessingSettings;
  onChange: (s: ProcessingSettings) => void;
  disabled: boolean;
}

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ settings, onChange, disabled }) => {
  const handleThresholdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({ ...settings, threshold: parseInt(e.target.value) });
  };

  const handleIntervalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange({ ...settings, interval: parseFloat(e.target.value) });
  };

  return (
    <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg mb-6">
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <i className="fas fa-sliders-h text-blue-400"></i> Extraction Settings
      </h3>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <div className="flex justify-between mb-2">
            <label className="text-sm font-medium text-slate-300">Sensitivity Threshold</label>
            <span className="text-sm font-bold text-blue-400">{settings.threshold}%</span>
          </div>
          <input
            type="range"
            min="1"
            max="99"
            value={settings.threshold}
            onChange={handleThresholdChange}
            disabled={disabled}
            className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
          <p className="text-xs text-slate-500 mt-2">
            Higher values detect smaller changes. Lower values ignore animations/cursor movements.
          </p>
        </div>

        <div>
           <div className="flex justify-between mb-2">
            <label className="text-sm font-medium text-slate-300">Scan Interval</label>
            <span className="text-sm font-bold text-blue-400">{settings.interval}s</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="10"
            step="0.5"
            value={settings.interval}
            onChange={handleIntervalChange}
            disabled={disabled}
            className="w-full h-2 bg-slate-600 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
           <p className="text-xs text-slate-500 mt-2">
            How often to check for changes. Lower values are more precise but slower.
          </p>
        </div>
      </div>
    </div>
  );
};
