import React, { useState } from 'react';
import { RotateCcw, Sliders, Sun, Upload } from 'lucide-react';
import { Project } from '../types';
import {
  STUDIO_BACKGROUND_PRESETS,
  STUDIO_LIGHT_PRESETS,
  STUDIO_TEXTURE_OPTIONS,
  StudioBackgroundPreset,
  StudioEasing,
  StudioLightPreset,
  StudioMaterialConfig,
  StudioSceneData,
  StudioSceneObject,
  StudioTexturePreset,
  Vec3Tuple,
} from '../types/studio';

interface StudioPropertiesPanelProps {
  sceneData: StudioSceneData;
  selectedObject: StudioSceneObject | null;
  relatedProjectId: string;
  projects: Project[];
  selectedKeyframeEasing: StudioEasing | null;
  onUpdateObject: (id: string, patch: Partial<StudioSceneObject>) => void;
  onUpdateObjectMaterial: (id: string, patch: Partial<StudioMaterialConfig>) => void;
  onUpdateSceneData: (patch: Partial<StudioSceneData>) => void;
  onChangeRelatedProject: (projectId: string) => void;
  onUploadCustomTextureClick: () => void;
  onChangeKeyframeEasing: (easing: StudioEasing) => void;
}

const EASING_OPTIONS: Array<{ id: StudioEasing; label: string }> = [
  { id: 'linear', label: 'Linear' },
  { id: 'easeInOut', label: 'Ease In-Out' },
  { id: 'easeOut', label: 'Ease Out' },
  { id: 'easeIn', label: 'Ease In' },
  { id: 'step', label: 'Step (Hold)' },
];

