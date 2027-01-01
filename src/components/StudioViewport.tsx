import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  STUDIO_BACKGROUND_PRESETS,
  STUDIO_LIGHT_PRESETS,
  StudioSceneData,
  StudioSceneObject,
  StudioTransformMode,
  Vec3Tuple,
} from '../types/studio';
import {
  buildAnimationClipsForScene,
  evaluateCameraAtTime,
  evaluateObjectTransformAtTime,
  roundVec3,
} from '../services/studioAnimation';
import {
  applyStudioMaterialToObject,
  buildCompositeOrPrimitiveObject,
  disposeObject3DResources,
} from '../services/studioGeometry';
import {
  exportObjectGroupAsGLB,
  exportObjectGroupAsGLTF,
  exportObjectGroupAsOBJ,
  exportObjectGroupAsSTL,
} from '../services/studioIO';

export type StudioCameraPreset = 'home' | 'front' | 'side' | 'top' | 'iso';

export interface StudioViewportHandle {
  registerImportedObject: (id: string, object: THREE.Object3D) => void;
  removeImportedObject: (id: string) => void;
  setCameraPreset: (preset: StudioCameraPreset) => void;
  getCameraSnapshot: () => { position: Vec3Tuple; target: Vec3Tuple; fov: number };
  exportGLB: (objects: StudioSceneObject[], duration: number, fps: number) => Promise<Blob>;
  exportGLTF: (objects: StudioSceneObject[], duration: number, fps: number) => Promise<Blob>;
  exportOBJ: () => Blob;
  exportSTL: () => Blob;
  captureSnapshotPng: () => Promise<Blob | null>;
}

interface StudioViewportProps {
  sceneData: StudioSceneData;
  selectedObjectId: string | null;
  transformMode: StudioTransformMode;
  currentTime: number;
  isPlaying: boolean;
  onSelectObject: (id: string | null) => void;
  onObjectTransformed: (
    id: string,
    patch: { position: Vec3Tuple; rotation: Vec3Tuple; scale: Vec3Tuple }
  ) => void;
  onTimeAdvance: (nextTime: number) => void;
  onPlaybackStop: () => void;
  onCameraPresetChange?: (preset: StudioCameraPreset | null) => void;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const CAMERA_TRANSITION_DURATION_MS = 560;

// Pre-allocated math helpers outside render loop (zero per-frame GC)
const _camOffset = new THREE.Vector3();
const _startSph = new THREE.Spherical();
const _goalSph = new THREE.Spherical();
const _interpSph = new THREE.Spherical();
const _interpTarget = new THREE.Vector3();

function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function detectSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const param = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
      if (
        param.includes('swiftshader') ||
        param.includes('llvmpipe') ||
        param.includes('software') ||
        param.includes('mesa') && param.includes('soft')
      ) {
        return true;
      }
    }
    const base = String(gl.getParameter(gl.RENDERER) || '').toLowerCase();
    return base.includes('swiftshader') || base.includes('llvmpipe');
  } catch {
    return false;
  }
}

