import * as THREE from 'three';
import {
  StudioMaterialConfig,
  StudioObjectType,
  StudioTexturePreset,
} from '../types/studio';

const textureCache = new Map<string, THREE.Texture>();

function createCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeat = 2,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function getProceduralTexture(
  preset: StudioTexturePreset,
  maxAnisotropy = 4
): THREE.Texture | null {
  if (preset === 'none' || preset === 'custom') return null;
  const key = `${preset}_${Math.min(8, Math.max(1, maxAnisotropy))}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 512;
  const [canvas, ctx] = createCanvas(size);

  if (preset === 'brushed_metal') {
    ctx.fillStyle = '#c8ced8';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y++) {
      const shade = 186 + Math.floor(Math.sin(y * 0.65) * 14 + ((y * 37) % 19) - 9);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      ctx.fillRect(0, y, size, 1);
    }
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 650; i++) {
      const x = (i * 97) % size;
      const y = (i * 53) % size;
      const w = 40 + ((i * 29) % 180);
      ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#64748b';
      ctx.fillRect(x, y, w, 1);
    }
    ctx.globalAlpha = 1;
  } else if (preset === 'carbon_weave') {
    const step = 16;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const alt = ((x / step) + (y / step)) % 2 === 0;
        const grad = ctx.createLinearGradient(x, y, x + step, y + step);
        if (alt) {
          grad.addColorStop(0, '#1e2430');
          grad.addColorStop(0.5, '#3b4456');
          grad.addColorStop(1, '#151a24');
        } else {
          grad.addColorStop(0, '#2a3140');
          grad.addColorStop(0.5, '#191f2a');
          grad.addColorStop(1, '#444f63');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, step, step);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.strokeRect(x + 0.5, y + 0.5, step - 1, step - 1);
      }
    }
  } else if (preset === 'grid_blueprint') {
    ctx.fillStyle = '#e5edf7';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(59, 100, 168, 0.2)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.42)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 128) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  } else if (preset === 'concrete') {
    ctx.fillStyle = '#b9c0ca';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 4200; i++) {
      const x = (i * 131 + 17) % size;
      const y = (i * 89 + 43) % size;
      const r = 1 + (i % 6);
      const tone = 152 + ((i * 23) % 58);
      ctx.fillStyle = `rgba(${tone}, ${tone + 2}, ${tone + 5}, 0.22)`;
      ctx.fillRect(x, y, r, r);
    }
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, size - 4, size - 4);
  } else if (preset === 'wood_grain') {
    ctx.fillStyle = '#7c563a';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 2) {
      const wave = Math.sin(y * 0.045) * 14 + Math.cos(y * 0.018) * 9;
      const tone = Math.floor(110 + wave + ((y * 13) % 18));
      ctx.fillStyle = `rgb(${tone + 18}, ${Math.floor(tone * 0.72)}, ${Math.floor(tone * 0.48)})`;
      ctx.fillRect(0, y, size, 2);
    }
    ctx.strokeStyle = 'rgba(48, 28, 16, 0.28)';
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      const baseX = (i * 41) % size;
      ctx.moveTo(baseX, 0);
      ctx.bezierCurveTo(baseX + 20, size * 0.3, baseX - 18, size * 0.7, baseX + 8, size);
      ctx.stroke();
    }
  } else if (preset === 'marble') {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, size, size);
    for (let v = 0; v < 14; v++) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(100, 116, 139, ${0.14 + (v % 3) * 0.08})`;
      ctx.lineWidth = 1 + (v % 4);
      let x = (v * 67) % size;
      ctx.moveTo(x, 0);
      for (let y = 0; y <= size; y += 32) {
        x += Math.sin(y * 0.03 + v) * 24;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  const repeat = preset === 'carbon_weave' ? 4 : preset === 'grid_blueprint' ? 2 : 1;
  const tex = finalizeTexture(canvas, repeat, maxAnisotropy);
  textureCache.set(key, tex);
  return tex;
}

const customTextureLoader = new THREE.TextureLoader();

export function createCustomTexture(
  dataUrl: string,
  maxAnisotropy = 4,
  onReady?: () => void
): THREE.Texture {
  const tex = customTextureLoader.load(dataUrl, () => {
    onReady?.();
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  return tex;
}

/**
 * Grounds a 3D object so its bounding box bottom-center sits cleanly at y = 0, x = 0, z = 0.
 */
export function groundObjectToOrigin(obj: THREE.Object3D): THREE.Object3D {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  if (!box.isEmpty()) {
    const center = new THREE.Vector3();
    box.getCenter(center);
    obj.position.x -= center.x;
    obj.position.z -= center.z;
    obj.position.y -= box.min.y;
  }
  const wrapper = new THREE.Group();
  wrapper.add(obj);
  return wrapper;
}

/**
 * Normalizes imported GLB/GLTF/OBJ/STL/FBX meshes (cm->m scale, grounding, shadow flags).
 */
export function normalizeImportedObject(raw: THREE.Object3D): THREE.Object3D {
  raw.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(raw);
  if (!box.isEmpty()) {
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    if (maxDim > 8 || maxDim < 0.35) {
      const target = 2.4;
      const s = target / maxDim;
      raw.scale.multiplyScalar(s);
    }
  }
  raw.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m instanceof THREE.MeshStandardMaterial) {
            if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          }
        }
      }
    }
  });
  return groundObjectToOrigin(raw);
}

