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

function buildNormalFromHeight(heightCanvas: HTMLCanvasElement, strength = 1.15): HTMLCanvasElement {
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
    const cx = (x + w) % w;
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

/** Delicate Rococo C-scroll & acanthus corner ornament */
function drawRococoCornerScroll(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  flipX: number,
  flipY: number,
  strokeStyle: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(flipX, flipY);
  ctx.strokeStyle = strokeStyle;
  ctx.lineCap = 'round';

  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(18, -2, 28, 10, 18, 22);
  ctx.bezierCurveTo(11, 30, 2, 22, 9, 15);
  ctx.stroke();

  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-2, 18, 10, 28, 22, 18);
  ctx.stroke();

  ctx.restore();
}

/**
 * Generates serene cream-parchment lime plaster with subtle movement-specific relief:
 * - Room 0 (Dutch Golden Age & Baroque): Coffered classical frieze + deep walnut dado
 * - Room 1 (French Rococo): Luminous ivory Salon boiserie + Rococo C-scroll corner flourishes
 * - Room 2 (Classical Portraiture & Architecture): Crisp dentil frieze & architectural paneling
 */
export function createGalleryWallMaps(roomIndex: number): ArchitecturalPBRSet {
  const width = 1024;
  const height = 1024;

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

  // 1. Warm Cream-Parchment Lime Plaster Base
  const topTone = roomIndex === 1 ? '#F4ECE0' : roomIndex === 2 ? '#EFE6D6' : '#EDE0CA';
  const midTone = roomIndex === 1 ? '#ECE1D0' : roomIndex === 2 ? '#E6DAC4' : '#E3D3B8';
  const lowTone = roomIndex === 1 ? '#DFD1BC' : roomIndex === 2 ? '#D9C9AE' : '#D4C0A0';

  const baseGrad = aCtx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, topTone);
  baseGrad.addColorStop(0.58, midTone);
  baseGrad.addColorStop(1, lowTone);
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, width, height);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#E2E2E2';
  rCtx.fillRect(0, 0, width, height);

  // 2. Whisper-quiet hand-troweled plaster patina
  for (let i = 0; i < 42; i++) {
    const x = hash2(i, 1.7 + roomIndex) * width;
    const y = hash2(i, 4.3 + roomIndex) * height;
    const rad = 95 + hash2(i, 8.1) * 140;
    const g = aCtx.createRadialGradient(x, y, 8, x, y, rad);
    g.addColorStop(
      0,
      i % 2 === 0 ? 'rgba(255, 251, 242, 0.14)' : 'rgba(164, 140, 108, 0.08)'
    );
    g.addColorStop(1, 'rgba(235, 222, 200, 0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(0, 0, width, height);
  }

  // 3. Upper Architectural Frieze Band (y: 38..98)
  const friezeTop = 38;
  const friezeBottom = 98;
  aCtx.fillStyle = roomIndex === 0 ? 'rgba(84, 64, 44, 0.10)' : 'rgba(154, 134, 104, 0.10)';
  aCtx.fillRect(0, friezeTop, width, friezeBottom - friezeTop);

  for (const ry of [friezeTop, friezeTop + 8, friezeBottom - 8, friezeBottom]) {
    aCtx.strokeStyle = 'rgba(88, 68, 46, 0.24)';
    aCtx.lineWidth = 1.4;
    aCtx.beginPath();
    aCtx.moveTo(0, ry);
    aCtx.lineTo(width, ry);
    aCtx.stroke();

    hCtx.strokeStyle = '#A4A4A4';
    hCtx.lineWidth = 2;
    hCtx.beginPath();
    hCtx.moveTo(0, ry);
    hCtx.lineTo(width, ry);
    hCtx.stroke();
  }

  if (roomIndex === 0) {
    // Baroque / Dutch Golden Age: Coffered architectural frieze cassettes & rosettes
    const step = 64;
    for (let x = 0; x < width; x += step) {
      aCtx.strokeStyle = 'rgba(82, 62, 42, 0.22)';
      aCtx.lineWidth = 1.3;
      aCtx.strokeRect(x + 8, friezeTop + 13, step - 16, friezeBottom - friezeTop - 26);

      hCtx.strokeStyle = '#A8A8A8';
      hCtx.lineWidth = 2;
      hCtx.strokeRect(x + 8, friezeTop + 13, step - 16, friezeBottom - friezeTop - 26);

      aCtx.fillStyle = 'rgba(255, 248, 234, 0.28)';
      aCtx.beginPath();
      aCtx.arc(x + step * 0.5, (friezeTop + friezeBottom) * 0.5, 5, 0, Math.PI * 2);
      aCtx.fill();
    }
  } else if (roomIndex === 1) {
    // French Rococo: Flowing acanthus & C-scroll frieze rhythm
    const step = 96;
    for (let x = step * 0.5; x < width; x += step) {
      const cy = (friezeTop + friezeBottom) * 0.5;
      drawRococoCornerScroll(aCtx, x - 18, cy - 10, 1, 1, 'rgba(138, 114, 78, 0.24)');
      drawRococoCornerScroll(aCtx, x + 18, cy - 10, -1, 1, 'rgba(138, 114, 78, 0.24)');
      drawRococoCornerScroll(hCtx, x - 18, cy - 10, 1, 1, '#A8A8A8');
      drawRococoCornerScroll(hCtx, x + 18, cy - 10, -1, 1, '#A8A8A8');
    }
  } else {
    // Classical Architecture: Crisp dentil frieze rhythm
    const step = 28;
    for (let x = 4; x < width; x += step) {
      aCtx.fillStyle = 'rgba(255, 250, 240, 0.32)';
      aCtx.fillRect(x, friezeTop + 14, 14, 28);
      aCtx.strokeStyle = 'rgba(98, 82, 60, 0.20)';
      aCtx.lineWidth = 1;
      aCtx.strokeRect(x, friezeTop + 14, 14, 28);

      hCtx.fillStyle = '#AEAEAE';
      hCtx.fillRect(x, friezeTop + 14, 14, 28);
    }
  }

  // 4. Main Exhibition Wall Boiserie / Architectural Panel Framing
  const panelCols = 2;
  const panelW = width / panelCols;
  const panelTop = 136;
  const panelBottom = height - 138;

  for (let c = 0; c < panelCols; c++) {
    const px = c * panelW;
    const x0 = px + 26;
    const y0 = panelTop;
    const w0 = panelW - 52;
    const h0 = panelBottom - panelTop;

    aCtx.strokeStyle = roomIndex === 0 ? 'rgba(84, 64, 44, 0.18)' : 'rgba(134, 114, 86, 0.16)';
    aCtx.lineWidth = 1.4;
    aCtx.strokeRect(x0, y0, w0, h0);

    aCtx.strokeStyle = 'rgba(255, 251, 242, 0.36)';
    aCtx.lineWidth = 1.1;
    aCtx.strokeRect(x0 + 4, y0 + 4, w0 - 8, h0 - 8);

    hCtx.strokeStyle = '#9A9A9A';
    hCtx.lineWidth = 1.8;
    hCtx.strokeRect(x0, y0, w0, h0);

    if (roomIndex === 1) {
      drawRococoCornerScroll(aCtx, x0 + 8, y0 + 8, 1, 1, 'rgba(142, 118, 82, 0.22)');
      drawRococoCornerScroll(aCtx, x0 + w0 - 8, y0 + 8, -1, 1, 'rgba(142, 118, 82, 0.22)');
      drawRococoCornerScroll(aCtx, x0 + 8, y0 + h0 - 8, 1, -1, 'rgba(142, 118, 82, 0.22)');
      drawRococoCornerScroll(aCtx, x0 + w0 - 8, y0 + h0 - 8, -1, -1, 'rgba(142, 118, 82, 0.22)');
    }
  }

  // 5. Lower Wainscoting Dado Rail & Molded Panels
  const dadoTop = height - 116;
  const dadoBottom = height - 18;

  if (roomIndex === 0) {
    aCtx.fillStyle = 'rgba(66, 48, 32, 0.22)';
    aCtx.fillRect(0, dadoTop, width, dadoBottom - dadoTop);
  }

  aCtx.strokeStyle = 'rgba(78, 58, 38, 0.28)';
  aCtx.lineWidth = 2;
  aCtx.beginPath();
  aCtx.moveTo(0, dadoTop);
  aCtx.lineTo(width, dadoTop);
  aCtx.stroke();

  const dadoStep = 128;
  for (let x = 0; x < width; x += dadoStep) {
    aCtx.strokeStyle = 'rgba(84, 64, 44, 0.24)';
    aCtx.lineWidth = 1.4;
    aCtx.strokeRect(x + 14, dadoTop + 10, dadoStep - 28, dadoBottom - dadoTop - 20);

    aCtx.strokeStyle = 'rgba(255, 250, 240, 0.30)';
    aCtx.lineWidth = 1;
    aCtx.strokeRect(x + 18, dadoTop + 14, dadoStep - 36, dadoBottom - dadoTop - 28);

    hCtx.strokeStyle = '#9E9E9E';
    hCtx.lineWidth = 2;
    hCtx.strokeRect(x + 14, dadoTop + 10, dadoStep - 28, dadoBottom - dadoTop - 20);
  }

  // 6. Fine archival cotton-plaster micro-grain
  const imgData = aCtx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const delta = (n - 0.5) * 6;
    d[i] = Math.min(255, Math.max(0, d[i] + delta));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + delta));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + delta));
  }
  aCtx.putImageData(imgData, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.15);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.repeat.set(3.2, 1);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.repeat.set(3.2, 1);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.repeat.set(3.2, 1);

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
 * Clean, fine-grained honed architectural limestone.
 */
export function createLimestoneMaps(): ArchitecturalPBRSet {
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

  aCtx.fillStyle = '#E5DAC6';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = hash2(i, 3.1) * size;
    const y = hash2(i, 7.9) * size;
    const len = 24 + hash2(i, 5.2) * 68;
    aCtx.strokeStyle =
      i % 2 === 0 ? 'rgba(255, 251, 242, 0.14)' : 'rgba(138, 118, 92, 0.10)';
    aCtx.lineWidth = 1;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x, y + len);
    aCtx.stroke();
  }

  const imgData = aCtx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.sin(i * 19.31) * 43758.5453) % 1;
    const delta = (n - 0.5) * 6;
    d[i] = Math.min(255, Math.max(0, d[i] + delta));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + delta));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + delta));
  }
  aCtx.putImageData(imgData, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.8);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.RepeatWrapping;
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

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

export const createTravertineStoneMaps = createLimestoneMaps;