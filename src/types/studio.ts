import { Timestamp } from 'firebase/firestore';

export type StudioObjectType =
  | 'hero_drone'
  | 'orbital_gyro'
  | 'arch_pavilion'
  | 'mech_pod'
  | 'kinetic_rig'
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'torus'
  | 'cone'
  | 'torus_knot'
  | 'plane'
  | 'imported_model';

export type StudioTexturePreset =
  | 'none'
  | 'brushed_metal'
  | 'carbon_weave'
  | 'grid_blueprint'
  | 'concrete'
  | 'wood_grain'
  | 'marble'
  | 'custom';

export type StudioEasing =
  | 'linear'
  | 'easeInOut'
  | 'easeOut'
  | 'easeIn'
  | 'step';

export type StudioLightPreset =
  | 'studio_warm'
  | 'sunset'
  | 'dramatic_rim'
  | 'cool_daylight'
  | 'soft_minimal'
  | 'dark_stage';

export type StudioBackgroundPreset =
  | 'slate_light'
  | 'studio_neutral'
  | 'deep_graphite'
  | 'midnight_blue'
  | 'warm_paper';

export type StudioTransformMode = 'select' | 'translate' | 'rotate' | 'scale';

export type Vec3Tuple = [number, number, number];

export interface StudioMaterialConfig {
  color: string;
  metalness: number;
  roughness: number;
  emissive: string;
  emissiveIntensity: number;
  opacity: number;
  clearcoat: number;
  wireframe: boolean;
  texturePreset: StudioTexturePreset;
  customTextureDataUrl?: string;
}

export interface StudioKeyframe {
  id: string;
  time: number; // seconds
  position: Vec3Tuple;
  rotation: Vec3Tuple; // degrees
  scale: Vec3Tuple;
  easing: StudioEasing;
}

export interface StudioCameraKeyframe {
  id: string;
  time: number;
  position: Vec3Tuple;
  target: Vec3Tuple;
  fov: number;
  easing: StudioEasing;
}

export interface StudioSceneObject {
  id: string;
  name: string;
  type: StudioObjectType;
  visible: boolean;
  castShadow: boolean;
  receiveShadow: boolean;
  position: Vec3Tuple;
  rotation: Vec3Tuple; // degrees
  scale: Vec3Tuple;
  material: StudioMaterialConfig;
  keyframes: StudioKeyframe[];
  /** Optional link to D Hub Studio attachment if imported from project resources */
  attachmentId?: string;
  sourceFileName?: string;
  sourceFormat?: 'glb' | 'gltf' | 'obj' | 'stl' | 'fbx';
}

export interface StudioSceneData {
  duration: number; // seconds (1 - 120)
  fps: number;
  playbackSpeed: number;
  loop: boolean;
  backgroundPreset: StudioBackgroundPreset;
  lightPreset: StudioLightPreset;
  keyLightIntensity: number;
  fillLightIntensity: number;
  rimLightIntensity: number;
  showGrid: boolean;
  objects: StudioSceneObject[];
  cameraKeyframes: StudioCameraKeyframe[];
}