function pbr(
  color: string,
  metalness: number,
  roughness: number,
  extras?: Partial<THREE.MeshPhysicalMaterialParameters>
): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness,
    roughness,
    clearcoat: extras?.clearcoat ?? 0,
    clearcoatRoughness: extras?.clearcoatRoughness ?? 0.25,
    emissive: extras?.emissive ?? '#000000',
    emissiveIntensity: extras?.emissiveIntensity ?? 0,
    transparent: extras?.transparent ?? false,
    opacity: extras?.opacity ?? 1,
  });
}

function tagPart(mesh: THREE.Mesh, role: 'primary' | 'secondary' | 'accent' | 'matte') {
  mesh.userData.studioPartRole = role;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildCompositeOrPrimitiveObject(
  type: StudioObjectType,
  id: string,
  name: string
): THREE.Group {
  const root = new THREE.Group();
  root.name = name.replace(/[^a-zA-Z0-9_\-]/g, '_') || id;
  root.userData.studioObjectId = id;

  const content = new THREE.Group();

  if (type === 'orbital_gyro') {
    const outerRing = tagPart(
      new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.095, 24, 72), pbr('#5c7cfa', 0.88, 0.22, { clearcoat: 0.4 })),
      'primary'
    );
    outerRing.position.y = 1.28;
    content.add(outerRing);

    const midRing = tagPart(
      new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.075, 24, 64), pbr('#cbd5e1', 0.92, 0.28)),
      'secondary'
    );
    midRing.position.y = 1.28;
    midRing.rotation.set(Math.PI / 4, Math.PI / 5, 0);
    content.add(midRing);

    const innerRing = tagPart(
      new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.055, 20, 48), pbr('#334155', 0.3, 0.62)),
      'matte'
    );
    innerRing.position.y = 1.28;
    innerRing.rotation.set(-Math.PI / 3, 0, Math.PI / 4);
    content.add(innerRing);

    const core = tagPart(
      new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.32, 2),
        pbr('#38bdf8', 0.25, 0.16, { emissive: '#0284c7', emissiveIntensity: 0.55, clearcoat: 0.8 })
      ),
      'accent'
    );
    core.position.y = 1.28;
    content.add(core);

    const pinTop = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.36, 16), pbr('#94a3b8', 0.85, 0.25)),
      'secondary'
    );
    pinTop.position.y = 1.28;
    content.add(pinTop);

    const footBase = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, 0.18, 32), pbr('#1e293b', 0.15, 0.72)),
      'matte'
    );
    footBase.position.y = 0.09;
    content.add(footBase);

    const collar = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.14, 24), pbr('#64748b', 0.8, 0.3)),
      'secondary'
    );
    collar.position.y = 0.24;
    content.add(collar);
  } else if (type === 'hero_drone') {
    const body = tagPart(
      new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.36, 0.75), pbr('#334155', 0.35, 0.58)),
      'matte'
    );
    body.position.y = 0.58;
    content.add(body);

    const canopy = tagPart(
      new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), pbr('#5b7cfa', 0.72, 0.18, { clearcoat: 0.7 })),
      'primary'
    );
    canopy.scale.set(1.25, 0.62, 0.82);
    canopy.position.set(0, 0.74, 0);
    content.add(canopy);

    const lens = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.16, 20), pbr('#38bdf8', 0.2, 0.1, { emissive: '#0ea5e9', emissiveIntensity: 0.45 })),
      'accent'
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, 0.54, 0.42);
    content.add(lens);

    const armPositions: Array<[number, number]> = [
      [0.95, 0.78],
      [-0.95, 0.78],
      [0.95, -0.78],
      [-0.95, -0.78],
    ];
    for (const [ax, az] of armPositions) {
      const arm = tagPart(
        new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.12), pbr('#94a3b8', 0.82, 0.28)),
        'secondary'
      );
      arm.position.set(ax * 0.56, 0.58, az * 0.56);
      arm.rotation.y = Math.atan2(-az, ax);
      content.add(arm);

      const pod = tagPart(
        new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.22, 20), pbr('#1e293b', 0.2, 0.68)),
        'matte'
      );
      pod.position.set(ax, 0.64, az);
      content.add(pod);

      const rotorRing = tagPart(
        new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 12, 32), pbr('#5b7cfa', 0.6, 0.3)),
        'primary'
      );
      rotorRing.rotation.x = Math.PI / 2;
      rotorRing.position.set(ax, 0.76, az);
      content.add(rotorRing);

      const blade = tagPart(
        new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.075), pbr('#e2e8f0', 0.3, 0.42)),
        'secondary'
      );
      blade.position.set(ax, 0.78, az);
      blade.rotation.y = ax * az > 0 ? 0.4 : -0.6;
      content.add(blade);
    }

    for (const sx of [-0.46, 0.46]) {
      const skid = tagPart(
        new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.32, 12), pbr('#64748b', 0.85, 0.26)),
        'secondary'
      );
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.04, 0);
      content.add(skid);

      const strut = tagPart(
        new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.08), pbr('#475569', 0.4, 0.55)),
        'matte'
      );
      strut.position.set(sx, 0.26, 0);
      content.add(strut);
    }
  } else if (type === 'arch_pavilion') {
    const slab = tagPart(
      new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 2.2), pbr('#cbd5e1', 0.08, 0.78)),
      'matte'
    );
    slab.position.y = 0.1;
    content.add(slab);

    const step = tagPart(
      new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.7), pbr('#94a3b8', 0.12, 0.68)),
      'secondary'
    );
    step.position.y = 0.27;
    content.add(step);

    const pillarCoords: Array<[number, number]> = [
      [-1.05, -0.78],
      [1.05, -0.78],
      [-1.05, 0.78],
      [1.05, 0.78],
    ];
    for (const [px, pz] of pillarCoords) {
      const col = tagPart(
        new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.55, 20), pbr('#64748b', 0.78, 0.28)),
        'secondary'
      );
      col.position.set(px, 1.0, pz);
      content.add(col);
    }

    const roof = tagPart(
      new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.18, 2.5), pbr('#334155', 0.55, 0.34, { clearcoat: 0.25 })),
      'primary'
    );
    roof.position.y = 1.84;
    content.add(roof);

    const skylight = tagPart(
      new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 1.1), pbr('#93c5fd', 0.1, 0.12, { transparent: true, opacity: 0.75, emissive: '#60a5fa', emissiveIntensity: 0.18 })),
      'accent'
    );
    skylight.position.y = 1.95;
    content.add(skylight);

    const wall = tagPart(
      new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.48, 1.45), pbr('#e2e8f0', 0.05, 0.85)),
      'matte'
    );
    wall.position.set(-0.62, 1.04, -0.05);
    content.add(wall);
  } else if (type === 'mech_pod') {
    const base = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.96, 0.22, 32), pbr('#1e293b', 0.2, 0.7)),
      'matte'
    );
    base.position.y = 0.11;
    content.add(base);

    const chassis = tagPart(
      new THREE.Mesh(new THREE.SphereGeometry(0.76, 32, 24), pbr('#5b7cfa', 0.78, 0.24, { clearcoat: 0.45 })),
      'primary'
    );
    chassis.scale.set(1.0, 0.92, 1.06);
    chassis.position.y = 1.02;
    content.add(chassis);

    const band = tagPart(
      new THREE.Mesh(new THREE.TorusGeometry(0.77, 0.06, 16, 48), pbr('#cbd5e1', 0.9, 0.25)),
      'secondary'
    );
    band.position.y = 1.02;
    content.add(band);

    const bezel = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.28, 32), pbr('#0f172a', 0.4, 0.45)),
      'matte'
    );
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(0, 1.04, 0.72);
    content.add(bezel);

    const lens = tagPart(
      new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 16), pbr('#38bdf8', 0.15, 0.08, { emissive: '#0284c7', emissiveIntensity: 0.7, clearcoat: 1 })),
      'accent'
    );
    lens.scale.set(1, 1, 0.45);
    lens.position.set(0, 1.04, 0.84);
    content.add(lens);

    for (const sx of [-0.72, 0.72]) {
      const fin = tagPart(
        new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.34), pbr('#94a3b8', 0.82, 0.3)),
        'secondary'
      );
      fin.position.set(sx, 0.65, 0);
      content.add(fin);
    }
  } else if (type === 'kinetic_rig') {
    const base = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.84, 0.22, 32), pbr('#1e293b', 0.2, 0.72)),
      'matte'
    );
    base.position.y = 0.11;
    content.add(base);

    const turret = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.48, 0.32, 24), pbr('#64748b', 0.85, 0.26)),
      'secondary'
    );
    turret.position.y = 0.38;
    content.add(turret);

    const lowerArm = tagPart(
      new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.22), pbr('#5b7cfa', 0.72, 0.25, { clearcoat: 0.35 })),
      'primary'
    );
    lowerArm.position.set(0.2, 0.96, 0);
    lowerArm.rotation.z = -0.32;
    content.add(lowerArm);

    const elbow = tagPart(
      new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.34, 24), pbr('#cbd5e1', 0.9, 0.24)),
      'secondary'
    );
    elbow.rotation.x = Math.PI / 2;
    elbow.position.set(0.38, 1.48, 0);
    content.add(elbow);

    const upperArm = tagPart(
      new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 0.16), pbr('#334155', 0.3, 0.6)),
      'matte'
    );
    upperArm.position.set(-0.04, 1.72, 0);
    upperArm.rotation.z = 0.95;
    content.add(upperArm);

    const emitter = tagPart(
      new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 20), pbr('#38bdf8', 0.25, 0.18, { emissive: '#0284c7', emissiveIntensity: 0.55 })),
      'accent'
    );
    emitter.rotation.z = Math.PI / 2;
    emitter.position.set(-0.56, 2.02, 0);
    content.add(emitter);
  } else {
    // Primitives
    let geo: THREE.BufferGeometry;
    switch (type) {
      case 'sphere':
        geo = new THREE.SphereGeometry(0.85, 36, 24);
        break;
      case 'cylinder':
        geo = new THREE.CylinderGeometry(0.7, 0.7, 1.4, 32);
        break;
      case 'torus':
        geo = new THREE.TorusGeometry(0.72, 0.24, 24, 56);
        break;
      case 'cone':
        geo = new THREE.ConeGeometry(0.78, 1.5, 32);
        break;
      case 'torus_knot':
        geo = new THREE.TorusKnotGeometry(0.56, 0.18, 128, 24);
        break;
      case 'plane':
        geo = new THREE.BoxGeometry(3.2, 0.08, 2.4);
        break;
      case 'box':
      default:
        geo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
        break;
    }
    const mesh = tagPart(
      new THREE.Mesh(geo, pbr('#5b7cfa', 0.45, 0.35, { clearcoat: 0.15 })),
      'primary'
    );
    content.add(mesh);
  }

  const grounded = groundObjectToOrigin(content);
  root.add(grounded);
  return root;
}