export const StudioViewport = forwardRef<StudioViewportHandle, StudioViewportProps>(
  (
    {
      sceneData,
      selectedObjectId,
      transformMode,
      currentTime,
      isPlaying,
      onSelectObject,
      onObjectTransformed,
      onTimeAdvance,
      onPlaybackStop,
      onCameraPresetChange,
    },
    ref
  ) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    // Keep latest props in refs for imperative Three.js loop without re-creating renderer
    const sceneDataRef = useRef(sceneData);
    sceneDataRef.current = sceneData;
    const currentTimeRef = useRef(currentTime);
    currentTimeRef.current = currentTime;
    const isPlayingRef = useRef(isPlaying);
    isPlayingRef.current = isPlaying;
    const selectedIdRef = useRef(selectedObjectId);
    selectedIdRef.current = selectedObjectId;
    const onSelectRef = useRef(onSelectObject);
    onSelectRef.current = onSelectObject;
    const onTransformRef = useRef(onObjectTransformed);
    onTransformRef.current = onObjectTransformed;
    const onTimeAdvanceRef = useRef(onTimeAdvance);
    onTimeAdvanceRef.current = onTimeAdvance;
    const onPlaybackStopRef = useRef(onPlaybackStop);
    onPlaybackStopRef.current = onPlaybackStop;
    const onCameraPresetChangeRef = useRef(onCameraPresetChange);
    onCameraPresetChangeRef.current = onCameraPresetChange;

    // Imperative Three.js refs
    const engineRef = useRef<{
      renderer: THREE.WebGLRenderer;
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      controls: OrbitControls;
      transformControls: TransformControls;
      transformHelper: THREE.Object3D;
      objectGroup: THREE.Group;
      objectMap: Map<string, THREE.Object3D>;
      materialKeyMap: Map<string, string>;
      importedSources: Map<string, THREE.Object3D>;
      gridHelper: THREE.GridHelper;
      groundPlane: THREE.Mesh;
      keyLight: THREE.DirectionalLight;
      hemiLight: THREE.HemisphereLight;
      rimLight: THREE.DirectionalLight;
      isSoftwareGl: boolean;
      maxAnisotropy: number;
      requestRender: () => void;
      applyCameraGoal: (pos: Vec3Tuple, target: Vec3Tuple, fov?: number) => void;
      syncTransformsForTime: (time: number, applyCameraKf: boolean) => void;
    } | null>(null);

    const isDraggingGizmoRef = useRef(false);

    useImperativeHandle(ref, () => ({
      registerImportedObject(id, object) {
        const eng = engineRef.current;
        if (!eng) return;
        object.userData.studioObjectId = id;
        eng.importedSources.set(id, object);
        eng.requestRender();
      },
      removeImportedObject(id) {
        const eng = engineRef.current;
        if (!eng) return;
        const src = eng.importedSources.get(id);
        if (src) {
          eng.objectGroup.remove(src);
          disposeObject3DResources(src);
          eng.importedSources.delete(id);
          eng.objectMap.delete(id);
          eng.materialKeyMap.delete(id);
        }
        eng.requestRender();
      },
      setCameraPreset(preset) {
        const eng = engineRef.current;
        if (!eng) return;
        const target: Vec3Tuple = [0, 1.1, 0];
        const goals: Record<StudioCameraPreset, Vec3Tuple> = {
          home: [4.6, 3.0, 5.2],
          front: [0, 1.5, 6.2],
          side: [6.2, 1.5, 0],
          top: [0.01, 7.6, 0.25],
          iso: [5.0, 4.4, 5.0],
        };
        onCameraPresetChangeRef.current?.(preset);
        eng.applyCameraGoal(goals[preset], target, 40);
      },
      getCameraSnapshot() {
        const eng = engineRef.current;
        if (!eng) {
          return { position: [4.6, 3.0, 5.2], target: [0, 1.1, 0], fov: 40 };
        }
        return {
          position: roundVec3(eng.camera.position),
          target: roundVec3(eng.controls.target),
          fov: Math.round(eng.camera.fov),
        };
      },
      async exportGLB(objects, duration, fps) {
        const eng = engineRef.current;
        if (!eng) throw new Error('3D viewport not ready.');
        const clips = buildAnimationClipsForScene(objects, eng.objectMap, duration, fps);
        return exportObjectGroupAsGLB(eng.objectGroup, clips);
      },
      async exportGLTF(objects, duration, fps) {
        const eng = engineRef.current;
        if (!eng) throw new Error('3D viewport not ready.');
        const clips = buildAnimationClipsForScene(objects, eng.objectMap, duration, fps);
        return exportObjectGroupAsGLTF(eng.objectGroup, clips);
      },
      exportOBJ() {
        const eng = engineRef.current;
        if (!eng) throw new Error('3D viewport not ready.');
        return exportObjectGroupAsOBJ(eng.objectGroup);
      },
      exportSTL() {
        const eng = engineRef.current;
        if (!eng) throw new Error('3D viewport not ready.');
        return exportObjectGroupAsSTL(eng.objectGroup);
      },
      async captureSnapshotPng() {
        const eng = engineRef.current;
        if (!eng) return null;
        const wasGizmoVisible = eng.transformHelper.visible;
        eng.transformHelper.visible = false;
        eng.renderer.render(eng.scene, eng.camera);
        const blob = await new Promise<Blob | null>((resolve) => {
          eng.renderer.domElement.toBlob((b) => resolve(b), 'image/png');
        });
        eng.transformHelper.visible = wasGizmoVisible;
        eng.requestRender();
        return blob;
      },
    }));

    // Initialize Three.js WebGL scene once
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      const gl = renderer.getContext();
      const isSoftwareGl = detectSoftwareGl(gl);

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      if (!isSoftwareGl) {
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      }

      const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
      const width = Math.max(container.clientWidth, 320);
      const height = Math.max(container.clientHeight, 260);
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#121722');
      scene.fog = new THREE.Fog('#121722', 18, 42);

      // Neutral studio IBL environment
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
      camera.position.set(4.6, 3.0, 5.2);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 1.15, 0);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.maxDistance = 40;
      controls.minDistance = 1.2;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.update();

      const transformControls = new TransformControls(camera, renderer.domElement);
      transformControls.setSize(0.75);
      const transformHelper = transformControls.getHelper();
      scene.add(transformHelper);

      // Lighting rig (3-point studio)
      const hemiLight = new THREE.HemisphereLight('#cfe0ff', '#333b4a', 0.95);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight('#fff2e0', 2.3);
      keyLight.position.set(6, 9, 5);
      if (!isSoftwareGl) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 30;
        const d = 8;
        keyLight.shadow.camera.left = -d;
        keyLight.shadow.camera.right = d;
        keyLight.shadow.camera.top = d;
        keyLight.shadow.camera.bottom = -d;
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.normalBias = 0.02;
      }
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#9ec5ff', 1.4);
      rimLight.position.set(-6, 5, -6);
      scene.add(rimLight);

      // Ground plane + grid helper
      const groundMat = new THREE.ShadowMaterial({ opacity: 0.28 });
      const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(48, 48), groundMat);
      groundPlane.rotation.x = -Math.PI / 2;
      groundPlane.position.y = -0.002;
      groundPlane.receiveShadow = true;
      scene.add(groundPlane);

      const gridHelper = new THREE.GridHelper(20, 20, '#3b4f73', '#253047');
      gridHelper.position.y = 0;
      scene.add(gridHelper);

      const objectGroup = new THREE.Group();
      objectGroup.name = 'DHStudioSceneRoot';
      scene.add(objectGroup);

      const objectMap = new Map<string, THREE.Object3D>();
      const materialKeyMap = new Map<string, string>();
      const importedSources = new Map<string, THREE.Object3D>();

      // Frame-rate independent smooth spherical-arc camera transition state
      interface CameraTransition {
        startTimeMs: number;
        durationMs: number;
        startTarget: THREE.Vector3;
        goalTarget: THREE.Vector3;
        startRadius: number;
        goalRadius: number;
        startPhi: number;
        goalPhi: number;
        startTheta: number;
        deltaTheta: number;
        startFov: number;
        goalFov: number;
        goalPos: THREE.Vector3;
      }

      let camTransition: CameraTransition | null = null;
      let rafId = 0;
      let disposed = false;
      let lastFrameTime = performance.now();

      const draw = () => {
        if (disposed) return;
        if (camTransition) {
          const elapsed = performance.now() - camTransition.startTimeMs;
          const rawT =
            camTransition.durationMs <= 0
              ? 1
              : Math.min(1, Math.max(0, elapsed / camTransition.durationMs));
          const eased = easeInOutCubic(rawT);

          if (rawT >= 1) {
            camera.position.copy(camTransition.goalPos);
            controls.target.copy(camTransition.goalTarget);
            if (Math.abs(camera.fov - camTransition.goalFov) > 0.01) {
              camera.fov = camTransition.goalFov;
              camera.updateProjectionMatrix();
            }
            camTransition = null;
          } else {
            _interpTarget.lerpVectors(
              camTransition.startTarget,
              camTransition.goalTarget,
              eased
            );
            _interpSph.radius = THREE.MathUtils.lerp(
              camTransition.startRadius,
              camTransition.goalRadius,
              eased
            );
            _interpSph.phi = THREE.MathUtils.clamp(
              THREE.MathUtils.lerp(
                camTransition.startPhi,
                camTransition.goalPhi,
                eased
              ),
              0.04,
              Math.PI * 0.495
            );
            _interpSph.theta =
              camTransition.startTheta + camTransition.deltaTheta * eased;
            _camOffset.setFromSpherical(_interpSph);
            camera.position.copy(_interpTarget).add(_camOffset);
            controls.target.copy(_interpTarget);
            const nextFov = THREE.MathUtils.lerp(
              camTransition.startFov,
              camTransition.goalFov,
              eased
            );
            if (Math.abs(camera.fov - nextFov) > 0.01) {
              camera.fov = nextFov;
              camera.updateProjectionMatrix();
            }
          }
        }
        controls.update();
        renderer.render(scene, camera);
      };

      const requestRender = () => {
        if (disposed || rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          draw();
          if (camTransition) requestRender();
        });
      };

      const applyCameraGoal = (pos: Vec3Tuple, target: Vec3Tuple, fov = 40) => {
        const prefersReducedMotion =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        const goalPos = new THREE.Vector3(pos[0], pos[1], pos[2]);
        const goalTarget = new THREE.Vector3(target[0], target[1], target[2]);

        if (prefersReducedMotion) {
          camTransition = null;
          camera.position.copy(goalPos);
          controls.target.copy(goalTarget);
          camera.fov = fov;
          camera.updateProjectionMatrix();
          controls.update();
          requestRender();
          return;
        }

        _camOffset.copy(camera.position).sub(controls.target);
        _startSph.setFromVector3(_camOffset);
        _camOffset.copy(goalPos).sub(goalTarget);
        _goalSph.setFromVector3(_camOffset);

        const distance =
          Math.abs(_goalSph.radius - _startSph.radius) +
          Math.abs(_goalSph.phi - _startSph.phi) +
          Math.abs(shortestAngleDelta(_startSph.theta, _goalSph.theta));

        // Skip animation when camera is already essentially at the requested preset
        if (distance < 0.02 && controls.target.distanceTo(goalTarget) < 0.02) {
          camTransition = null;
          camera.position.copy(goalPos);
          controls.target.copy(goalTarget);
          camera.fov = fov;
          camera.updateProjectionMatrix();
          requestRender();
          return;
        }

        camTransition = {
          startTimeMs: performance.now(),
          durationMs: CAMERA_TRANSITION_DURATION_MS,
          startTarget: controls.target.clone(),
          goalTarget,
          startRadius: Math.max(0.5, _startSph.radius),
          goalRadius: Math.max(0.5, _goalSph.radius),
          startPhi: _startSph.phi,
          goalPhi: _goalSph.phi,
          startTheta: _startSph.theta,
          deltaTheta: shortestAngleDelta(_startSph.theta, _goalSph.theta),
          startFov: camera.fov,
          goalFov: fov,
          goalPos,
        };
        requestRender();
      };

      const syncTransformsForTime = (time: number, applyCameraKf: boolean) => {
        const data = sceneDataRef.current;
        for (const objData of data.objects) {
          const node = objectMap.get(objData.id);
          if (!node) continue;
          if (isDraggingGizmoRef.current && objData.id === selectedIdRef.current) continue;
          const tr = evaluateObjectTransformAtTime(objData, time);
          node.position.set(tr.position[0], tr.position[1], tr.position[2]);
          node.rotation.set(
            tr.rotation[0] * DEG2RAD,
            tr.rotation[1] * DEG2RAD,
            tr.rotation[2] * DEG2RAD,
            'XYZ'
          );
          node.scale.set(
            Math.max(0.01, tr.scale[0]),
            Math.max(0.01, tr.scale[1]),
            Math.max(0.01, tr.scale[2])
          );
        }

        if (applyCameraKf && data.cameraKeyframes.length > 0 && !camTransition) {
          const camState = evaluateCameraAtTime(data.cameraKeyframes, time);
          if (camState) {
            camera.position.set(camState.position[0], camState.position[1], camState.position[2]);
            controls.target.set(camState.target[0], camState.target[1], camState.target[2]);
            if (Math.abs(camera.fov - camState.fov) > 0.05) {
              camera.fov = camState.fov;
              camera.updateProjectionMatrix();
            }
          }
        }
      };

      // Controls events: cancel scripted camera transition as soon as user interacts
      controls.addEventListener('start', () => {
        if (camTransition) {
          camTransition = null;
        }
        onCameraPresetChangeRef.current?.(null);
      });

      controls.addEventListener('change', () => {
        if (!isPlayingRef.current) requestRender();
      });

      transformControls.addEventListener('dragging-changed', (event) => {
        const dragging = Boolean(event.value);
        isDraggingGizmoRef.current = dragging;
        controls.enabled = !dragging;
        if (!dragging) {
          const selId = selectedIdRef.current;
          const node = selId ? objectMap.get(selId) : undefined;
          if (selId && node) {
            onTransformRef.current(selId, {
              position: roundVec3(node.position),
              rotation: roundVec3([
                node.rotation.x * RAD2DEG,
                node.rotation.y * RAD2DEG,
                node.rotation.z * RAD2DEG,
              ]),
              scale: roundVec3(node.scale),
            });
          }
        }
        requestRender();
      });

      transformControls.addEventListener('objectChange', () => {
        if (!isPlayingRef.current) requestRender();
      });

      // Raycast click-to-select (ignore orbit drags)
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downPos = { x: 0, y: 0 };

      const handlePointerDown = (e: PointerEvent) => {
        downPos = { x: e.clientX, y: e.clientY };
      };

      const handlePointerUp = (e: PointerEvent) => {
        if (isDraggingGizmoRef.current) return;
        const dx = e.clientX - downPos.x;
        const dy = e.clientY - downPos.y;
        if (Math.hypot(dx, dy) > 5) return; // User dragged to orbit

        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        const hits = raycaster.intersectObjects(objectGroup.children, true);
        if (hits.length === 0) {
          onSelectRef.current(null);
          return;
        }
        let cursor: THREE.Object3D | null = hits[0].object;
        while (cursor) {
          if (typeof cursor.userData?.studioObjectId === 'string') {
            onSelectRef.current(cursor.userData.studioObjectId);
            return;
          }
          cursor = cursor.parent;
        }
      };

      renderer.domElement.addEventListener('pointerdown', handlePointerDown);
      renderer.domElement.addEventListener('pointerup', handlePointerUp);

      // WebGL context loss safety
      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

      // Resize observer
      const resizeObserver = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const w = Math.max(Math.floor(entry.contentRect.width), 200);
        const h = Math.max(Math.floor(entry.contentRect.height), 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      });
      resizeObserver.observe(container);

      engineRef.current = {
        renderer,
        scene,
        camera,
        controls,
        transformControls,
        transformHelper,
        objectGroup,
        objectMap,
        materialKeyMap,
        importedSources,
        gridHelper,
        groundPlane,
        keyLight,
        hemiLight,
        rimLight,
        isSoftwareGl,
        maxAnisotropy,
        requestRender,
        applyCameraGoal,
        syncTransformsForTime,
      };

      // Playback tick loop kept strictly paced
      let playbackRaf = 0;
      const runPlaybackStep = () => {
        if (disposed || !isPlayingRef.current) {
          playbackRaf = 0;
          return;
        }
        const now = performance.now();
        const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
        lastFrameTime = now;

        const data = sceneDataRef.current;
        const dur = Math.max(1, data.duration);
        let nextTime = currentTimeRef.current + dt * (data.playbackSpeed || 1);
        if (nextTime >= dur) {
          if (data.loop) {
            nextTime = nextTime % dur;
          } else {
            nextTime = dur;
            currentTimeRef.current = nextTime;
            syncTransformsForTime(nextTime, true);
            draw();
            onTimeAdvanceRef.current(nextTime);
            onPlaybackStopRef.current();
            playbackRaf = 0;
            return;
          }
        }
        currentTimeRef.current = nextTime;
        syncTransformsForTime(nextTime, true);
        draw();
        onTimeAdvanceRef.current(nextTime);

        if (isSoftwareGl) {
          playbackRaf = requestAnimationFrame(() => {
            playbackRaf = 0;
            if (!disposed && isPlayingRef.current) runPlaybackStep();
          });
        } else {
          playbackRaf = requestAnimationFrame(runPlaybackStep);
        }
      };

      // Attach helper on window-free ref hook via custom event trigger
      (container as HTMLDivElement & { __startPlayback?: () => void }).__startPlayback = () => {
        if (playbackRaf) return;
        lastFrameTime = performance.now();
        playbackRaf = requestAnimationFrame(runPlaybackStep);
      };

      requestRender();

      return () => {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        if (playbackRaf) cancelAnimationFrame(playbackRaf);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        renderer.domElement.removeEventListener('pointerup', handlePointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
        transformControls.detach();
        transformControls.dispose();
        controls.dispose();
        disposeObject3DResources(objectGroup);
        groundPlane.geometry.dispose();
        (groundPlane.material as THREE.Material).dispose();
        gridHelper.geometry.dispose();
        (gridHelper.material as THREE.Material).dispose();
        envRT.dispose();
        renderer.dispose();
        if (renderer.domElement.parentElement === container) {
          container.removeChild(renderer.domElement);
        }
        engineRef.current = null;
      };
    }, []);

    // Sync scene objects, materials, background, grid, and lighting whenever sceneData changes
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;

      // Background & grid
      const bg =
        STUDIO_BACKGROUND_PRESETS.find((b) => b.id === sceneData.backgroundPreset) ||
        STUDIO_BACKGROUND_PRESETS[0];
      eng.scene.background = new THREE.Color(bg.hex);
      if (eng.scene.fog instanceof THREE.Fog) {
        eng.scene.fog.color.set(bg.hex);
      }

      if (eng.gridHelper.parent) {
        const oldMats = eng.gridHelper.material;
        eng.scene.remove(eng.gridHelper);
        eng.gridHelper.geometry.dispose();
        if (Array.isArray(oldMats)) oldMats.forEach((m) => m.dispose());
        else oldMats.dispose();
      }
      const nextGrid = new THREE.GridHelper(20, 20, bg.gridCenter, bg.gridColor);
      nextGrid.visible = sceneData.showGrid;
      eng.scene.add(nextGrid);
      eng.gridHelper = nextGrid;

      // Lighting
      const lightPreset =
        STUDIO_LIGHT_PRESETS.find((l) => l.id === sceneData.lightPreset) ||
        STUDIO_LIGHT_PRESETS[0];
      eng.keyLight.color.set(lightPreset.keyColor);
      eng.keyLight.intensity = sceneData.keyLightIntensity;
      eng.keyLight.position.set(
        lightPreset.keyPosition[0],
        lightPreset.keyPosition[1],
        lightPreset.keyPosition[2]
      );
      eng.hemiLight.color.set(lightPreset.fillColor);
      eng.hemiLight.groundColor.set(lightPreset.fillGround);
      eng.hemiLight.intensity = sceneData.fillLightIntensity;
      eng.rimLight.color.set(lightPreset.rimColor);
      eng.rimLight.intensity = sceneData.rimLightIntensity;
      eng.rimLight.position.set(
        lightPreset.rimPosition[0],
        lightPreset.rimPosition[1],
        lightPreset.rimPosition[2]
      );

      // Reconcile objects
      const nextIds = new Set(sceneData.objects.map((o) => o.id));
      for (const [id, node] of eng.objectMap.entries()) {
        if (!nextIds.has(id)) {
          if (eng.transformControls.object === node) {
            eng.transformControls.detach();
          }
          eng.objectGroup.remove(node);
          if (!eng.importedSources.has(id)) {
            disposeObject3DResources(node);
          }
          eng.objectMap.delete(id);
          eng.materialKeyMap.delete(id);
        }
      }

      for (const objData of sceneData.objects) {
        let node = eng.objectMap.get(objData.id);
        if (!node) {
          if (objData.type === 'imported_model') {
            const imported = eng.importedSources.get(objData.id);
            if (imported) {
              node = imported;
            } else {
              // Placeholder box if scene loaded from Firestore without local binary
              node = buildCompositeOrPrimitiveObject('box', objData.id, objData.name);
            }
          } else {
            node = buildCompositeOrPrimitiveObject(objData.type, objData.id, objData.name);
          }
          node.userData.studioObjectId = objData.id;
          eng.objectMap.set(objData.id, node);
          eng.objectGroup.add(node);
        }

        node.name = objData.name.replace(/[^a-zA-Z0-9_\-]/g, '_') || objData.id;
        node.visible = objData.visible;
        node.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = objData.castShadow;
            child.receiveShadow = objData.receiveShadow;
          }
        });

        const matKey = JSON.stringify(objData.material);
        if (eng.materialKeyMap.get(objData.id) !== matKey) {
          applyStudioMaterialToObject(
            node,
            objData.material,
            eng.maxAnisotropy,
            () => eng.requestRender()
          );
          eng.materialKeyMap.set(objData.id, matKey);
        }
      }

      eng.syncTransformsForTime(currentTimeRef.current, false);
      eng.requestRender();
    }, [sceneData]);

    // Sync selection gizmo
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng) return;
      if (isPlaying || transformMode === 'select' || !selectedObjectId) {
        eng.transformControls.detach();
        eng.transformHelper.visible = false;
      } else {
        const node = eng.objectMap.get(selectedObjectId);
        if (node && node.visible) {
          eng.transformControls.attach(node);
          eng.transformControls.setMode(transformMode);
          eng.transformHelper.visible = true;
        } else {
          eng.transformControls.detach();
          eng.transformHelper.visible = false;
        }
      }
      eng.requestRender();
    }, [selectedObjectId, transformMode, isPlaying, sceneData.objects.length]);

    // Sync playhead scrubs when paused
    useEffect(() => {
      const eng = engineRef.current;
      if (!eng || isPlaying) return;
      eng.syncTransformsForTime(currentTime, sceneData.cameraKeyframes.length > 0 && currentTime > 0);
      eng.requestRender();
    }, [currentTime, isPlaying, sceneData.cameraKeyframes.length]);

    // Kick playback loop when isPlaying flips true
    useEffect(() => {
      if (!isPlaying) return;
      const el = containerRef.current as (HTMLDivElement & { __startPlayback?: () => void }) | null;
      el?.__startPlayback?.();
    }, [isPlaying]);

    return (
      <div
        ref={containerRef}
        className="relative w-full h-full min-h-[300px] overflow-hidden select-none bg-[#121722]"
      >
        {contextLost && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/90 text-slate-100 p-6 text-center">
            <p className="text-sm font-semibold">WebGL Graphics Context Paused</p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs">
              Your browser temporarily reclaimed GPU memory. Restore the tab or wait a moment to resume rendering.
            </p>
          </div>
        )}
      </div>
    );
  }
);

StudioViewport.displayName = 'StudioViewport';