export interface StudioSceneRecord extends StudioSceneData {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  relatedProjectId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export const STUDIO_LIMITS = {
  SCENE_NAME_MAX: 120,
  SCENE_DESC_MAX: 1000,
  SCENE_JSON_MAX: 180000,
  DURATION_MIN: 1,
  DURATION_MAX: 120,
  MAX_OBJECTS: 64,
  MAX_KEYFRAMES_PER_TRACK: 100,
} as const;

export const STUDIO_COMPOSITE_PRESETS: Array<{
  type: StudioObjectType;
  label: string;
  category: 'composite' | 'primitive';
  description: string;
}> = [
  {
    type: 'hero_drone',
    label: 'Kinetic Drone',
    category: 'composite',
    description: 'Multi-part quad-rotor showcase rig',
  },
  {
    type: 'orbital_gyro',
    label: 'Orbital Gyroscope',
    category: 'composite',
    description: 'Nested gimbal rings & precision core',
  },
  {
    type: 'arch_pavilion',
    label: 'Studio Pavilion',
    category: 'composite',
    description: 'Architectural canopy with plinth & columns',
  },
  {
    type: 'mech_pod',
    label: 'Sensor Pod',
    category: 'composite',
    description: 'Beveled chassis with optical lens array',
  },
  {
    type: 'kinetic_rig',
    label: 'Articulated Arm',
    category: 'composite',
    description: 'Segmented robotic display mount',
  },
  {
    type: 'box',
    label: 'Cube',
    category: 'primitive',
    description: 'Standard beveled cube mesh',
  },
  {
    type: 'sphere',
    label: 'Sphere',
    category: 'primitive',
    description: 'Smooth subdivided UV sphere',
  },
  {
    type: 'cylinder',
    label: 'Cylinder',
    category: 'primitive',
    description: 'Precision cylindrical column',
  },
  {
    type: 'torus',
    label: 'Torus',
    category: 'primitive',
    description: 'Ring geometry with smooth bevel',
  },
  {
    type: 'cone',
    label: 'Cone',
    category: 'primitive',
    description: 'Tapered conical primitive',
  },
  {
    type: 'torus_knot',
    label: 'Torus Knot',
    category: 'primitive',
    description: 'Sculptural mathematical knot',
  },
  {
    type: 'plane',
    label: 'Backdrop Plane',
    category: 'primitive',
    description: 'Flat surface or stage card',
  },
];

export const STUDIO_TEXTURE_OPTIONS: Array<{
  id: StudioTexturePreset;
  label: string;
}> = [
  { id: 'none', label: 'Solid PBR' },
  { id: 'brushed_metal', label: 'Brushed Metal' },
  { id: 'carbon_weave', label: 'Carbon Weave' },
  { id: 'grid_blueprint', label: 'Blueprint Grid' },
  { id: 'concrete', label: 'Architectural Concrete' },
  { id: 'wood_grain', label: 'Walnut Grain' },
  { id: 'marble', label: 'Veined Stone' },
  { id: 'custom', label: 'Custom Image' },
];

export const STUDIO_LIGHT_PRESETS: Array<{
  id: StudioLightPreset;
  label: string;
  shortLabel: string;
  subtitle: string;
  featured?: boolean;
  keyColor: string;
  keyIntensity: number;
  keyPosition: Vec3Tuple;
  fillColor: string;
  fillGround: string;
  fillIntensity: number;
  rimColor: string;
  rimIntensity: number;
  rimPosition: Vec3Tuple;
  suggestedBackground: StudioBackgroundPreset;
}> = [
  {
    id: 'studio_warm',
    label: 'Studio',
    shortLabel: 'Studio',
    subtitle: 'Balanced 3-point key, fill & rim',
    featured: true,
    keyColor: '#fff2e0',
    keyIntensity: 2.3,
    keyPosition: [6, 9, 5],
    fillColor: '#cfe0ff',
    fillGround: '#333b4a',
    fillIntensity: 0.95,
    rimColor: '#9ec5ff',
    rimIntensity: 1.4,
    rimPosition: [-6, 5, -6],
    suggestedBackground: 'deep_graphite',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    shortLabel: 'Sunset',
    subtitle: 'Low golden-hour glow & violet fill',
    featured: true,
    keyColor: '#ff9e57',
    keyIntensity: 2.9,
    keyPosition: [9.5, 3.1, 4.2],
    fillColor: '#c38ed4',
    fillGround: '#2f1f36',
    fillIntensity: 0.72,
    rimColor: '#ff6f61',
    rimIntensity: 1.9,
    rimPosition: [-7.5, 3.4, -5.5],
    suggestedBackground: 'midnight_blue',
  },
  {
    id: 'dramatic_rim',
    label: 'Dramatic',
    shortLabel: 'Dramatic',
    subtitle: 'High-contrast key & crisp back rim',
    featured: true,
    keyColor: '#ffdfb8',
    keyIntensity: 3.1,
    keyPosition: [5.5, 7.2, 1.8],
    fillColor: '#5d7399',
    fillGround: '#111622',
    fillIntensity: 0.34,
    rimColor: '#6cb2ff',
    rimIntensity: 2.65,
    rimPosition: [-7.0, 4.5, -5.0],
    suggestedBackground: 'deep_graphite',
  },
  {
    id: 'cool_daylight',
    label: 'Cool Daylight',
    shortLabel: 'Daylight',
    subtitle: 'Clean neutral overhead skylight',
    keyColor: '#f5f9ff',
    keyIntensity: 2.5,
    keyPosition: [4, 11, 5],
    fillColor: '#d9ecff',
    fillGround: '#4a5568',
    fillIntensity: 1.05,
    rimColor: '#b7d4ff',
    rimIntensity: 1.1,
    rimPosition: [-5, 6, -5],
    suggestedBackground: 'slate_light',
  },
  {
    id: 'soft_minimal',
    label: 'Soft Minimal',
    shortLabel: 'Soft',
    subtitle: 'Even low-contrast product wrap',
    keyColor: '#ffffff',
    keyIntensity: 1.8,
    keyPosition: [5, 8, 6],
    fillColor: '#e9eef6',
    fillGround: '#6c7788',
    fillIntensity: 1.15,
    rimColor: '#dce6f5',
    rimIntensity: 0.85,
    rimPosition: [-5, 5, -5],
    suggestedBackground: 'warm_paper',
  },
  {
    id: 'dark_stage',
    label: 'Dark Stage',
    shortLabel: 'Stage',
    subtitle: 'Spotlight mood on deep backdrop',
    keyColor: '#ffe7c4',
    keyIntensity: 2.45,
    keyPosition: [2.5, 10, 4.5],
    fillColor: '#526b91',
    fillGround: '#0a0e17',
    fillIntensity: 0.42,
    rimColor: '#6ea8fe',
    rimIntensity: 2.25,
    rimPosition: [-6, 4.2, -6],
    suggestedBackground: 'midnight_blue',
  },
];

export const STUDIO_BACKGROUND_PRESETS: Array<{
  id: StudioBackgroundPreset;
  label: string;
  hex: string;
  gridColor: string;
  gridCenter: string;
  isDark: boolean;
}> = [
  {
    id: 'deep_graphite',
    label: 'Graphite',
    hex: '#121722',
    gridColor: '#253047',
    gridCenter: '#3b4f73',
    isDark: true,
  },
  {
    id: 'midnight_blue',
    label: 'Midnight',
    hex: '#0c1426',
    gridColor: '#1d2d4e',
    gridCenter: '#3b64a8',
    isDark: true,
  },
  {
    id: 'studio_neutral',
    label: 'Studio Gray',
    hex: '#242933',
    gridColor: '#363f52',
    gridCenter: '#566480',
    isDark: true,
  },
  {
    id: 'slate_light',
    label: 'Light Slate',
    hex: '#e7ecf3',
    gridColor: '#cbd5e1',
    gridCenter: '#94a3b8',
    isDark: false,
  },
  {
    id: 'warm_paper',
    label: 'Warm Paper',
    hex: '#f3f0ea',
    gridColor: '#d9d3c7',
    gridCenter: '#a89f90',
    isDark: false,
  },
];

export const STUDIO_3D_EXTENSIONS = [
  '.glb',
  '.gltf',
  '.obj',
  '.stl',
  '.fbx',
] as const;

export const STUDIO_TEXTURE_EXTENSIONS = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
] as const;

