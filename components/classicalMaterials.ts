import * as THREE from 'three';

export interface ArchitecturalPBRSet {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Drop-in paths for Substance 3D Sampler textures & Blender GLB architectural assets.
 * Place exported maps in `public/textures/plaster/` to override procedural PBR maps automatically.
 */
export const PIPELINE_ASSET_PATHS = {
  substancePlaster: {
    albedo: '/textures/plaster/albedo.jpg',
    normal: '/textures/plaster/normal.jpg',
    roughness: '/textures/plaster/roughness.jpg',
    height: '/textures/plaster/height.jpg',
    ao: '/textures/plaster/ao.jpg',
  },
  blenderMouldingsGlb: '/models/gallery-mouldings.glb',
} as const;

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function buildNormalFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength = 1.6,
  wrapX = true
): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number) => {
    const cx = wrapX ? (x + w) % w : Math.max(0, Math.min(w - 1, x));
    const cy = Math.max(0, Math.min(h - 1, y));
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(out, 0, 0);
  return outCanvas;
}

/**
 * Pure mineral Venetian lime-plaster PBR maps (Height, Tangent Normal, Roughness, and Base Albedo).
 * Designed to pair with the GLSL fBm painterly plaster shader or Substance 3D Sampler overrides.
 */
export function createPlasterPBRMaps(): ArchitecturalPBRSet {
  const size = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  aCtx.fillStyle = '#8C8578';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  // Matte chalky lime plaster (0.86) with burnished trowel variation
  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, size, size);

  // 1. Hand-troweled mineral plaster undulations (height + roughness variation)
  for (let i = 0; i < 260; i++) {
    const cx = hash2(i, 1.9) * size;
    const cy = hash2(i, 5.3) * size;
    const rx = 18 + hash2(i, 8.7) * 68;
    const ry = 10 + hash2(i, 12.1) * 36;
    const rot = (hash2(i, 16.4) - 0.5) * 0.9;
    const raised = i % 2 === 0;

    hCtx.save();
    hCtx.translate(cx, cy);
    hCtx.rotate(rot);
    hCtx.scale(rx, ry);
    const hg = hCtx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
    hg.addColorStop(0, raised ? 'rgba(154,154,154,0.34)' : 'rgba(104,104,104,0.34)');
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    hCtx.fillStyle = hg;
    hCtx.beginPath();
    hCtx.arc(0, 0, 1, 0, Math.PI * 2);
    hCtx.fill();
    hCtx.restore();

    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.rotate(rot);
    rCtx.scale(rx, ry);
    const rg = rCtx.createRadialGradient(0, 0, 0.08, 0, 0, 1);
    rg.addColorStop(0, raised ? 'rgba(192,192,192,0.28)' : 'rgba(242,242,242,0.28)');
    rg.addColorStop(1, 'rgba(220,220,220,0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(0, 0, 1, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  }

  // 2. Subtle hairline lime-plaster craquelure in height & normal map
  hCtx.strokeStyle = 'rgba(72, 72, 72, 0.35)';
  hCtx.lineWidth = 0.85;
  for (let c = 0; c < 36; c++) {
    let px = hash2(c, 21.3) * size;
    let py = hash2(c, 27.9) * size;
    hCtx.beginPath();
    hCtx.moveTo(px, py);
    for (let s = 0; s < 6; s++) {
      px += (hash2(c * 7 + s, 3.1) - 0.5) * 34;
      py += (hash2(c * 7 + s, 9.7) - 0.4) * 32;
      hCtx.lineTo(px, py);
    }
    hCtx.stroke();
  }

  // 3. Fine mineral aggregate pitting
  const hData = hCtx.getImageData(0, 0, size, size);
  const hd = hData.data;
  for (let i = 0; i < hd.length; i += 4) {
    const grain = ((Math.sin(i * 12.9898) * 43758.5453) % 1) - 0.5;
    const v = Math.min(255, Math.max(0, hd[i] + grain * 18));
    hd[i] = v;
    hd[i + 1] = v;
    hd[i + 2] = v;
  }
  hCtx.putImageData(hData, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.75, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 2.5);
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const albedoMap = configure(albedoCanvas, true);
  const normalMap = configure(normalCanvas, false);
  const roughnessMap = configure(roughCanvas, false);
  const bumpMap = configure(heightCanvas, false);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    bumpMap,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Aged Bronze-Walnut & Smoked Limestone PBR maps for 3D architectural mouldings & pilasters.
 */
export function createArchitecturalStoneMaps(): ArchitecturalPBRSet {
  const size = 512;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  aCtx.fillStyle = '#8F8068';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal stone/timber grain
  for (let i = 0; i < 160; i++) {
    const x = hash2(i, 2.7) * size;
    const y = hash2(i, 6.1) * size;
    const len = 32 + hash2(i, 9.3) * 90;
    aCtx.strokeStyle =
      i % 2 === 0 ? 'rgba(235, 220, 192, 0.14)' : 'rgba(48, 38, 26, 0.16)';
    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y);
    aCtx.stroke();

    hCtx.strokeStyle = i % 2 === 0 ? 'rgba(144,144,144,0.3)' : 'rgba(112,112,112,0.3)';
    hCtx.lineWidth = 1.2;
    hCtx.beginPath();
    hCtx.moveTo(x, y);
    hCtx.lineTo(x + len, y);
    hCtx.stroke();
  }

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.1, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const albedoMap = configure(albedoCanvas, true);
  const normalMap = configure(normalCanvas, false);
  const roughnessMap = configure(roughCanvas, false);
  const bumpMap = configure(heightCanvas, false);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    bumpMap,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}

/**
 * Woven Linen & Impasto Brushstroke Normal Map for stretched canvases.
 */
export function createCanvasWeaveMaps(): {
  normalMap: THREE.CanvasTexture;
  dispose: () => void;
} {
  const size = 256;
  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    hCtx.fillStyle = y % 8 === 0 ? 'rgba(146,146,146,0.42)' : 'rgba(110,110,110,0.42)';
    hCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    hCtx.fillStyle = x % 8 === 0 ? 'rgba(146,146,146,0.34)' : 'rgba(110,110,110,0.34)';
    hCtx.fillRect(x, 0, 2, size);
  }

  for (let b = 0; b < 42; b++) {
    const bx = hash2(b, 2.7) * size;
    const by = hash2(b, 8.3) * size;
    hCtx.strokeStyle = b % 2 === 0 ? 'rgba(162,162,162,0.32)' : 'rgba(98,98,98,0.32)';
    hCtx.lineWidth = 5;
    hCtx.lineCap = 'round';
    hCtx.beginPath();
    hCtx.moveTo(bx, by);
    hCtx.quadraticCurveTo(bx + 18, by - 10, bx + 36, by - 4);
    hCtx.stroke();
  }

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.15, true);
  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(4, 4);

  return {
    normalMap,
    dispose: () => normalMap.dispose(),
  };
}

export const createGalleryWallMaps = createPlasterPBRMaps;
export const createMarblePilasterMaps = createArchitecturalStoneMaps;
export const createLimestoneMaps = createArchitecturalStoneMaps;
export const createTravertineStoneMaps = createArchitecturalStoneMaps;