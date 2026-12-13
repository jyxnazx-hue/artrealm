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
  strength = 1.2,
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
 * Isotropic 1:1 Fine Mineral Lime-Plaster PBR Maps (zero horizontal striping).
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

  aCtx.fillStyle = '#E2D6C3';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#D6D6D6';
  rCtx.fillRect(0, 0, size, size);

  // Isotropic circular soft mineral clouding (1:1 aspect ratio so no directional streaks form)
  for (let i = 0; i < 260; i++) {
    const cx = hash2(i, 1.3) * size;
    const cy = hash2(i, 4.7) * size;
    const rad = 24 + hash2(i, 8.1) * 44;
    const warm = i % 2 === 0;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (cx + ox < -rad || cx + ox > size + rad || cy + oy < -rad || cy + oy > size + rad) {
          continue;
        }

        const ag = aCtx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, rad);
        ag.addColorStop(
          0,
          warm ? 'rgba(242, 233, 217, 0.14)' : 'rgba(208, 194, 171, 0.12)'
        );
        ag.addColorStop(1, 'rgba(226, 214, 195, 0)');
        aCtx.fillStyle = ag;
        aCtx.beginPath();
        aCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        aCtx.fill();

        const hg = hCtx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, rad);
        hg.addColorStop(0, warm ? 'rgba(142,142,142,0.22)' : 'rgba(114,114,114,0.22)');
        hg.addColorStop(1, 'rgba(128,128,128,0)');
        hCtx.fillStyle = hg;
        hCtx.beginPath();
        hCtx.arc(cx + ox, cy + oy, rad, 0, Math.PI * 2);
        hCtx.fill();
      }
    }
  }

  // Fine isotropic mineral lime grain (1-2px)
  const hImg = hCtx.getImageData(0, 0, size, size);
  const hd = hImg.data;
  const aImg = aCtx.getImageData(0, 0, size, size);
  const ad = aImg.data;
  const rImg = rCtx.getImageData(0, 0, size, size);
  const rd = rImg.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const g = (hash2(x % 256, y % 256) - 0.5) * 14;
      const hv = Math.min(255, Math.max(0, hd[idx] + g * 1.2));
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;

      ad[idx] = Math.min(255, Math.max(0, ad[idx] + g * 0.35));
      ad[idx + 1] = Math.min(255, Math.max(0, ad[idx + 1] + g * 0.33));
      ad[idx + 2] = Math.min(255, Math.max(0, ad[idx + 2] + g * 0.30));

      const rv = Math.min(255, Math.max(160, rd[idx] - g * 0.8));
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
    }
  }
  hCtx.putImageData(hImg, 0, 0);
  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.9, true);

  // 18x6 repeat matches ~31m x 4.12m wall aspect ratio (~1.7m square tiles, zero horizontal stretch)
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
 * Warm Cream-Travertine & Carved Limestone PBR Maps for Fluted Columns & Archways.
 */
