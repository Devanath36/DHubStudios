import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  MousePointer2,
  Move,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCw,
  Save,
  Scaling,
  Sun,
  Upload,
} from 'lucide-react';
import { Attachment, Project } from '../types';
import {
  createDefaultStudioSceneData,
  makeDefaultMaterial,
  STUDIO_3D_EXTENSIONS,
  STUDIO_LIGHT_PRESETS,
  STUDIO_LIMITS,
  STUDIO_TEXTURE_EXTENSIONS,
  StudioEasing,
  StudioLightPreset,
  StudioMaterialConfig,
  StudioObjectType,
  StudioSceneData,
  StudioSceneObject,
  StudioSceneRecord,
  StudioTransformMode,
  Vec3Tuple,
} from '../types/studio';
import { playFeedbackSound } from '../services/audioFeedbackService';
import {
  createAnimationJsonBlob,
  load3DModelFromFile,
  load3DModelFromUrl,
  parseAnimationJsonText,
  readImageFileAsDataUrl,
  sanitizeExportFilename,
  triggerBlobDownload,
} from '../services/studioIO';
import {
  createStudioScene,
  deleteStudioScene,
  updateStudioScene,
} from '../services/studioSceneService';
import { StudioAssetPanel } from './StudioAssetPanel';
import { StudioLightingPanel } from './StudioLightingPanel';
import { StudioPropertiesPanel } from './StudioPropertiesPanel';
import { StudioTimeline } from './StudioTimeline';
import {
  StudioCameraPreset,
  StudioViewport,
  StudioViewportHandle,
} from './StudioViewport';

