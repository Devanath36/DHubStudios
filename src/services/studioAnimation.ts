import * as THREE from 'three';
import {
  StudioCameraKeyframe,
  StudioEasing,
  StudioSceneObject,
  Vec3Tuple,
} from '../types/studio';

export interface EvaluatedTransform {
  position: Vec3Tuple;
  rotation: Vec3Tuple;
  scale: Vec3Tuple;
}

export interface EvaluatedCameraState {
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
}

export function applyEasing(t: number, easing: StudioEasing): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'easeIn':
      return x * x * x;
    case 'easeOut':
      return 1 - Math.pow(1 - x, 3);
    case 'easeInOut':
      return x < 0.5
        ? 4 * x * x * x
        : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'step':
      return x < 1 ? 0 : 1;
    case 'linear':
    default:
      return x;
  }
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple {
  return [
    lerpNum(a[0], b[0], t),
    lerpNum(a[1], b[1], t),
    lerpNum(a[2], b[2], t),
  ];
}

export function sortKeyframes<T extends { time: number }>(list: T[]): T[] {
  return [...list].sort((a, b) => a.time - b.time);
}

export function evaluateObjectTransformAtTime(
  obj: StudioSceneObject,
  time: number
): EvaluatedTransform {
  const kfs = obj.keyframes;
  if (!kfs || kfs.length === 0) {
    return {
      position: [...obj.position] as Vec3Tuple,
      rotation: [...obj.rotation] as Vec3Tuple,
      scale: [...obj.scale] as Vec3Tuple,
    };
  }

  const sorted = sortKeyframes(kfs);
  if (time <= sorted[0].time) {
    return {
      position: [...sorted[0].position] as Vec3Tuple,
      rotation: [...sorted[0].rotation] as Vec3Tuple,
      scale: [...sorted[0].scale] as Vec3Tuple,
    };
  }
  const last = sorted[sorted.length - 1];
  if (time >= last.time) {
    return {
      position: [...last.position] as Vec3Tuple,
      rotation: [...last.rotation] as Vec3Tuple,
      scale: [...last.scale] as Vec3Tuple,
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = b.time - a.time;
      const rawT = span <= 1e-6 ? 1 : (time - a.time) / span;
      const t = applyEasing(rawT, a.easing);
      return {
        position: lerpVec3(a.position, b.position, t),
        rotation: lerpVec3(a.rotation, b.rotation, t),
        scale: lerpVec3(a.scale, b.scale, t),
      };
    }
  }

  return {
    position: [...obj.position] as Vec3Tuple,
    rotation: [...obj.rotation] as Vec3Tuple,
    scale: [...obj.scale] as Vec3Tuple,
  };
}

export function evaluateCameraAtTime(
  keyframes: StudioCameraKeyframe[],
  time: number
): EvaluatedCameraState | null {
  if (!keyframes || keyframes.length === 0) return null;
  const sorted = sortKeyframes(keyframes);
  if (time <= sorted[0].time) {
    return {
      position: [...sorted[0].position] as Vec3Tuple,
      target: [...sorted[0].target] as Vec3Tuple,
      fov: sorted[0].fov,
    };
  }
  const last = sorted[sorted.length - 1];
  if (time >= last.time) {
    return {
      position: [...last.position] as Vec3Tuple,
      target: [...last.target] as Vec3Tuple,
      fov: last.fov,
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = b.time - a.time;
      const rawT = span <= 1e-6 ? 1 : (time - a.time) / span;
      const t = applyEasing(rawT, a.easing);
      return {
        position: lerpVec3(a.position, b.position, t),
        target: lerpVec3(a.target, b.target, t),
        fov: lerpNum(a.fov, b.fov, t),
      };
    }
  }
  return null;
}

const DEG2RAD = Math.PI / 180;

/**
 * Generates real Three.js AnimationClip tracks for every animated object so
 * exported GLB/GLTF files include Blender-compatible keyframe animations.
 * Uses dense sampling along eased spans to preserve easing curves accurately.
 */
export function buildAnimationClipsForScene(
  objects: StudioSceneObject[],
  objectMap: Map<string, THREE.Object3D>,
  duration: number,
  fps = 24
): THREE.AnimationClip[] {
  const tracks: THREE.KeyframeTrack[] = [];
  const safeDuration = Math.max(1, duration);
  const sampleStep = Math.max(1 / Math.min(30, Math.max(12, fps)), safeDuration / 180);
  const times: number[] = [];
  for (let t = 0; t < safeDuration; t += sampleStep) {
    times.push(Number(t.toFixed(4)));
  }
  times.push(Number(safeDuration.toFixed(4)));

  const euler = new THREE.Euler(0, 0, 0, 'XYZ');
  const quat = new THREE.Quaternion();

  for (const obj of objects) {
    if (!obj.keyframes || obj.keyframes.length < 2) continue;
    const node = objectMap.get(obj.id);
    if (!node) continue;

    // GLTFExporter references nodes by name; ensure stable unique node name.
    const safeName = (node.name || obj.id).replace(/[^a-zA-Z0-9_\-]/g, '_');
    node.name = safeName;

    const posValues: number[] = [];
    const quatValues: number[] = [];
    const scaleValues: number[] = [];

    for (const t of times) {
      const tr = evaluateObjectTransformAtTime(obj, t);
      posValues.push(tr.position[0], tr.position[1], tr.position[2]);

      euler.set(
        tr.rotation[0] * DEG2RAD,
        tr.rotation[1] * DEG2RAD,
        tr.rotation[2] * DEG2RAD,
        'XYZ'
      );
      quat.setFromEuler(euler);
      quatValues.push(quat.x, quat.y, quat.z, quat.w);

      scaleValues.push(
        Math.max(0.01, tr.scale[0]),
        Math.max(0.01, tr.scale[1]),
        Math.max(0.01, tr.scale[2])
      );
    }

    tracks.push(
      new THREE.VectorKeyframeTrack(`${safeName}.position`, times, posValues),
      new THREE.QuaternionKeyframeTrack(`${safeName}.quaternion`, times, quatValues),
      new THREE.VectorKeyframeTrack(`${safeName}.scale`, times, scaleValues)
    );
  }

  if (tracks.length === 0) return [];
  return [new THREE.AnimationClip('DHStudio_Scene_Animation', safeDuration, tracks)];
}

export function roundVec3(v: THREE.Vector3 | Vec3Tuple, digits = 2): Vec3Tuple {
  const f = Math.pow(10, digits);
  if (Array.isArray(v)) {
    return [
      Math.round(v[0] * f) / f,
      Math.round(v[1] * f) / f,
      Math.round(v[2] * f) / f,
    ];
  }
  return [
    Math.round(v.x * f) / f,
    Math.round(v.y * f) / f,
    Math.round(v.z * f) / f,
  ];
}
