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
 * Fine 1-2px isotropic mineral lime-plaster texture (neutral 0.5 carrier so wall hits exact #B09070).
 */
export function createWallPlasterMaps(): ArchitecturalPBRSet {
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

  aCtx.fillStyle = '#808080';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#D6D6D6';
  rCtx.fillRect(0, 0, size, size);

  // Subtle isotropic mineral trowel variations
  for (let i = 0; i < 220; i++) {
    const cx = hash2(i, 1.3) * size;
    const cy = hash2(i, 4.7) * size;
    const rad = 22 + hash2(i, 8.1) * 40;
    const warm = i % 2 === 0;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (cx + ox < -rad || cx + ox > size + rad || cy + oy < -rad || cy + oy > size + rad) {
          continue;
        }
        const ag = aCtx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, rad);
        ag.addColorStop(0, warm ? 'rgba(140,140,140,0.16)' : 'rgba(116,116,116,0.16)');
        ag.addColorStop(1, 'rgba(128,128,128,0)');
        aCtx.fillStyle = ag;
        aCtx.beginPath();
        aCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        aCtx.fill();

        const hg = hCtx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, rad);
        hg.addColorStop(0, warm ? 'rgba(140,140,140,0.22)' : 'rgba(116,116,116,0.22)');
        hg.addColorStop(1, 'rgba(128,128,128,0)');
        hCtx.fillStyle = hg;
        hCtx.beginPath();
        hCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  const aImg = aCtx.getImageData(0, 0, size, size);
  const ad = aImg.data;
  const hImg = hCtx.getImageData(0, 0, size, size);
  const hd = hImg.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const g = (hash2(x % 256, y % 256) - 0.5) * 12;
      const av = Math.min(255, Math.max(0, ad[idx] + g * 0.65));
      ad[idx] = av;
      ad[idx + 1] = av;
      ad[idx + 2] = av;

      const hv = Math.min(255, Math.max(0, hd[idx] + g * 1.1));
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.85, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(18, 6);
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
 * Warm Carved Stone Maps for Slim Classical Pillars (#9E7F5E shaft, #B8A07F capital/base).
 */
export function createPillarStoneMaps(): ArchitecturalPBRSet {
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

  aCtx.fillStyle = '#9E7F5E';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#C2C2C2';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 140; i++) {
    const x = hash2(i, 2.3) * size;
    const y = hash2(i, 6.7) * size;
    const len = 12 + hash2(i, 9.1) * 44;
    const light = i % 2 === 0;
    aCtx.fillStyle = light
      ? 'rgba(214, 188, 152, 0.16)'
      : 'rgba(112, 86, 60, 0.14)';
    aCtx.fillRect(x, y, len, 1.5);
  }

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.9, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 4);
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
 * 3D Stepped Museum Frame Grain Maps: outer rail #5A361B, dark cove #3B2716, gilt slip #C49C72.
 */
export function createRichGoldFrameMaps(): ArchitecturalPBRSet {
  const width = 512;
  const height = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = width;
  albedoCanvas.height = height;
  const aCtx = albedoCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = width;
  heightCanvas.height = height;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = width;
  roughCanvas.height = height;
  const rCtx = roughCanvas.getContext('2d')!;

  // Cross-section from inner gilt slip (#C49C72) -> dark cove (#3B2716) -> outer walnut rail (#5A361B)
  const grad = aCtx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0.00, '#9E7952');
  grad.addColorStop(0.14, '#D6B186'); // #C49C72 gilt slip highlight
  grad.addColorStop(0.28, '#C49C72');
  grad.addColorStop(0.42, '#3B2716'); // dark stepped cove (darkest allowed #3B2716)
  grad.addColorStop(0.56, '#4A311B');
  grad.addColorStop(0.74, '#6E4524'); // #5A361B walnut rail body
  grad.addColorStop(0.90, '#5A361B');
  grad.addColorStop(1.00, '#462A14');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, width, height);

  const hGrad = hCtx.createLinearGradient(0, 0, 0, height);
  hGrad.addColorStop(0.00, '#404040');
  hGrad.addColorStop(0.18, '#DCDCDC');
  hGrad.addColorStop(0.42, '#282828');
  hGrad.addColorStop(0.78, '#F2F2F2');
  hGrad.addColorStop(1.00, '#363636');
  hCtx.fillStyle = hGrad;
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, width, height);

  // Subtle lengthwise wood & gilt grain
  const aImg = aCtx.getImageData(0, 0, width, height);
  const ad = aImg.data;
  for (let y = 0; y < height; y++) {
    const streak = Math.sin(y * 0.45) * 3.5 + (hash2(0, y) - 0.5) * 5.0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const fiber = Math.sin(x * 0.04 + y * 0.35) * 3.5 + streak;
      ad[idx] = Math.min(255, Math.max(59, ad[idx] + fiber));
      ad[idx + 1] = Math.min(255, Math.max(39, ad[idx + 1] + fiber * 0.8));
      ad[idx + 2] = Math.min(255, Math.max(22, ad[idx + 2] + fiber * 0.6));
    }
  }
  aCtx.putImageData(aImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.8, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(2.5, 1);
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
 * Floor Maps (#845B38 base, #5C3A24 edges).
 */
export function createPolishedParquetMaps(): ArchitecturalPBRSet {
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

  const aImg = aCtx.createImageData(size, size);
  const hImg = hCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);

  const ad = aImg.data;
  const hd = hImg.data;
  const rd = rImg.data;

  const plankW = 64;
  const plankL = 256;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const col = Math.floor(x / plankW);
      const lx = x % plankW;
      const stagger = (col % 2) * 128;
      const sy = (y + stagger) % size;
      const row = Math.floor(sy / plankL);
      const ly = sy % plankL;

      const plankId = col * 23 + row * 11;
      const tone = (hash2(plankId, 3.7) - 0.5) * 0.07;
      const grain =
        Math.sin((lx * 0.72 + Math.sin(ly * 0.05 + plankId) * 1.6) * 1.3) * 0.025 +
        (hash2(Math.floor(lx), Math.floor(ly * 0.5)) - 0.5) * 0.02;

      const isSeam = lx === 0 || ly === 0;
      const seam = isSeam ? 0.88 : 1.0;
      const mult = (1.0 + tone + grain) * seam;

      // Exact floor base #845B38 = rgb(132, 91, 56)
      const idx = (y * size + x) * 4;
      ad[idx] = Math.round(Math.min(255, Math.max(59, 132 * mult)));
      ad[idx + 1] = Math.round(Math.min(255, Math.max(39, 91 * mult)));
      ad[idx + 2] = Math.round(Math.min(255, Math.max(22, 56 * mult)));
      ad[idx + 3] = 255;

      const hVal = isSeam ? 108 : Math.round(132 + grain * 200);
      hd[idx] = hVal;
      hd[idx + 1] = hVal;
      hd[idx + 2] = hVal;
      hd[idx + 3] = 255;

      const rVal = isSeam ? 168 : Math.round(96 + tone * 120);
      rd[idx] = rVal;
      rd[idx + 1] = rVal;
      rd[idx + 2] = rVal;
      rd[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.0, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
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

export const createDamaskPlasterMaps = createWallPlasterMaps;
export const createWarmLimestoneMaps = createPillarStoneMaps;