export const StudioPropertiesPanel: React.FC<StudioPropertiesPanelProps> = ({
  sceneData,
  selectedObject,
  relatedProjectId,
  projects,
  selectedKeyframeEasing,
  onUpdateObject,
  onUpdateObjectMaterial,
  onUpdateSceneData,
  onChangeRelatedProject,
  onUploadCustomTextureClick,
  onChangeKeyframeEasing,
}) => {
  const [tab, setTab] = useState<'object' | 'scene'>('object');

  const updateVecField = (
    field: 'position' | 'rotation' | 'scale',
    index: 0 | 1 | 2,
    raw: string
  ) => {
    if (!selectedObject) return;
    const val = Number(raw);
    if (!Number.isFinite(val)) return;
    const next = [...selectedObject[field]] as Vec3Tuple;
    next[index] = field === 'scale' ? Math.max(0.05, val) : val;
    onUpdateObject(selectedObject.id, { [field]: next });
  };

  return (
    <aside className="flex flex-col h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 overflow-hidden">
      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => setTab('object')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'object'
              ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-indigo-50/40 dark:bg-indigo-950/25'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          Object
        </button>
        <button
          type="button"
          onClick={() => setTab('scene')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'scene'
              ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-indigo-50/40 dark:bg-indigo-950/25'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Sun className="w-3.5 h-3.5" />
          Scene
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {tab === 'object' ? (
          !selectedObject ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl px-3">
              Select an object in the 3D viewport or Scene hierarchy to edit transforms and materials.
            </div>
          ) : (
            <>
              {/* Name */}
              <div className="space-y-1">
                <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Name
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={selectedObject.name}
                  onChange={(e) =>
                    onUpdateObject(selectedObject.id, { name: e.target.value })
                  }
                  className="w-full h-8 px-2.5 rounded-lg text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Active keyframe easing */}
              {selectedKeyframeEasing && (
                <div className="space-y-1 p-2.5 rounded-lg bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Selected Keyframe Easing
                  </label>
                  <select
                    value={selectedKeyframeEasing}
                    onChange={(e) =>
                      onChangeKeyframeEasing(e.target.value as StudioEasing)
                    }
                    className="w-full h-8 px-2 rounded-md text-xs bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-700 text-slate-900 dark:text-slate-100"
                  >
                    {EASING_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Transform */}
              <div className="space-y-2.5 pt-1 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Transform
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateObject(selectedObject.id, {
                        position: [0, 0, 0],
                        rotation: [0, 0, 0],
                        scale: [1, 1, 1],
                      })
                    }
                    className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    Reset
                  </button>
                </div>

                {(['position', 'rotation', 'scale'] as const).map((field) => (
                  <div key={field} className="space-y-1">
                    <span className="text-[11px] font-medium capitalize text-slate-700 dark:text-slate-300">
                      {field} {field === 'rotation' ? '(deg)' : ''}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                        <label key={axis} className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-1.5 h-7">
                          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500">
                            {axis}
                          </span>
                          <input
                            type="number"
                            step={field === 'rotation' ? 5 : 0.1}
                            value={selectedObject[field][idx as 0 | 1 | 2]}
                            onChange={(e) =>
                              updateVecField(field, idx as 0 | 1 | 2, e.target.value)
                            }
                            className="w-full min-w-0 bg-transparent text-[11px] font-mono text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* PBR Material */}
              {selectedObject.type !== 'imported_model' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Material &amp; Texture
                  </p>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-700 dark:text-slate-300">Base Color</span>
                    <input
                      type="color"
                      value={selectedObject.material.color}
                      onChange={(e) =>
                        onUpdateObjectMaterial(selectedObject.id, { color: e.target.value })
                      }
                      className="w-10 h-7 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-slate-700 dark:text-slate-300">
                      Texture Map
                    </label>
                    <select
                      value={selectedObject.material.texturePreset}
                      onChange={(e) => {
                        const preset = e.target.value as StudioTexturePreset;
                        if (preset === 'custom' && !selectedObject.material.customTextureDataUrl) {
                          onUploadCustomTextureClick();
                        } else {
                          onUpdateObjectMaterial(selectedObject.id, { texturePreset: preset });
                        }
                      }}
                      className="w-full h-8 px-2 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
                    >
                      {STUDIO_TEXTURE_OPTIONS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={onUploadCustomTextureClick}
                      className="w-full inline-flex items-center justify-center gap-1.5 h-7 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      Upload Texture Image
                    </button>
                  </div>

                  {(
                    [
                      ['metalness', 'Metalness', 0, 1, 0.05],
                      ['roughness', 'Roughness', 0.05, 1, 0.05],
                      ['clearcoat', 'Clearcoat', 0, 1, 0.05],
                      ['opacity', 'Opacity', 0.1, 1, 0.05],
                      ['emissiveIntensity', 'Glow', 0, 2, 0.05],
                    ] as const
                  ).map(([key, label, min, max, step]) => (
                    <div key={key} className="space-y-0.5">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-700 dark:text-slate-300">{label}</span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {selectedObject.material[key].toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={selectedObject.material[key]}
                        onChange={(e) =>
                          onUpdateObjectMaterial(selectedObject.id, {
                            [key]: Number(e.target.value),
                          })
                        }
                        className="w-full accent-indigo-600 cursor-pointer"
                      />
                    </div>
                  ))}

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-slate-700 dark:text-slate-300">Glow Color</span>
                    <input
                      type="color"
                      value={selectedObject.material.emissive}
                      onChange={(e) =>
                        onUpdateObjectMaterial(selectedObject.id, { emissive: e.target.value })
                      }
                      className="w-10 h-7 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                    />
                  </div>

                  <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <span>Wireframe</span>
                    <input
                      type="checkbox"
                      checked={selectedObject.material.wireframe}
                      onChange={(e) =>
                        onUpdateObjectMaterial(selectedObject.id, {
                          wireframe: e.target.checked,
                        })
                      }
                      className="accent-indigo-600 w-4 h-4 cursor-pointer"
                    />
                  </label>
                </div>
              )}

              {/* Shadow flags */}
              <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <span>Cast Shadow</span>
                  <input
                    type="checkbox"
                    checked={selectedObject.castShadow}
                    onChange={(e) =>
                      onUpdateObject(selectedObject.id, { castShadow: e.target.checked })
                    }
                    className="accent-indigo-600 w-4 h-4 cursor-pointer"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <span>Receive Shadow</span>
                  <input
                    type="checkbox"
                    checked={selectedObject.receiveShadow}
                    onChange={(e) =>
                      onUpdateObject(selectedObject.id, { receiveShadow: e.target.checked })
                    }
                    className="accent-indigo-600 w-4 h-4 cursor-pointer"
                  />
                </label>
              </div>
            </>
          )
        ) : (
          <>
            {/* Lighting presets */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Lighting Rig
              </p>
              <div className="grid grid-cols-1 gap-1.5">
                {STUDIO_LIGHT_PRESETS.map((preset) => {
                  const active = sceneData.lightPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateSceneData({
                          lightPreset: preset.id as StudioLightPreset,
                          keyLightIntensity: preset.keyIntensity,
                          fillLightIntensity: preset.fillIntensity,
                          rimLightIntensity: preset.rimIntensity,
                        })
                      }
                      className={`px-2.5 py-2 rounded-lg text-left border transition-colors cursor-pointer ${
                        active
                          ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-700 text-indigo-700 dark:text-indigo-200'
                          : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{preset.label}</span>
                        <span
                          className="w-10 h-2 rounded-sm border border-black/10 dark:border-white/10 shrink-0"
                          style={{
                            background: `linear-gradient(90deg, ${preset.keyColor} 0%, ${preset.fillColor} 55%, ${preset.rimColor} 100%)`,
                          }}
                        />
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {preset.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Light sliders */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              {(
                [
                  ['keyLightIntensity', 'Key Light', 0, 4],
                  ['fillLightIntensity', 'Fill / Ambient', 0, 3],
                  ['rimLightIntensity', 'Rim Light', 0, 4],
                ] as const
              ).map(([key, label, min, max]) => (
                <div key={key} className="space-y-0.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-700 dark:text-slate-300">{label}</span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {sceneData[key].toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={min}
                    max={max}
                    step={0.05}
                    value={sceneData[key]}
                    onChange={(e) =>
                      onUpdateSceneData({ [key]: Number(e.target.value) })
                    }
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              ))}
            </div>

            {/* Stage background */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Backdrop
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {STUDIO_BACKGROUND_PRESETS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    title={bg.label}
                    onClick={() =>
                      onUpdateSceneData({
                        backgroundPreset: bg.id as StudioBackgroundPreset,
                      })
                    }
                    className={`h-8 rounded-lg border-2 transition-transform cursor-pointer ${
                      sceneData.backgroundPreset === bg.id
                        ? 'border-indigo-500 scale-105'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                    style={{ backgroundColor: bg.hex }}
                  />
                ))}
              </div>
              <label className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300 pt-1 cursor-pointer">
                <span>Show Floor Grid</span>
                <input
                  type="checkbox"
                  checked={sceneData.showGrid}
                  onChange={(e) =>
                    onUpdateSceneData({ showGrid: e.target.checked })
                  }
                  className="accent-indigo-600 w-4 h-4 cursor-pointer"
                />
              </label>
            </div>

            {/* Link to D Hub Studio project */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Linked D Hub Studio Project
              </label>
              <select
                value={relatedProjectId}
                onChange={(e) => onChangeRelatedProject(e.target.value)}
                className="w-full h-8 px-2 rounded-lg text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
              >
                <option value="">None (Standalone Scene)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                Link a project to save exported GLB scenes directly as project attachments.
              </p>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
