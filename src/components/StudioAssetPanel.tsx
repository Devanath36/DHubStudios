import React, { useMemo, useState } from 'react';
import {
  Box,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileBox,
  FolderOpen,
  Layers,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { Attachment } from '../types';
import {
  STUDIO_3D_EXTENSIONS,
  STUDIO_COMPOSITE_PRESETS,
  StudioObjectType,
  StudioSceneData,
  StudioSceneRecord,
} from '../types/studio';
import { formatBytes } from '../utils/validation';

interface StudioAssetPanelProps {
  sceneData: StudioSceneData;
  activeSceneId: string | null;
  savedScenes: StudioSceneRecord[];
  attachments: Attachment[];
  selectedObjectId: string | null;
  importing: boolean;
  onSelectObject: (id: string) => void;
  onToggleVisibility: (id: string) => void;
  onDuplicateObject: (id: string) => void;
  onDeleteObject: (id: string) => void;
  onAddObject: (type: StudioObjectType, label: string) => void;
  onImportModelClick: () => void;
  onImportAnimationClick: () => void;
  onLoadAttachmentModel: (att: Attachment) => void;
  onNewScene: () => void;
  onLoadScene: (scene: StudioSceneRecord) => void;
  onDeleteScene: (scene: StudioSceneRecord) => void;
}

export const StudioAssetPanel: React.FC<StudioAssetPanelProps> = ({
  sceneData,
  activeSceneId,
  savedScenes,
  attachments,
  selectedObjectId,
  importing,
  onSelectObject,
  onToggleVisibility,
  onDuplicateObject,
  onDeleteObject,
  onAddObject,
  onImportModelClick,
  onImportAnimationClick,
  onLoadAttachmentModel,
  onNewScene,
  onLoadScene,
  onDeleteScene,
}) => {
  const [tab, setTab] = useState<'scene' | 'assets'>('scene');

  const compositePresets = useMemo(
    () => STUDIO_COMPOSITE_PRESETS.filter((p) => p.category === 'composite'),
    []
  );
  const primitivePresets = useMemo(
    () => STUDIO_COMPOSITE_PRESETS.filter((p) => p.category === 'primitive'),
    []
  );

  const project3DAttachments = useMemo(() => {
    return attachments.filter((att) => {
      const lower = att.fileName.toLowerCase();
      return STUDIO_3D_EXTENSIONS.some((ext) => lower.endsWith(ext));
    });
  }, [attachments]);

  return (
    <aside className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Sub-tabs */}
      <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => setTab('scene')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'scene'
              ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-indigo-50/40 dark:bg-indigo-950/25'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Scene ({sceneData.objects.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('assets')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            tab === 'assets'
              ? 'border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-indigo-50/40 dark:bg-indigo-950/25'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <FolderOpen className="w-3.5 h-3.5" />
          Assets
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {tab === 'scene' ? (
          <>
            {/* Hierarchy */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Scene Objects
              </p>
              {sceneData.objects.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                  Add a model below or import a 3D file.
                </p>
              ) : (
                <div className="space-y-1">
                  {sceneData.objects.map((obj) => {
                    const selected = obj.id === selectedObjectId;
                    return (
                      <div
                        key={obj.id}
                        onClick={() => onSelectObject(obj.id)}
                        className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                          selected
                            ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-100'
                            : 'bg-slate-50/60 dark:bg-slate-800/40 border-transparent hover:border-slate-200 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <Box className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                        <span className="truncate flex-1 font-medium">{obj.name}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleVisibility(obj.id);
                          }}
                          title={obj.visible ? 'Hide object' : 'Show object'}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-pointer"
                        >
                          {obj.visible ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDuplicateObject(obj.id);
                          }}
                          title="Duplicate"
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteObject(obj.id);
                          }}
                          title="Delete"
                          className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-900/50 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Composite showcase models */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Add 3D Models
              </p>
              <div className="space-y-1">
                {compositePresets.map((preset) => (
                  <button
                    key={preset.type}
                    type="button"
                    onClick={() => onAddObject(preset.type, preset.label)}
                    className="w-full text-left px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 hover:border-indigo-300 dark:hover:border-indigo-700 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                        {preset.label}
                      </span>
                      <Plus className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {preset.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Primitives */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Add Primitives
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {primitivePresets.map((preset) => (
                  <button
                    key={preset.type}
                    type="button"
                    onClick={() => onAddObject(preset.type, preset.label)}
                    className="px-2 py-1.5 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:border-indigo-300 dark:hover:border-indigo-700 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer truncate"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Import local 3D / animation files */}
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Import Files
              </p>
              <button
                type="button"
                disabled={importing}
                onClick={onImportModelClick}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {importing ? 'Importing…' : 'Import GLB / GLTF / OBJ / STL / FBX'}
              </button>
              <button
                type="button"
                onClick={onImportAnimationClick}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Import Animation JSON
              </button>
            </div>

            {/* Saved 3D Studio scenes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Saved Scenes ({savedScenes.length})
                </p>
                <button
                  type="button"
                  onClick={onNewScene}
                  className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  + New
                </button>
              </div>
              {savedScenes.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 p-2.5 rounded-lg border border-dashed border-slate-200 dark:border-slate-700">
                  No saved scenes yet. Use Save in the toolbar to store scenes in Firestore.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {savedScenes.map((sc) => {
                    const active = sc.id === activeSceneId;
                    return (
                      <div
                        key={sc.id}
                        className={`p-2 rounded-lg border text-xs transition-colors ${
                          active
                            ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700'
                            : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => onLoadScene(sc)}
                            className="text-left font-semibold text-slate-800 dark:text-slate-100 truncate flex-1 cursor-pointer hover:text-indigo-600 dark:hover:text-indigo-400"
                          >
                            {sc.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteScene(sc)}
                            title="Delete saved scene"
                            className="p-1 rounded text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {sc.objects.length} obj · {sc.duration}s
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Project 3D attachments */}
            <div className="space-y-2">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Project 3D Attachments ({project3DAttachments.length})
              </p>
              {project3DAttachments.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 p-2.5 rounded-lg border border-dashed border-slate-200 dark:border-slate-700">
                  Attach GLB, GLTF, OBJ, STL, or FBX files to any D Hub Studio project to load them here.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {project3DAttachments.map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      disabled={importing}
                      onClick={() => onLoadAttachmentModel(att)}
                      className="w-full flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/50 hover:border-indigo-300 dark:hover:border-indigo-700 text-left transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <FileBox className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-medium text-slate-800 dark:text-slate-100 truncate">
                          {att.fileName}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatBytes(att.fileSize)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