export function createPillarStoneMaps(): ArchitecturalPBRSet {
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

  aCtx.fillStyle = '#DFD2BC';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#B8B8B8';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = hash2(i, 2.3) * size;
    const y = hash2(i, 6.7) * size;
    const len = 14 + hash2(i, 9.1) * 54;
    const hgt = 1 + hash2(i, 12.4) * 2.2;
    const light = i % 2 === 0;

    aCtx.fillStyle = light
      ? 'rgba(252, 245, 232, 0.28)'
      : 'rgba(154, 132, 102, 0.20)';
    aCtx.fillRect(x, y, len, hgt);

    hCtx.fillStyle = light ? 'rgba(148,148,148,0.36)' : 'rgba(108,108,108,0.36)';
    hCtx.fillRect(x, y, len, hgt);
  }

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.25, true);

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
 * Lighter Luminous Honey-Gold & Warm Oak-Gilt Museum Frame Maps.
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

  // Lighter honey-gold & warm bronze profile
  const profileGrad = aCtx.createLinearGradient(0, 0, 0, height);
  profileGrad.addColorStop(0.00, '#5E3D1C');
  profileGrad.addColorStop(0.06, '#F4D492');
  profileGrad.addColorStop(0.12, '#9A6E38');
  profileGrad.addColorStop(0.19, '#EECA82');
  profileGrad.addColorStop(0.26, '#8A602E');
  profileGrad.addColorStop(0.38, '#DFB468');
  profileGrad.addColorStop(0.56, '#F6DA9C');
  profileGrad.addColorStop(0.76, '#CFA054');
  profileGrad.addColorStop(0.87, '#845B2A');
  profileGrad.addColorStop(0.94, '#E8C278');
  profileGrad.addColorStop(1.00, '#6A4622');
  aCtx.fillStyle = profileGrad;
  aCtx.fillRect(0, 0, width, height);

  const heightGrad = hCtx.createLinearGradient(0, 0, 0, height);
  heightGrad.addColorStop(0.00, '#222222');
  heightGrad.addColorStop(0.06, '#D8D8D8');
  heightGrad.addColorStop(0.12, '#4A4A4A');
  heightGrad.addColorStop(0.19, '#E2E2E2');
  heightGrad.addColorStop(0.26, '#404040');
  heightGrad.addColorStop(0.56, '#F4F4F4');
  heightGrad.addColorStop(0.87, '#4C4C4C');
  heightGrad.addColorStop(0.94, '#D6D6D6');
  heightGrad.addColorStop(1.00, '#222222');
  hCtx.fillStyle = heightGrad;
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#4E4E4E';
  rCtx.fillRect(0, 0, width, height);

  const aImg = aCtx.getImageData(0, 0, width, height);
  const ad = aImg.data;
  const hImg = hCtx.getImageData(0, 0, width, height);
  const hd = hImg.data;
  const rImg = rCtx.getImageData(0, 0, width, height);
  const rd = rImg.data;

  for (let y = 0; y < height; y++) {
    const rowStreak =
      Math.sin(y * 0.42) * 0.4 +
      Math.sin(y * 1.15 + 1.3) * 0.3 +
      (hash2(0, y) - 0.5) * 0.7;

    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const fiber =
        Math.sin(x * 0.045 + y * 0.38) * 5.0 +
        rowStreak * 6.5 +
        (hash2(x % 256, y % 256) - 0.5) * 4.5;

      ad[idx] = Math.min(255, Math.max(0, ad[idx] + fiber));
      ad[idx + 1] = Math.min(255, Math.max(0, ad[idx + 1] + fiber * 0.85));
      ad[idx + 2] = Math.min(255, Math.max(0, ad[idx + 2] + fiber * 0.65));

      const hv = Math.min(255, Math.max(0, hd[idx] + fiber * 1.2));
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;

      const rv = Math.min(255, Math.max(38, rd[idx] - fiber * 1.0));
      rd[idx] = rv;
      rd[idx + 1] = rv;
      rd[idx + 2] = rv;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 2.0, true);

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
 * Warm Honey-Walnut Parquet Floor PBR Maps (#845B38).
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
      const tone = (hash2(plankId, 3.7) - 0.5) * 0.09;
      const grain =
        Math.sin((lx * 0.72 + Math.sin(ly * 0.05 + plankId) * 1.6) * 1.3) * 0.035 +
        (hash2(Math.floor(lx), Math.floor(ly * 0.5)) - 0.5) * 0.025;

      const isSeam = lx === 0 || ly === 0;
      const seam = isSeam ? 0.84 : 1.0;
      const mult = (1.0 + tone + grain) * seam;

      const idx = (y * size + x) * 4;
      ad[idx] = Math.round(Math.min(255, Math.max(32, 132 * mult)));
      ad[idx + 1] = Math.round(Math.min(255, Math.max(24, 91 * mult)));
      ad[idx + 2] = Math.round(Math.min(255, Math.max(16, 56 * mult)));
      ad[idx + 3] = 255;

      const hVal = isSeam ? 104 : Math.round(132 + grain * 220);
      hd[idx] = hVal;
      hd[idx + 1] = hVal;
      hd[idx + 2] = hVal;
      hd[idx + 3] = 255;

      const rVal = isSeam ? 168 : Math.round(84 + tone * 130);
      rd[idx] = rVal;
      rd[idx + 1] = rVal;
      rd[idx + 2] = rVal;
      rd[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.15, true);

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