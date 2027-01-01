import React, { useMemo } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Square,
  Trash2,
} from 'lucide-react';
import { StudioSceneData } from '../types/studio';

interface StudioTimelineProps {
  sceneData: StudioSceneData;
  selectedObjectId: string | null;
  currentTime: number;
  isPlaying: boolean;
  collapsed: boolean;
  selectedKeyframe: { trackType: 'object' | 'camera'; objectId?: string; id: string } | null;
  onToggleCollapse: () => void;
  onTogglePlay: () => void;
  onStop: () => void;
  onReplay: () => void;
  onScrub: (time: number) => void;
  onToggleLoop: () => void;
  onSpeedChange: (speed: number) => void;
  onDurationChange: (duration: number) => void;
  onAddObjectKeyframe: () => void;
  onAddCameraKeyframe: () => void;
  onSelectKeyframe: (
    kf: { trackType: 'object' | 'camera'; objectId?: string; id: string },
    time: number
  ) => void;
  onDeleteSelectedKeyframe: () => void;
}

const SPEED_OPTIONS = [0.25, 0.5, 1, 1.5, 2];

export const StudioTimeline: React.FC<StudioTimelineProps> = ({
  sceneData,
  selectedObjectId,
  currentTime,
  isPlaying,
  collapsed,
  selectedKeyframe,
  onToggleCollapse,
  onTogglePlay,
  onStop,
  onReplay,
  onScrub,
  onToggleLoop,
  onSpeedChange,
  onDurationChange,
  onAddObjectKeyframe,
  onAddCameraKeyframe,
  onSelectKeyframe,
  onDeleteSelectedKeyframe,
}) => {
  const duration = Math.max(1, sceneData.duration);
  const playheadPct = Math.min(100, Math.max(0, (currentTime / duration) * 100));

  const ticks = useMemo(() => {
    const count = duration <= 6 ? duration : 6;
    const arr: number[] = [];
    for (let i = 0; i <= count; i++) {
      arr.push(Number(((i / count) * duration).toFixed(1)));
    }
    return arr;
  }, [duration]);

  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onScrub(Number((ratio * duration).toFixed(2)));
  };

  return (
    <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0 select-none">
      {/* Control strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            title={isPlaying ? 'Pause' : 'Play'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={onStop}
            title="Stop"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onReplay}
            title="Replay from 0s"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleLoop}
            title={sceneData.loop ? 'Loop enabled' : 'Loop disabled'}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer ${
              sceneData.loop
                ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>

          <span className="ml-1.5 px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
            {currentTime.toFixed(2)}s / {duration.toFixed(1)}s
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onAddObjectKeyframe}
            disabled={!selectedObjectId}
            className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
            title="Add keyframe for selected object at playhead"
          >
            <Plus className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
            Object KF
          </button>
          <button
            type="button"
            onClick={onAddCameraKeyframe}
            className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
            title="Capture current camera view as a keyframe"
          >
            <Camera className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
            Camera KF
          </button>
          {selectedKeyframe && (
            <button
              type="button"
              onClick={onDeleteSelectedKeyframe}
              className="inline-flex items-center gap-1 px-2 h-7 rounded-lg text-[11px] font-semibold border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer"
              title="Delete selected keyframe"
            >
              <Trash2 className="w-3 h-3" />
              Delete KF
            </button>
          )}

          <div className="flex items-center gap-1 ml-1 pl-2 border-l border-slate-200 dark:border-slate-800">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Speed
            </label>
            <select
              value={sceneData.playbackSpeed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              className="h-7 px-1.5 rounded-md text-[11px] font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100"
            >
              {SPEED_OPTIONS.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}x
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <label className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Dur
            </label>
            <input
              type="number"
              min={1}
              max={120}
              step={1}
              value={sceneData.duration}
              onChange={(e) => {
                const v = Math.max(1, Math.min(120, Number(e.target.value) || 6));
                onDurationChange(v);
              }}
              className="w-14 h-7 px-1.5 rounded-md text-[11px] font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 tabular-nums"
            />
            <span className="text-[10px] text-slate-500 dark:text-slate-400">s</span>
          </div>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title={collapsed ? 'Expand timeline' : 'Collapse timeline'}
          >
            {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Expandable tracks */}
      {!collapsed && (
        <div className="max-h-40 overflow-y-auto">
          {/* Ruler */}
          <div className="flex items-stretch border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
            <div className="w-36 sm:w-44 shrink-0 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-r border-slate-200 dark:border-slate-800">
              Timeline Tracks
            </div>
            <div
              className="relative flex-1 px-2 py-1.5 cursor-pointer"
              onClick={handleRulerClick}
            >
              <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                {ticks.map((t, idx) => (
                  <span key={`${t}-${idx}`}>{t}s</span>
                ))}
              </div>
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-indigo-600 dark:bg-indigo-400 pointer-events-none"
                style={{ left: `calc(${playheadPct}% - 1px)` }}
              />
            </div>
          </div>

          {/* Camera track */}
          <div className="flex items-stretch border-b border-slate-100 dark:border-slate-800/80 h-8">
            <div className="w-36 sm:w-44 shrink-0 px-3 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
              <Camera className="w-3 h-3 shrink-0" />
              <span className="truncate">Camera Path</span>
            </div>
            <div
              className="relative flex-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
              onClick={handleRulerClick}
            >
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-indigo-500/70 pointer-events-none"
                style={{ left: `${playheadPct}%` }}
              />
              {sceneData.cameraKeyframes.map((kf) => {
                const left = Math.max(0, Math.min(100, (kf.time / duration) * 100));
                const isActive =
                  selectedKeyframe?.trackType === 'camera' && selectedKeyframe.id === kf.id;
                return (
                  <button
                    key={kf.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectKeyframe({ trackType: 'camera', id: kf.id }, kf.time);
                    }}
                    title={`Camera @ ${kf.time.toFixed(2)}s (${kf.easing})`}
                    className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rotate-45 border transition-transform cursor-pointer ${
                      isActive
                        ? 'bg-emerald-500 border-white dark:border-slate-900 scale-125'
                        : 'bg-emerald-400/90 border-emerald-700 dark:border-emerald-200 hover:scale-110'
                    }`}
                    style={{ left: `${left}%` }}
                  />
                );
              })}
            </div>
          </div>

          {/* Object tracks */}
          {sceneData.objects.map((obj) => {
            const isSel = obj.id === selectedObjectId;
            return (
              <div
                key={obj.id}
                className={`flex items-stretch border-b border-slate-100 dark:border-slate-800/70 h-8 ${
                  isSel ? 'bg-indigo-50/50 dark:bg-indigo-950/25' : ''
                }`}
              >
                <div className="w-36 sm:w-44 shrink-0 px-3 flex items-center text-[11px] font-medium text-slate-700 dark:text-slate-300 border-r border-slate-200 dark:border-slate-800 truncate">
                  <span className="truncate">{obj.name}</span>
                </div>
                <div
                  className="relative flex-1 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                  onClick={handleRulerClick}
                >
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-indigo-500/70 pointer-events-none"
                    style={{ left: `${playheadPct}%` }}
                  />
                  {obj.keyframes.map((kf) => {
                    const left = Math.max(0, Math.min(100, (kf.time / duration) * 100));
                    const isActive =
                      selectedKeyframe?.trackType === 'object' &&
                      selectedKeyframe.objectId === obj.id &&
                      selectedKeyframe.id === kf.id;
                    return (
                      <button
                        key={kf.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectKeyframe(
                            { trackType: 'object', objectId: obj.id, id: kf.id },
                            kf.time
                          );
                        }}
                        title={`${obj.name} @ ${kf.time.toFixed(2)}s (${kf.easing})`}
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rotate-45 border transition-transform cursor-pointer ${
                          isActive
                            ? 'bg-indigo-600 border-white dark:border-slate-900 scale-125'
                            : 'bg-indigo-400 border-indigo-700 dark:border-indigo-200 hover:scale-110'
                        }`}
                        style={{ left: `${left}%` }}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
