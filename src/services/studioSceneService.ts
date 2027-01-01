import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  Unsubscribe,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { PERSONAL_OWNER_ID } from '../config/workspace';
import {
  createDefaultStudioSceneData,
  STUDIO_LIMITS,
  StudioSceneData,
  StudioSceneRecord,
} from '../types/studio';

const COLLECTION_NAME = 'studioScenes';

function generateSceneId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `scene_${Date.now()}_${rand}`;
}

export function countSceneKeyframes(data: StudioSceneData): number {
  const objectKfs = data.objects.reduce(
    (sum, o) => sum + (Array.isArray(o.keyframes) ? o.keyframes.length : 0),
    0
  );
  return objectKfs + (Array.isArray(data.cameraKeyframes) ? data.cameraKeyframes.length : 0);
}

export function serializeStudioSceneData(data: StudioSceneData): {
  json: string;
  strippedCustomTextures: boolean;
} {
  let json = JSON.stringify(data);
  if (json.length <= STUDIO_LIMITS.SCENE_JSON_MAX) {
    return { json, strippedCustomTextures: false };
  }
  // If inline custom texture DataURLs pushed the scene past Firestore limits,
  // strip them cleanly while preserving the rest of the scene and notify the caller.
  const stripped: StudioSceneData = {
    ...data,
    objects: data.objects.map((o) => ({
      ...o,
      material: {
        ...o.material,
        texturePreset:
          o.material.texturePreset === 'custom' ? 'none' : o.material.texturePreset,
        customTextureDataUrl: undefined,
      },
    })),
  };
  json = JSON.stringify(stripped);
  if (json.length > STUDIO_LIMITS.SCENE_JSON_MAX) {
    throw new Error(
      `Scene data is too large (${json.length} chars, max ${STUDIO_LIMITS.SCENE_JSON_MAX}). Remove some keyframes or objects.`
    );
  }
  return { json, strippedCustomTextures: true };
}

export function deserializeStudioSceneData(json: string): StudioSceneData {
  try {
    const parsed = JSON.parse(json) as Partial<StudioSceneData>;
    const defaults = createDefaultStudioSceneData();
    return {
      duration:
        typeof parsed.duration === 'number'
          ? Math.max(STUDIO_LIMITS.DURATION_MIN, Math.min(STUDIO_LIMITS.DURATION_MAX, parsed.duration))
          : defaults.duration,
      fps: typeof parsed.fps === 'number' ? parsed.fps : defaults.fps,
      playbackSpeed:
        typeof parsed.playbackSpeed === 'number' ? parsed.playbackSpeed : defaults.playbackSpeed,
      loop: typeof parsed.loop === 'boolean' ? parsed.loop : defaults.loop,
      backgroundPreset: parsed.backgroundPreset || defaults.backgroundPreset,
      lightPreset: parsed.lightPreset || defaults.lightPreset,
      keyLightIntensity:
        typeof parsed.keyLightIntensity === 'number'
          ? parsed.keyLightIntensity
          : defaults.keyLightIntensity,
      fillLightIntensity:
        typeof parsed.fillLightIntensity === 'number'
          ? parsed.fillLightIntensity
          : defaults.fillLightIntensity,
      rimLightIntensity:
        typeof parsed.rimLightIntensity === 'number'
          ? parsed.rimLightIntensity
          : defaults.rimLightIntensity,
      showGrid: typeof parsed.showGrid === 'boolean' ? parsed.showGrid : defaults.showGrid,
      objects: Array.isArray(parsed.objects) ? parsed.objects : defaults.objects,
      cameraKeyframes: Array.isArray(parsed.cameraKeyframes)
        ? parsed.cameraKeyframes
        : defaults.cameraKeyframes,
    };
  } catch {
    return createDefaultStudioSceneData();
  }
}

export function subscribeStudioScenes(
  onData: (scenes: StudioSceneRecord[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, COLLECTION_NAME), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const list: StudioSceneRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        const sceneData = deserializeStudioSceneData(
          typeof d.sceneJson === 'string' ? d.sceneJson : '{}'
        );
        return {
          id: docSnap.id,
          ownerId: String(d.ownerId || PERSONAL_OWNER_ID),
          name: String(d.name || 'Untitled Scene'),
          description: String(d.description || ''),
          relatedProjectId: String(d.relatedProjectId || ''),
          createdAt: d.createdAt instanceof Timestamp ? d.createdAt : null,
          updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt : null,
          ...sceneData,
        };
      });
      onData(list);
    },
    (err) => {
      console.error('Error subscribing studioScenes:', err);
      onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  );
}

export async function createStudioScene(input: {
  name: string;
  description: string;
  relatedProjectId: string;
  data: StudioSceneData;
}): Promise<{ id: string; strippedCustomTextures: boolean }> {
  const id = generateSceneId();
  const { json, strippedCustomTextures } = serializeStudioSceneData(input.data);
  const safeName = input.name.trim().slice(0, STUDIO_LIMITS.SCENE_NAME_MAX) || 'Untitled Scene';
  const safeDesc = input.description.trim().slice(0, STUDIO_LIMITS.SCENE_DESC_MAX);
  const safeDuration = Math.max(
    STUDIO_LIMITS.DURATION_MIN,
    Math.min(STUDIO_LIMITS.DURATION_MAX, input.data.duration)
  );
  const objectCount = Math.min(STUDIO_LIMITS.MAX_OBJECTS, input.data.objects.length);
  const keyframeCount = Math.min(2000, countSceneKeyframes(input.data));

  try {
    await setDoc(doc(db, COLLECTION_NAME, id), {
      ownerId: PERSONAL_OWNER_ID,
      name: safeName,
      description: safeDesc,
      relatedProjectId: input.relatedProjectId || '',
      duration: safeDuration,
      objectCount,
      keyframeCount,
      sceneJson: json,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, strippedCustomTextures };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${COLLECTION_NAME}/${id}`);
  }
}

export async function updateStudioScene(
  sceneId: string,
  input: {
    name: string;
    description: string;
    relatedProjectId: string;
    data: StudioSceneData;
  }
): Promise<{ strippedCustomTextures: boolean }> {
  const { json, strippedCustomTextures } = serializeStudioSceneData(input.data);
  const safeName = input.name.trim().slice(0, STUDIO_LIMITS.SCENE_NAME_MAX) || 'Untitled Scene';
  const safeDesc = input.description.trim().slice(0, STUDIO_LIMITS.SCENE_DESC_MAX);
  const safeDuration = Math.max(
    STUDIO_LIMITS.DURATION_MIN,
    Math.min(STUDIO_LIMITS.DURATION_MAX, input.data.duration)
  );
  const objectCount = Math.min(STUDIO_LIMITS.MAX_OBJECTS, input.data.objects.length);
  const keyframeCount = Math.min(2000, countSceneKeyframes(input.data));

  try {
    // Omit ownerId & createdAt so existing values stay immutable under Firestore rules.
    await updateDoc(doc(db, COLLECTION_NAME, sceneId), {
      name: safeName,
      description: safeDesc,
      relatedProjectId: input.relatedProjectId || '',
      duration: safeDuration,
      objectCount,
      keyframeCount,
      sceneJson: json,
      updatedAt: serverTimestamp(),
    });
    return { strippedCustomTextures };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `${COLLECTION_NAME}/${sceneId}`);
  }
}

export async function deleteStudioScene(sceneId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, sceneId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${COLLECTION_NAME}/${sceneId}`);
  }
}