export function applyStudioMaterialToObject(
  root: THREE.Object3D,
  config: StudioMaterialConfig,
  maxAnisotropy = 4,
  onTextureLoaded?: () => void
): void {
  const baseColor = new THREE.Color(config.color || '#5b7cfa');
  const emissiveColor = new THREE.Color(config.emissive || '#000000');

  let map: THREE.Texture | null = null;
  if (config.texturePreset === 'custom' && config.customTextureDataUrl) {
    map = createCustomTexture(config.customTextureDataUrl, maxAnisotropy, onTextureLoaded);
  } else if (config.texturePreset !== 'none') {
    map = getProceduralTexture(config.texturePreset, maxAnisotropy);
  }

  root.traverse((child) => {
    if (!(child as THREE.Mesh).isMesh) return;
    const mesh = child as THREE.Mesh;
    const role = mesh.userData.studioPartRole as
      | 'primary'
      | 'secondary'
      | 'accent'
      | 'matte'
      | undefined;

    // For imported models with no studioPartRole, only override when user explicitly
    // sets a texture or wireframe or leaves default colors intact.
    if (!role) return;

    const existingMat = mesh.material;
    const mat =
      existingMat instanceof THREE.MeshPhysicalMaterial
        ? existingMat
        : new THREE.MeshPhysicalMaterial();

    if (role === 'primary') {
      mat.color.copy(baseColor);
      mat.metalness = config.metalness;
      mat.roughness = config.roughness;
      mat.clearcoat = config.clearcoat;
      mat.emissive.copy(emissiveColor);
      mat.emissiveIntensity = config.emissiveIntensity;
      mat.map = map;
    } else if (role === 'secondary') {
      // Slightly lighter/muted metallic contrast paired with primary
      const shifted = baseColor.clone().lerp(new THREE.Color('#cbd5e1'), 0.62);
      mat.color.copy(shifted);
      mat.metalness = Math.min(1, config.metalness + 0.15);
      mat.roughness = Math.max(0.15, Math.min(1, config.roughness + 0.08));
      mat.clearcoat = Math.max(0, config.clearcoat * 0.5);
      mat.map = config.texturePreset === 'brushed_metal' ? map : null;
    } else if (role === 'matte') {
      // Maintain >= 0.25 roughness/metalness contrast against primary
      mat.color.copy(baseColor.clone().lerp(new THREE.Color('#1e293b'), 0.72));
      mat.metalness = Math.max(0, Math.min(0.35, config.metalness * 0.35));
      mat.roughness = Math.max(0.62, Math.min(0.92, config.roughness + 0.32));
      mat.clearcoat = 0;
      mat.map = config.texturePreset === 'concrete' || config.texturePreset === 'carbon_weave' ? map : null;
    } else if (role === 'accent') {
      mat.emissive.copy(emissiveColor.getHex() === 0 ? new THREE.Color('#0284c7') : emissiveColor);
      mat.emissiveIntensity = Math.max(0.35, config.emissiveIntensity);
      mat.roughness = Math.min(0.22, config.roughness);
      mat.clearcoat = Math.max(0.6, config.clearcoat);
    }

    mat.wireframe = config.wireframe;
    mat.transparent = config.opacity < 0.99;
    mat.opacity = config.opacity;
    mat.needsUpdate = true;
    mesh.material = mat;
  });
}

export function disposeObject3DResources(root: THREE.Object3D): void {
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          // Do not dispose shared cached procedural textures
          m.dispose();
        }
      }
    }
  });
}