interface StudioViewProps {
  projects: Project[];
  attachments: Attachment[];
  savedScenes: StudioSceneRecord[];
  onUploadExportToProject: (projectId: string, file: File) => Promise<void>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const DEFAULT_SCENE_NAME = 'Orbital Showcase';

export const StudioView: React.FC<StudioViewProps> = ({
  projects,
  attachments,
  savedScenes,
  onUploadExportToProject,
  onSuccess,
  onError,
}) => {
  const viewportRef = useRef<StudioViewportHandle | null>(null);
  const modelInputRef = useRef<HTMLInputElement | null>(null);
  const textureInputRef = useRef<HTMLInputElement | null>(null);
  const animInputRef = useRef<HTMLInputElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [sceneName, setSceneName] = useState<string>(DEFAULT_SCENE_NAME);
  const [relatedProjectId, setRelatedProjectId] = useState<string>('');
  const [sceneData, setSceneData] = useState<StudioSceneData>(() =>
    createDefaultStudioSceneData()
  );
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(
    'obj_gyro_hero'
  );
  const [transformMode, setTransformMode] =
    useState<StudioTransformMode>('translate');
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedKeyframe, setSelectedKeyframe] = useState<{
    trackType: 'object' | 'camera';
    objectId?: string;
    id: string;
  } | null>(null);

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [timelineCollapsed, setTimelineCollapsed] = useState(false);
  const [lightingOpen, setLightingOpen] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : false)
  );
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'assets' | 'props'>('none');
  const [activeCameraPreset, setActiveCameraPreset] =
    useState<StudioCameraPreset | null>('home');
  const [exportOpen, setExportOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleApplyLightingPreset = useCallback(
    (presetId: StudioLightPreset, matchBackdrop: boolean) => {
      const preset = STUDIO_LIGHT_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setSceneData((prev) => ({
        ...prev,
        lightPreset: preset.id,
        keyLightIntensity: preset.keyIntensity,
        fillLightIntensity: preset.fillIntensity,
        rimLightIntensity: preset.rimIntensity,
        ...(matchBackdrop ? { backgroundPreset: preset.suggestedBackground } : {}),
      }));
      playFeedbackSound('studio_action');
    },
    []
  );

  // Close export dropdown on outside click
  useEffect(() => {
    if (!exportOpen) return;
    const handler = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportOpen(false);
      }
    };
    window.addEventListener('mousedown', handler);
    return () => window.removeEventListener('mousedown', handler);
  }, [exportOpen]);

  const selectedObject = useMemo(
    () => sceneData.objects.find((o) => o.id === selectedObjectId) || null,
    [sceneData.objects, selectedObjectId]
  );

  const selectedKeyframeEasing: StudioEasing | null = useMemo(() => {
    if (!selectedKeyframe) return null;
    if (selectedKeyframe.trackType === 'camera') {
      return (
        sceneData.cameraKeyframes.find((k) => k.id === selectedKeyframe.id)
          ?.easing || null
      );
    }
    const obj = sceneData.objects.find((o) => o.id === selectedKeyframe.objectId);
    return obj?.keyframes.find((k) => k.id === selectedKeyframe.id)?.easing || null;
  }, [selectedKeyframe, sceneData.cameraKeyframes, sceneData.objects]);

  const updateObject = useCallback(
    (id: string, patch: Partial<StudioSceneObject>) => {
      setSceneData((prev) => ({
        ...prev,
        objects: prev.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      }));
    },
    []
  );

  const updateObjectMaterial = useCallback(
    (id: string, patch: Partial<StudioMaterialConfig>) => {
      setSceneData((prev) => ({
        ...prev,
        objects: prev.objects.map((o) =>
          o.id === id ? { ...o, material: { ...o.material, ...patch } } : o
        ),
      }));
    },
    []
  );

  const handleObjectTransformed = useCallback(
    (
      id: string,
      patch: { position: Vec3Tuple; rotation: Vec3Tuple; scale: Vec3Tuple }
    ) => {
      updateObject(id, patch);
    },
    [updateObject]
  );

  const handleAddObject = (type: StudioObjectType, label: string) => {
    if (sceneData.objects.length >= STUDIO_LIMITS.MAX_OBJECTS) {
      onError(`Maximum of ${STUDIO_LIMITS.MAX_OBJECTS} objects per scene reached.`);
      return;
    }
    const id = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const offset = ((sceneData.objects.length % 5) - 2) * 1.1;
    const newObj: StudioSceneObject = {
      id,
      name: label,
      type,
      visible: true,
      castShadow: true,
      receiveShadow: true,
      position: [offset, 0, 0],
      rotation: [0, 0, 0],
      scale: [1, 1, 1],
      material: makeDefaultMaterial('#5b7cfa'),
      keyframes: [],
    };
    setSceneData((prev) => ({ ...prev, objects: [...prev.objects, newObj] }));
    setSelectedObjectId(id);
    playFeedbackSound('studio_action');
  };

  const handleDuplicateObject = (id: string) => {
    const source = sceneData.objects.find((o) => o.id === id);
    if (!source) return;
    if (source.type === 'imported_model') {
      onError('Re-import external 3D files to place a separate copy.');
      return;
    }
    const copyId = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const copy: StudioSceneObject = {
      ...source,
      id: copyId,
      name: `${source.name} Copy`,
      position: [source.position[0] + 1.1, source.position[1], source.position[2]],
      material: { ...source.material },
      keyframes: source.keyframes.map((k) => ({
        ...k,
        id: `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      })),
    };
    setSceneData((prev) => ({ ...prev, objects: [...prev.objects, copy] }));
    setSelectedObjectId(copyId);
    playFeedbackSound('studio_action');
  };

  const handleDeleteObject = (id: string) => {
    viewportRef.current?.removeImportedObject(id);
    setSceneData((prev) => ({
      ...prev,
      objects: prev.objects.filter((o) => o.id !== id),
    }));
    if (selectedObjectId === id) setSelectedObjectId(null);
    if (selectedKeyframe?.objectId === id) setSelectedKeyframe(null);
  };

  const handleToggleVisibility = (id: string) => {
    setSceneData((prev) => ({
      ...prev,
      objects: prev.objects.map((o) =>
        o.id === id ? { ...o, visible: !o.visible } : o
      ),
    }));
  };

  // Timeline keyframe actions
  const handleAddObjectKeyframe = () => {
    if (!selectedObject) return;
    if (selectedObject.keyframes.length >= STUDIO_LIMITS.MAX_KEYFRAMES_PER_TRACK) {
      onError(`Maximum ${STUDIO_LIMITS.MAX_KEYFRAMES_PER_TRACK} keyframes per object.`);
      return;
    }
    const t = Number(currentTime.toFixed(2));
    const newId = `kf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setSceneData((prev) => ({
      ...prev,
      objects: prev.objects.map((o) => {
        if (o.id !== selectedObject.id) return o;
        const filtered = o.keyframes.filter((k) => Math.abs(k.time - t) > 0.04);
        return {
          ...o,
          keyframes: [
            ...filtered,
            {
              id: newId,
              time: t,
              position: [...o.position] as Vec3Tuple,
              rotation: [...o.rotation] as Vec3Tuple,
              scale: [...o.scale] as Vec3Tuple,
              easing: 'easeInOut' as StudioEasing,
            },
          ].sort((a, b) => a.time - b.time),
        };
      }),
    }));
    setSelectedKeyframe({
      trackType: 'object',
      objectId: selectedObject.id,
      id: newId,
    });
    playFeedbackSound('studio_action');
    onSuccess(`Keyframe added for ${selectedObject.name} at ${t.toFixed(2)}s.`);
  };

  const handleAddCameraKeyframe = () => {
    if (sceneData.cameraKeyframes.length >= STUDIO_LIMITS.MAX_KEYFRAMES_PER_TRACK) {
      onError(`Maximum ${STUDIO_LIMITS.MAX_KEYFRAMES_PER_TRACK} camera keyframes reached.`);
      return;
    }
    const snap = viewportRef.current?.getCameraSnapshot();
    if (!snap) return;
    const t = Number(currentTime.toFixed(2));
    const newId = `ckf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setSceneData((prev) => ({
      ...prev,
      cameraKeyframes: [
        ...prev.cameraKeyframes.filter((k) => Math.abs(k.time - t) > 0.04),
        {
          id: newId,
          time: t,
          position: snap.position,
          target: snap.target,
          fov: snap.fov,
          easing: 'easeInOut' as StudioEasing,
        },
      ].sort((a, b) => a.time - b.time),
    }));
    setSelectedKeyframe({ trackType: 'camera', id: newId });
    playFeedbackSound('studio_action');
    onSuccess(`Camera keyframe saved at ${t.toFixed(2)}s.`);
  };

  const handleDeleteSelectedKeyframe = () => {
    if (!selectedKeyframe) return;
    if (selectedKeyframe.trackType === 'camera') {
      setSceneData((prev) => ({
        ...prev,
        cameraKeyframes: prev.cameraKeyframes.filter(
          (k) => k.id !== selectedKeyframe.id
        ),
      }));
    } else if (selectedKeyframe.objectId) {
      setSceneData((prev) => ({
        ...prev,
        objects: prev.objects.map((o) =>
          o.id === selectedKeyframe.objectId
            ? { ...o, keyframes: o.keyframes.filter((k) => k.id !== selectedKeyframe.id) }
            : o
        ),
      }));
    }
    setSelectedKeyframe(null);
  };

  const handleChangeKeyframeEasing = (easing: StudioEasing) => {
    if (!selectedKeyframe) return;
    if (selectedKeyframe.trackType === 'camera') {
      setSceneData((prev) => ({
        ...prev,
        cameraKeyframes: prev.cameraKeyframes.map((k) =>
          k.id === selectedKeyframe.id ? { ...k, easing } : k
        ),
      }));
    } else if (selectedKeyframe.objectId) {
      setSceneData((prev) => ({
        ...prev,
        objects: prev.objects.map((o) =>
          o.id === selectedKeyframe.objectId
            ? {
                ...o,
                keyframes: o.keyframes.map((k) =>
                  k.id === selectedKeyframe.id ? { ...k, easing } : k
                ),
              }
            : o
        ),
      }));
    }
  };

  // File imports
  const handleModelFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const loaded = await load3DModelFromFile(file);
      const id = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      viewportRef.current?.registerImportedObject(id, loaded.object);
      const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Imported Model';
      setSceneData((prev) => ({
        ...prev,
        objects: [
          ...prev.objects,
          {
            id,
            name: baseName,
            type: 'imported_model',
            visible: true,
            castShadow: true,
            receiveShadow: true,
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            material: makeDefaultMaterial('#cbd5e1'),
            keyframes: [],
            sourceFileName: file.name,
            sourceFormat: loaded.format,
          },
        ],
      }));
      setSelectedObjectId(id);
      playFeedbackSound('studio_action');
      onSuccess(
        `Imported "${file.name}" (${loaded.format.toUpperCase()})${
          loaded.animationCount > 0
            ? ` with ${loaded.animationCount} embedded animation clip(s)`
            : ''
        }.`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to import 3D model.');
    } finally {
      setImporting(false);
    }
  };

  const handleLoadAttachmentModel = async (att: Attachment) => {
    if (!att.downloadUrl) {
      onError(`"${att.fileName}" has no direct download URL available.`);
      return;
    }
    setImporting(true);
    try {
      const loaded = await load3DModelFromUrl(att.downloadUrl, att.fileName);
      const id = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      viewportRef.current?.registerImportedObject(id, loaded.object);
      const baseName = att.fileName.replace(/\.[^.]+$/, '').slice(0, 60);
      setSceneData((prev) => ({
        ...prev,
        objects: [
          ...prev.objects,
          {
            id,
            name: baseName,
            type: 'imported_model',
            visible: true,
            castShadow: true,
            receiveShadow: true,
            position: [0, 0, 0],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            material: makeDefaultMaterial('#cbd5e1'),
            keyframes: [],
            attachmentId: att.id,
            sourceFileName: att.fileName,
            sourceFormat: loaded.format,
          },
        ],
      }));
      setSelectedObjectId(id);
      playFeedbackSound('studio_action');
      onSuccess(`Loaded "${att.fileName}" from project attachments.`);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : `Failed to load "${att.fileName}". Check Storage CORS.`
      );
    } finally {
      setImporting(false);
    }
  };

  const handleTextureFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedObjectId) return;
    try {
      const dataUrl = await readImageFileAsDataUrl(file, 512);
      updateObjectMaterial(selectedObjectId, {
        texturePreset: 'custom',
        customTextureDataUrl: dataUrl,
      });
      playFeedbackSound('studio_action');
      onSuccess(`Applied texture "${file.name}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to apply texture image.');
    }
  };

  const handleAnimFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseAnimationJsonText(text);
      setSceneData((prev) => ({
        ...prev,
        duration: parsed.duration,
        fps: parsed.fps,
        loop: parsed.loop,
        cameraKeyframes: parsed.cameraKeyframes,
        objects: prev.objects.map((o) => {
          const match = parsed.objectKeyframes.find(
            (ok) => ok.objectId === o.id || ok.objectName === o.name
          );
          return match ? { ...o, keyframes: match.keyframes } : o;
        }),
      }));
      setCurrentTime(0);
      playFeedbackSound('studio_action');
      onSuccess(`Imported animation timeline from "${file.name}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Invalid animation JSON.');
    }
  };

  // Firestore scene persistence
  const handleSaveScene = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (activeSceneId) {
        const res = await updateStudioScene(activeSceneId, {
          name: sceneName,
          description: '',
          relatedProjectId,
          data: sceneData,
        });
        playFeedbackSound('studio_export');
        onSuccess(
          res.strippedCustomTextures
            ? 'Scene saved (oversized inline textures were omitted to stay within Firestore limits).'
            : `Saved "${sceneName}" to Firestore.`
        );
      } else {
        const res = await createStudioScene({
          name: sceneName,
          description: '',
          relatedProjectId,
          data: sceneData,
        });
        setActiveSceneId(res.id);
        playFeedbackSound('studio_export');
        onSuccess(
          res.strippedCustomTextures
            ? 'New scene created (oversized inline textures omitted).'
            : `Saved "${sceneName}" as a new 3D Studio project.`
        );
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save 3D scene.');
    } finally {
      setSaving(false);
    }
  };

  const handleNewScene = () => {
    setIsPlaying(false);
    setActiveSceneId(null);
    setSceneName('Untitled 3D Scene');
    setRelatedProjectId('');
    setSceneData(createDefaultStudioSceneData());
    setSelectedObjectId('obj_gyro_hero');
    setSelectedKeyframe(null);
    setCurrentTime(0);
    viewportRef.current?.setCameraPreset('home');
    playFeedbackSound('studio_action');
  };

  const handleLoadScene = (record: StudioSceneRecord) => {
    setIsPlaying(false);
    setActiveSceneId(record.id);
    setSceneName(record.name);
    setRelatedProjectId(record.relatedProjectId || '');
    setSceneData({
      duration: record.duration,
      fps: record.fps,
      playbackSpeed: record.playbackSpeed,
      loop: record.loop,
      backgroundPreset: record.backgroundPreset,
      lightPreset: record.lightPreset,
      keyLightIntensity: record.keyLightIntensity,
      fillLightIntensity: record.fillLightIntensity,
      rimLightIntensity: record.rimLightIntensity,
      showGrid: record.showGrid,
      objects: record.objects,
      cameraKeyframes: record.cameraKeyframes,
    });
    setSelectedObjectId(record.objects[0]?.id || null);
    setSelectedKeyframe(null);
    setCurrentTime(0);
    playFeedbackSound('studio_action');
    onSuccess(`Loaded "${record.name}".`);
  };

  const handleDeleteScene = async (record: StudioSceneRecord) => {
    try {
      await deleteStudioScene(record.id);
      if (activeSceneId === record.id) setActiveSceneId(null);
      playFeedbackSound('trash_moved');
      onSuccess(`Deleted saved scene "${record.name}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to delete scene.');
    }
  };

  // Exports
  const runExport = async (
    kind: 'glb' | 'gltf' | 'obj' | 'stl' | 'anim_json' | 'png' | 'attach_glb'
  ) => {
    setExportOpen(false);
    const vp = viewportRef.current;
    if (!vp) return;
    setExporting(true);
    try {
      if (kind === 'glb') {
        const blob = await vp.exportGLB(
          sceneData.objects,
          sceneData.duration,
          sceneData.fps
        );
        triggerBlobDownload(blob, sanitizeExportFilename(sceneName, 'glb'));
        onSuccess('Exported animated GLB (Blender-compatible).');
      } else if (kind === 'gltf') {
        const blob = await vp.exportGLTF(
          sceneData.objects,
          sceneData.duration,
          sceneData.fps
        );
        triggerBlobDownload(blob, sanitizeExportFilename(sceneName, 'gltf'));
        onSuccess('Exported animated GLTF scene.');
      } else if (kind === 'obj') {
        const blob = vp.exportOBJ();
        triggerBlobDownload(blob, sanitizeExportFilename(sceneName, 'obj'));
        onSuccess('Exported OBJ geometry.');
      } else if (kind === 'stl') {
        const blob = vp.exportSTL();
        triggerBlobDownload(blob, sanitizeExportFilename(sceneName, 'stl'));
        onSuccess('Exported binary STL mesh.');
      } else if (kind === 'anim_json') {
        const blob = createAnimationJsonBlob(sceneName, sceneData);
        triggerBlobDownload(
          blob,
          sanitizeExportFilename(`${sceneName}-animation`, 'json')
        );
        onSuccess('Exported animation keyframes JSON.');
      } else if (kind === 'png') {
        const blob = await vp.captureSnapshotPng();
        if (!blob) throw new Error('Unable to capture snapshot.');
        triggerBlobDownload(
          blob,
          sanitizeExportFilename(`${sceneName}-render`, 'png')
        );
        onSuccess('Captured PNG render snapshot.');
      } else if (kind === 'attach_glb') {
        if (!relatedProjectId) {
          onError('Select a Linked D Hub Studio Project in the Scene tab first.');
          setRightOpen(true);
          return;
        }
        const blob = await vp.exportGLB(
          sceneData.objects,
          sceneData.duration,
          sceneData.fps
        );
        const fileName = sanitizeExportFilename(sceneName, 'glb');
        const file = new File([blob], fileName, { type: 'model/gltf-binary' });
        await onUploadExportToProject(relatedProjectId, file);
        onSuccess(`Saved "${fileName}" to linked project attachments.`);
      }
      playFeedbackSound('studio_export');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const handleCameraPreset = (preset: StudioCameraPreset) => {
    setIsPlaying(false);
    setActiveCameraPreset(preset);
    viewportRef.current?.setCameraPreset(preset);
  };

  const toolButtons: Array<{
    mode: StudioTransformMode;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { mode: 'select', label: 'Select', icon: MousePointer2 },
    { mode: 'translate', label: 'Move', icon: Move },
    { mode: 'rotate', label: 'Rotate', icon: RotateCw },
    { mode: 'scale', label: 'Scale', icon: Scaling },
  ];

  const assetPanelEl = (
    <StudioAssetPanel
      sceneData={sceneData}
      activeSceneId={activeSceneId}
      savedScenes={savedScenes}
      attachments={attachments}
      selectedObjectId={selectedObjectId}
      importing={importing}
      onSelectObject={(id) => {
        setSelectedObjectId(id);
        setMobileDrawer('none');
      }}
      onToggleVisibility={handleToggleVisibility}
      onDuplicateObject={handleDuplicateObject}
      onDeleteObject={handleDeleteObject}
      onAddObject={handleAddObject}
      onImportModelClick={() => modelInputRef.current?.click()}
      onImportAnimationClick={() => animInputRef.current?.click()}
      onLoadAttachmentModel={handleLoadAttachmentModel}
      onNewScene={handleNewScene}
      onLoadScene={handleLoadScene}
      onDeleteScene={handleDeleteScene}
    />
  );

  const propsPanelEl = (
    <StudioPropertiesPanel
      sceneData={sceneData}
      selectedObject={selectedObject}
      relatedProjectId={relatedProjectId}
      projects={projects}
      selectedKeyframeEasing={selectedKeyframeEasing}
      onUpdateObject={updateObject}
      onUpdateObjectMaterial={updateObjectMaterial}
      onUpdateSceneData={(patch) => setSceneData((prev) => ({ ...prev, ...patch }))}
      onChangeRelatedProject={setRelatedProjectId}
      onUploadCustomTextureClick={() => textureInputRef.current?.click()}
      onChangeKeyframeEasing={handleChangeKeyframeEasing}
    />
  );

  return (
    <div className="flex flex-col h-full min-h-0 w-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
      {/* Hidden file inputs */}
      <input
        ref={modelInputRef}
        type="file"
        accept={STUDIO_3D_EXTENSIONS.join(',')}
        className="hidden"
        onChange={handleModelFileSelected}
      />
      <input
        ref={textureInputRef}
        type="file"
        accept={STUDIO_TEXTURE_EXTENSIONS.join(',')}
        className="hidden"
        onChange={handleTextureFileSelected}
      />
      <input
        ref={animInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleAnimFileSelected}
      />

      {/* Top Studio toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 z-10">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title={leftOpen ? 'Hide Scene & Assets panel' : 'Show Scene & Assets panel'}
          >
            {leftOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>

          <input
            type="text"
            maxLength={STUDIO_LIMITS.SCENE_NAME_MAX}
            value={sceneName}
            onChange={(e) => setSceneName(e.target.value)}
            aria-label="3D scene name"
            className="h-8 px-2.5 w-40 sm:w-52 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 truncate"
          />

          {/* Transform mode group */}
          <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {toolButtons.map((btn) => {
              const Icon = btn.icon;
              const active = transformMode === btn.mode;
              return (
                <button
                  key={btn.mode}
                  type="button"
                  title={btn.label}
                  onClick={() => setTransformMode(btn.mode)}
                  className={`inline-flex items-center gap-1 px-2 h-7 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">{btn.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Camera quick views */}
          <div className="hidden md:flex items-center gap-1 pr-2 mr-1 border-r border-slate-200 dark:border-slate-800">
            {(['home', 'front', 'side', 'top', 'iso'] as StudioCameraPreset[]).map(
              (preset) => {
                const isActive = activeCameraPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleCameraPreset(preset)}
                    className={`px-2 h-7 rounded-md text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset}
                  </button>
                );
              }
            )}
          </div>

          {/* Mobile drawer triggers */}
          <button
            type="button"
            onClick={() =>
              setMobileDrawer((d) => (d === 'assets' ? 'none' : 'assets'))
            }
            className="lg:hidden inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            Scene
          </button>
          <button
            type="button"
            onClick={() =>
              setMobileDrawer((d) => (d === 'props' ? 'none' : 'props'))
            }
            className="lg:hidden inline-flex items-center gap-1 px-2.5 h-8 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Props
          </button>

          <button
            type="button"
            onClick={() => setLightingOpen((v) => !v)}
            aria-pressed={lightingOpen}
            title="Toggle Lighting Presets panel"
            className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              lightingOpen
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Sun className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden sm:inline">Lighting</span>
          </button>

          <button
            type="button"
            disabled={importing}
            onClick={() => modelInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Import</span>
          </button>

          {/* Export dropdown */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              disabled={exporting}
              onClick={() => setExportOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">Export</span>
              <ChevronDown className="w-3 h-3" />
            </button>

            {exportOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-30 text-xs">
                <button
                  type="button"
                  onClick={() => runExport('glb')}
                  className="w-full text-left px-3 py-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Export Animated GLB (Blender)
                </button>
                <button
                  type="button"
                  onClick={() => runExport('gltf')}
                  className="w-full text-left px-3 py-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Export Animated GLTF
                </button>
                <button
                  type="button"
                  onClick={() => runExport('obj')}
                  className="w-full text-left px-3 py-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Export OBJ Mesh
                </button>
                <button
                  type="button"
                  onClick={() => runExport('stl')}
                  className="w-full text-left px-3 py-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Export STL (3D Print)
                </button>
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => runExport('anim_json')}
                  className="w-full text-left px-3 py-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Export Animation JSON
                </button>
                <button
                  type="button"
                  onClick={() => runExport('png')}
                  className="w-full flex items-center gap-2 text-left px-3 py-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-indigo-500" />
                  Save PNG Render Snapshot
                </button>
                <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => runExport('attach_glb')}
                  className="w-full flex items-center gap-2 text-left px-3 py-2 font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Save GLB to Project
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveScene}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Save
          </button>

          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title={rightOpen ? 'Hide Properties panel' : 'Show Properties panel'}
          >
            {rightOpen ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Workspace area */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop left panel */}
        {leftOpen && (
          <div className="hidden lg:block w-64 shrink-0 h-full">
            {assetPanelEl}
          </div>
        )}

        {/* Central unobstructed WebGL viewport */}
        <div className="flex-1 min-w-0 min-h-0 relative">
          <StudioViewport
            ref={viewportRef}
            sceneData={sceneData}
            selectedObjectId={selectedObjectId}
            transformMode={transformMode}
            currentTime={currentTime}
            isPlaying={isPlaying}
            onSelectObject={setSelectedObjectId}
            onObjectTransformed={handleObjectTransformed}
            onTimeAdvance={setCurrentTime}
            onPlaybackStop={() => setIsPlaying(false)}
            onCameraPresetChange={setActiveCameraPreset}
          />
          {lightingOpen && (
            <StudioLightingPanel
              sceneData={sceneData}
              onApplyPreset={handleApplyLightingPreset}
              onUpdateSceneData={(patch) =>
                setSceneData((prev) => ({ ...prev, ...patch }))
              }
              onClose={() => setLightingOpen(false)}
            />
          )}
        </div>

        {/* Desktop right panel */}
        {rightOpen && (
          <div className="hidden lg:block w-64 shrink-0 h-full">
            {propsPanelEl}
          </div>
        )}

        {/* Mobile slide-over drawer */}
        {mobileDrawer !== 'none' && (
          <div className="lg:hidden absolute inset-0 z-20 flex bg-slate-950/60">
            <div className="w-72 max-w-[85vw] h-full shadow-2xl">
              {mobileDrawer === 'assets' ? assetPanelEl : propsPanelEl}
            </div>
            <button
              type="button"
              aria-label="Close drawer"
              className="flex-1 cursor-pointer"
              onClick={() => setMobileDrawer('none')}
            />
          </div>
        )}
      </div>

      {/* Bottom Timeline Dock */}
      <StudioTimeline
        sceneData={sceneData}
        selectedObjectId={selectedObjectId}
        currentTime={currentTime}
        isPlaying={isPlaying}
        collapsed={timelineCollapsed}
        selectedKeyframe={selectedKeyframe}
        onToggleCollapse={() => setTimelineCollapsed((c) => !c)}
        onTogglePlay={() => setIsPlaying((p) => !p)}
        onStop={() => {
          setIsPlaying(false);
          setCurrentTime(0);
        }}
        onReplay={() => {
          setCurrentTime(0);
          setIsPlaying(true);
        }}
        onScrub={(t) => {
          setIsPlaying(false);
          setCurrentTime(t);
        }}
        onToggleLoop={() =>
          setSceneData((prev) => ({ ...prev, loop: !prev.loop }))
        }
        onSpeedChange={(speed) =>
          setSceneData((prev) => ({ ...prev, playbackSpeed: speed }))
        }
        onDurationChange={(duration) => {
          setSceneData((prev) => ({ ...prev, duration }));
          if (currentTime > duration) setCurrentTime(duration);
        }}
        onAddObjectKeyframe={handleAddObjectKeyframe}
        onAddCameraKeyframe={handleAddCameraKeyframe}
        onSelectKeyframe={(kf, time) => {
          setSelectedKeyframe(kf);
          setIsPlaying(false);
          setCurrentTime(time);
          if (kf.trackType === 'object' && kf.objectId) {
            setSelectedObjectId(kf.objectId);
          }
        }}
        onDeleteSelectedKeyframe={handleDeleteSelectedKeyframe}
      />
    </div>
  );
};