export function makeDefaultMaterial(
  color = '#5b7cfa',
  overrides?: Partial<StudioMaterialConfig>
): StudioMaterialConfig {
  return {
    color,
    metalness: 0.45,
    roughness: 0.35,
    emissive: '#000000',
    emissiveIntensity: 0,
    opacity: 1,
    clearcoat: 0.15,
    wireframe: false,
    texturePreset: 'none',
    ...overrides,
  };
}

export function createDefaultStudioSceneData(): StudioSceneData {
  const objId = 'obj_gyro_hero';
  const pedId = 'obj_plinth_base';
  return {
    duration: 6,
    fps: 30,
    playbackSpeed: 1,
    loop: true,
    backgroundPreset: 'deep_graphite',
    lightPreset: 'studio_warm',
    keyLightIntensity: 2.3,
    fillLightIntensity: 0.95,
    rimLightIntensity: 1.4,
    showGrid: true,
    objects: [
      {
        id: objId,
        name: 'Orbital Gyroscope',
        type: 'orbital_gyro',
        visible: true,
        castShadow: true,
        receiveShadow: true,
        position: [0, 0.42, 0],
        rotation: [0, 0, 0],
        scale: [1, 1, 1],
        material: makeDefaultMaterial('#5c7cfa', {
          metalness: 0.85,
          roughness: 0.22,
          clearcoat: 0.4,
          texturePreset: 'brushed_metal',
        }),
        keyframes: [
          {
            id: 'kf_hero_0',
            time: 0,
            position: [0, 0.42, 0],
            rotation: [0, 0, 0],
            scale: [1, 1, 1],
            easing: 'easeInOut',
          },
          {
            id: 'kf_hero_1',
            time: 3,
            position: [0, 0.72, 0],
            rotation: [18, 180, 12],
            scale: [1.05, 1.05, 1.05],
            easing: 'easeInOut',
          },
          {
            id: 'kf_hero_2',
            time: 6,
            position: [0, 0.42, 0],
            rotation: [0, 360, 0],
            scale: [1, 1, 1],
            easing: 'easeInOut',
          },
        ],
      },
      {
        id: pedId,
        name: 'Display Plinth',
        type: 'cylinder',
        visible: true,
        castShadow: true,
        receiveShadow: true,
        position: [0, 0, 0],
        rotation: [0, 0, 0],
        scale: [1.9, 0.22, 1.9],
        material: makeDefaultMaterial('#323b4e', {
          metalness: 0.2,
          roughness: 0.68,
          texturePreset: 'concrete',
        }),
        keyframes: [],
      },
    ],
    cameraKeyframes: [
      {
        id: 'ckf_0',
        time: 0,
        position: [4.6, 3.0, 5.2],
        target: [0, 1.15, 0],
        fov: 40,
        easing: 'easeInOut',
      },
      {
        id: 'ckf_1',
        time: 3,
        position: [-3.8, 2.7, 5.4],
        target: [0, 1.25, 0],
        fov: 38,
        easing: 'easeInOut',
      },
      {
        id: 'ckf_2',
        time: 6,
        position: [4.6, 3.0, 5.2],
        target: [0, 1.15, 0],
        fov: 40,
        easing: 'easeInOut',
      },
    ],
  };
}
