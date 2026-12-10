import * as THREE from 'three';

export interface ArchitecturalPBRSet {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function buildNormalFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength = 1.1,
  wrap = true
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
    const cx = wrap ? (x + w) % w : Math.max(0, Math.min(w - 1, x));
    const cy = wrap ? (y + h) % h : Math.max(0, Math.min(h - 1, y));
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
 * Fine 1-2px mineral plaster grain texture (3-5% multiply variation, zero blobs or stone blotches).
 */
export function createPlasterGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      // 1-2px scale tileable micro-grain
      const gx = Math.floor(x / 1.5);
      const gy = Math.floor(y / 1.5);
      const n1 = hash2(gx % 170, gy % 170) - 0.5;
      const n2 = hash2(x, y) - 0.5;
      const grain = (n1 * 0.65 + n2 * 0.35) * 0.045; // ~4.5% amplitude
      const v = Math.round(Math.min(255, Math.max(0, (0.98 + grain) * 255)));

      d[idx] = v;
      d[idx + 1] = v;
      d[idx + 2] = v;
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(26, 11);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Wide oak plank floor maps (#5A402B base, 5% contrast plank seams, soft satin sheen).
 */
export function createWideOakPlankMaps(): ArchitecturalPBRSet {
  const size = 256;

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

  const aImg = aCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const ad = aImg.data;
  const hd = hImg.data;
  const rd = rImg.data;

  // 4 wide planks per 256px tile
  const plankWidth = 64;
  const plankLength = 128;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const plankCol = Math.floor(x / plankWidth);
      const localX = x % plankWidth;
      const stagger = (plankCol % 2) * (plankLength * 0.5);
      const staggeredY = (y + stagger) % size;
      const plankRow = Math.floor(staggeredY / plankLength);
      const localY = staggeredY % plankLength;

      const plankId = plankCol * 17 + plankRow * 7;
      const toneShift = (hash2(plankId, 3.1) - 0.5) * 0.035;

      // Subtle longitudinal oak grain
      const grain =
        Math.sin((localX * 0.65 + Math.sin(localY * 0.06 + plankId) * 1.4) * 1.2) * 0.015 +
        (hash2(Math.floor(localX), Math.floor(localY * 0.5)) - 0.5) * 0.015;

      // Plank seams at 5% contrast
      const isSeam = localX === 0 || localY === 0;
      const seamFactor = isSeam ? 0.95 : 1.0;

      // Base #5A402B = rgb(90, 64, 43)
      const mult = (1.0 + toneShift + grain) * seamFactor;
      const idx = (y * size + x) * 4;
      ad[idx] = Math.round(Math.min(255, Math.max(0, 90 * mult)));
      ad[idx + 1] = Math.round(Math.min(255, Math.max(0, 64 * mult)));
      ad[idx + 2] = Math.round(Math.min(255, Math.max(0, 43 * mult)));
      ad[idx + 3] = 255;

      const hVal = isSeam ? 112 : Math.round(130 + grain * 180);
      hd[idx] = hVal;
      hd[idx + 1] = hVal;
      hd[idx + 2] = hVal;
      hd[idx + 3] = 255;

      // Soft satin oak reflection (roughness ~0.42)
      const rVal = isSeam ? 168 : Math.round(108 + toneShift * 140);
      rd[idx] = rVal;
      rd[idx + 1] = rVal;
      rd[idx + 2] = rVal;
      rd[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.85, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(7, 7);
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const albedoMap = configure(albedoCanvas, true);
  const normalMap = configure(normalCanvas, false);
  const roughnessMap = configure(roughCanvas, false);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Subtle dark walnut wood grain maps for slim pillars (#3A2A1E).
 */
export function createWalnutWoodMaps(): ArchitecturalPBRSet {
  const size = 256;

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

  const aImg = aCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const ad = aImg.data;
  const hd = hImg.data;
  const rd = rImg.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const grain =
        Math.sin(x * 0.45 + Math.sin(y * 0.03) * 1.5) * 0.03 +
        (hash2(x, Math.floor(y * 0.5)) - 0.5) * 0.025;
      const mult = 1.0 + grain;

      // #3A2A1E = rgb(58, 42, 30)
      ad[idx] = Math.round(Math.min(255, Math.max(0, 58 * mult)));
      ad[idx + 1] = Math.round(Math.min(255, Math.max(0, 42 * mult)));
      ad[idx + 2] = Math.round(Math.min(255, Math.max(0, 30 * mult)));
      ad[idx + 3] = 255;

      const hVal = Math.round(128 + grain * 140);
      hd[idx] = hVal;
      hd[idx + 1] = hVal;
      hd[idx + 2] = hVal;
      hd[idx + 3] = 255;

      rd[idx] = 148;
      rd[idx + 1] = 148;
      rd[idx + 2] = 148;
      rd[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.7, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 4);
    tex.anisotropy = 4;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const albedoMap = configure(albedoCanvas, true);
  const normalMap = configure(normalCanvas, false);
  const roughnessMap = configure(roughCanvas, false);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}