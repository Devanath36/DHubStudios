import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import { StudioCameraKeyframe, StudioSceneData, StudioSceneObject } from '../types/studio';
import { normalizeImportedObject } from './studioGeometry';

export type Supported3DFormat = 'glb' | 'gltf' | 'obj' | 'stl' | 'fbx';

export interface Loaded3DAssetResult {
  object: THREE.Object3D;
  format: Supported3DFormat;
  animationCount: number;
  clips: THREE.AnimationClip[];
}

export function detect3DFormat(fileName: string): Supported3DFormat | null {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.glb')) return 'glb';
  if (lower.endsWith('.gltf')) return 'gltf';
  if (lower.endsWith('.obj')) return 'obj';
  if (lower.endsWith('.stl')) return 'stl';
  if (lower.endsWith('.fbx')) return 'fbx';
  return null;
}

export async function parse3DArrayBuffer(
  buffer: ArrayBuffer,
  fileName: string
): Promise<Loaded3DAssetResult> {
  const format = detect3DFormat(fileName);
  if (!format) {
    throw new Error('Unsupported 3D format. Use GLB, GLTF, OBJ, STL, or FBX.');
  }

  if (format === 'glb' || format === 'gltf') {
    const loader = new GLTFLoader();
    const gltf = await new Promise<{
      scene: THREE.Group;
      animations: THREE.AnimationClip[];
    }>((resolve, reject) => {
      loader.parse(
        buffer,
        '',
        (res) => resolve({ scene: res.scene, animations: res.animations || [] }),
        (err) => reject(err instanceof Error ? err : new Error(String(err)))
      );
    });
    return {
      object: normalizeImportedObject(gltf.scene),
      format,
      animationCount: gltf.animations.length,
      clips: gltf.animations,
    };
  }

  if (format === 'obj') {
    const text = new TextDecoder().decode(buffer);
    const loader = new OBJLoader();
    const parsed = loader.parse(text);
    parsed.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        if (!mesh.material || (Array.isArray(mesh.material) && mesh.material.length === 0)) {
          mesh.material = new THREE.MeshStandardMaterial({
            color: '#cbd5e1',
            metalness: 0.25,
            roughness: 0.55,
          });
        }
      }
    });
    return {
      object: normalizeImportedObject(parsed),
      format,
      animationCount: 0,
      clips: [],
    };
  }

  if (format === 'stl') {
    const loader = new STLLoader();
    const geometry = loader.parse(buffer);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color: '#94a3b8',
        metalness: 0.35,
        roughness: 0.42,
      })
    );
    return {
      object: normalizeImportedObject(mesh),
      format,
      animationCount: 0,
      clips: [],
    };
  }

  // FBX
  const loader = new FBXLoader();
  const fbxGroup = loader.parse(buffer, '');
  const clips = fbxGroup.animations || [];
  return {
    object: normalizeImportedObject(fbxGroup),
    format: 'fbx',
    animationCount: clips.length,
    clips,
  };
}

export async function load3DModelFromFile(file: File): Promise<Loaded3DAssetResult> {
  const buffer = await file.arrayBuffer();
  return parse3DArrayBuffer(buffer, file.name);
}

export async function load3DModelFromUrl(
  url: string,
  fileName: string
): Promise<Loaded3DAssetResult> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not fetch 3D asset (${response.status}).`);
  }
  const buffer = await response.arrayBuffer();
  return parse3DArrayBuffer(buffer, fileName);
}

export function readImageFileAsDataUrl(file: File, maxDim = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function exportObjectGroupAsGLB(
  exportRoot: THREE.Object3D,
  animations: THREE.AnimationClip[]
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      exportRoot,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(new Blob([result], { type: 'model/gltf-binary' }));
        } else {
          const json = JSON.stringify(result, null, 2);
          resolve(new Blob([json], { type: 'model/gltf+json' }));
        }
      },
      (err) => reject(err instanceof Error ? err : new Error(String(err))),
      { binary: true, animations }
    );
  });
}

export function exportObjectGroupAsGLTF(
  exportRoot: THREE.Object3D,
  animations: THREE.AnimationClip[]
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const exporter = new GLTFExporter();
    exporter.parse(
      exportRoot,
      (result) => {
        const json = JSON.stringify(result, null, 2);
        resolve(new Blob([json], { type: 'model/gltf+json' }));
      },
      (err) => reject(err instanceof Error ? err : new Error(String(err))),
      { binary: false, animations }
    );
  });
}

export function exportObjectGroupAsOBJ(exportRoot: THREE.Object3D): Blob {
  const exporter = new OBJExporter();
  const text = exporter.parse(exportRoot);
  return new Blob([text], { type: 'text/plain;charset=utf-8' });
}

export function exportObjectGroupAsSTL(exportRoot: THREE.Object3D): Blob {
  const exporter = new STLExporter();
  const result = exporter.parse(exportRoot, { binary: true });
  return new Blob([result as unknown as BlobPart], { type: 'application/octet-stream' });
}

export interface StudioAnimationExportPayload {
  format: 'dhub-studio-animation-v1';
  sceneName: string;
  duration: number;
  fps: number;
  loop: boolean;
  cameraKeyframes: StudioCameraKeyframe[];
  objectKeyframes: Array<{
    objectId: string;
    objectName: string;
    keyframes: StudioSceneObject['keyframes'];
  }>;
}

export function createAnimationJsonBlob(
  sceneName: string,
  sceneData: StudioSceneData
): Blob {
  const payload: StudioAnimationExportPayload = {
    format: 'dhub-studio-animation-v1',
    sceneName,
    duration: sceneData.duration,
    fps: sceneData.fps,
    loop: sceneData.loop,
    cameraKeyframes: sceneData.cameraKeyframes,
    objectKeyframes: sceneData.objects.map((o) => ({
      objectId: o.id,
      objectName: o.name,
      keyframes: o.keyframes,
    })),
  };
  return new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
}

export function parseAnimationJsonText(text: string): StudioAnimationExportPayload {
  const parsed = JSON.parse(text) as Partial<StudioAnimationExportPayload>;
  if (
    parsed.format !== 'dhub-studio-animation-v1' ||
    typeof parsed.duration !== 'number' ||
    !Array.isArray(parsed.objectKeyframes)
  ) {
    throw new Error('Invalid D Hub Studio animation JSON file.');
  }
  return {
    format: 'dhub-studio-animation-v1',
    sceneName: String(parsed.sceneName || 'Imported Animation'),
    duration: Math.max(1, Math.min(120, parsed.duration)),
    fps: typeof parsed.fps === 'number' ? parsed.fps : 30,
    loop: Boolean(parsed.loop),
    cameraKeyframes: Array.isArray(parsed.cameraKeyframes) ? parsed.cameraKeyframes : [],
    objectKeyframes: parsed.objectKeyframes,
  };
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function sanitizeExportFilename(name: string, ext: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'dh-studio-scene';
  return `${base}.${ext}`;
}
