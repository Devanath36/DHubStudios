import React, { useState } from 'react';
import { Flame, RotateCcw, Sparkles, Sun, Sunset, X } from 'lucide-react';
import {
  STUDIO_LIGHT_PRESETS,
  StudioLightPreset,
  StudioSceneData,
} from '../types/studio';

interface StudioLightingPanelProps {
  sceneData: StudioSceneData;
  onApplyPreset: (presetId: StudioLightPreset, matchBackdrop: boolean) => void;
  onUpdateSceneData: (patch: Partial<StudioSceneData>) => void;
  onClose: () => void;
}

function PresetIcon({ id }: { id: StudioLightPreset }) {
  if (id === 'sunset') return <Sunset className="w-4 h-4 shrink-0" />;
  if (id === 'dramatic_rim') return <Flame className="w-4 h-4 shrink-0" />;
  if (id === 'studio_warm') return <Sun className="w-4 h-4 shrink-0" />;
  return <Sparkles className="w-3.5 h-3.5 shrink-0" />;
}

export const StudioLightingPanel: React.FC<StudioLightingPanelProps> = ({
  sceneData,
  onApplyPreset,
  onUpdateSceneData,
  onClose,
}) => {
  const [matchBackdrop, setMatchBackdrop] = useState(true);

  const featured = STUDIO_LIGHT_PRESETS.filter((p) => p.featured);
  const secondary = STUDIO_LIGHT_PRESETS.filter((p) => !p.featured);
  const activePreset =
    STUDIO_LIGHT_PRESETS.find((p) => p.id === sceneData.lightPreset) ||
    STUDIO_LIGHT_PRESETS[0];

  const handleResetIntensities = () => {
    onUpdateSceneData({
      keyLightIntensity: activePreset.keyIntensity,
      fillLightIntensity: activePreset.fillIntensity,
      rimLightIntensity: activePreset.rimIntensity,
    });
  };

  return (
    <section
      aria-label="Lighting presets panel"
      className="absolute top-3 right-3 z-10 w-[268px] max-w-[calc(100%-1.5rem)] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5 min-w-0">
          <Sun className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            Lighting Presets
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Close lighting panel"
          aria-label="Close lighting panel"
          className="inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 space-y-3">
        {/* Featured primary setups: Studio, Sunset, Dramatic */}
        <div className="grid grid-cols-3 gap-1.5">
          {featured.map((preset) => {
            const active = sceneData.lightPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onApplyPreset(preset.id, matchBackdrop)}
                className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border text-center transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-800 dark:text-indigo-200'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div
                  className="w-full h-2.5 rounded-sm border border-black/10 dark:border-white/10"
                  style={{
                    background: `linear-gradient(90deg, ${preset.keyColor} 0%, ${preset.fillColor} 55%, ${preset.rimColor} 100%)`,
                  }}
                />
                <PresetIcon id={preset.id} />
                <span className="text-[11px] font-semibold leading-tight">
                  {preset.shortLabel}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
          {activePreset.label}: {activePreset.subtitle}
        </p>

        {/* Secondary presets */}
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200 dark:border-slate-800">
          {secondary.map((preset) => {
            const active = sceneData.lightPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => onApplyPreset(preset.id, matchBackdrop)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-500 text-indigo-700 dark:text-indigo-200'
                    : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: preset.keyColor }}
                />
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Fine-tune sliders */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Light Balance
            </span>
            <button
              type="button"
              onClick={handleResetIntensities}
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Reset
            </button>
          </div>

          {(
            [
              ['keyLightIntensity', 'Key', 0, 4],
              ['fillLightIntensity', 'Fill', 0, 3],
              ['rimLightIntensity', 'Rim', 0, 4],
            ] as const
          ).map(([key, label, min, max]) => (
            <div key={key} className="flex items-center gap-2">
              <span className="w-8 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                {label}
              </span>
              <input
                type="range"
                min={min}
                max={max}
                step={0.05}
                value={sceneData[key]}
                onChange={(e) =>
                  onUpdateSceneData({ [key]: Number(e.target.value) })
                }
                className="flex-1 accent-indigo-600 cursor-pointer"
              />
              <span className="w-8 text-right text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {sceneData[key].toFixed(1)}
              </span>
            </div>
          ))}
        </div>

        {/* Match backdrop option */}
        <label className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
          <span>Match backdrop mood</span>
          <input
            type="checkbox"
            checked={matchBackdrop}
            onChange={(e) => setMatchBackdrop(e.target.checked)}
            className="w-3.5 h-3.5 accent-indigo-600 cursor-pointer"
          />
        </label>
      </div>
    </section>
  );
};
