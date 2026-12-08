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
  strength = 1.4,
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

/** Classical guilloche interlaced ribbon motif (inspired by image_758d19.jpg) */
function drawGuillocheBand(
  aCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  width: number,
  cy: number
) {
  const step = 48;
  for (let x = 0; x < width; x += step) {
    // Interlaced S-wave strands
    for (const phase of [0, Math.PI * 0.5]) {
      aCtx.strokeStyle = phase === 0 ? 'rgba(132, 108, 74, 0.34)' : 'rgba(255, 250, 238, 0.52)';
      aCtx.lineWidth = 2.2;
      aCtx.beginPath();
      for (let dx = 0; dx <= step; dx += 4) {
        const py = cy + Math.sin(((x + dx) / step) * Math.PI * 2 + phase) * 9;
        if (dx === 0) aCtx.moveTo(x + dx, py);
        else aCtx.lineTo(x + dx, py);
      }
      aCtx.stroke();

      hCtx.strokeStyle = phase === 0 ? '#B6B6B6' : '#CECECE';
      hCtx.lineWidth = 2.8;
      hCtx.beginPath();
      for (let dx = 0; dx <= step; dx += 4) {
        const py = cy + Math.sin(((x + dx) / step) * Math.PI * 2 + phase) * 9;
        if (dx === 0) hCtx.moveTo(x + dx, py);
        else hCtx.lineTo(x + dx, py);
      }
      hCtx.stroke();
    }

    // Central rosette button inside each guilloche eye
    aCtx.fillStyle = 'rgba(255, 250, 238, 0.48)';
    aCtx.beginPath();
    aCtx.arc(x + step * 0.5, cy, 3.2, 0, Math.PI * 2);
    aCtx.fill();

    hCtx.fillStyle = '#D8D8D8';
    hCtx.beginPath();
    hCtx.arc(x + step * 0.5, cy, 3.2, 0, Math.PI * 2);
    hCtx.fill();
  }
}

/** Egg-and-dart molding course (inspired by image_75949e.jpg) */
function drawEggAndDartBand(
  aCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  width: number,
  cy: number
) {
  const step = 24;
  for (let x = 0; x < width; x += step) {
    const cx = x + step * 0.5;
    // Carved oval egg
    aCtx.strokeStyle = 'rgba(126, 102, 68, 0.30)';
    aCtx.lineWidth = 1.4;
    aCtx.beginPath();
    aCtx.ellipse(cx, cy, 6, 8, 0, 0, Math.PI * 2);
    aCtx.stroke();

    aCtx.fillStyle = 'rgba(255, 251, 242, 0.42)';
    aCtx.beginPath();
    aCtx.ellipse(cx, cy, 4.5, 6.5, 0, 0, Math.PI * 2);
    aCtx.fill();

    hCtx.fillStyle = '#CFCFCF';
    hCtx.beginPath();
    hCtx.ellipse(cx, cy, 5, 7, 0, 0, Math.PI * 2);
    hCtx.fill();

    // Vertical dart between eggs
    aCtx.strokeStyle = 'rgba(116, 92, 60, 0.34)';
    aCtx.beginPath();
    aCtx.moveTo(x, cy - 8);
    aCtx.lineTo(x, cy + 8);
    aCtx.stroke();
  }
}

/** Delicate Rococo C-scroll & acanthus corner ornament (inspired by image_75903c.jpg & image_1b0ec1.jpg) */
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

  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(22, -2, 34, 12, 22, 26);
  ctx.bezierCurveTo(14, 35, 3, 26, 12, 17);
  ctx.stroke();

  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-2, 22, 12, 34, 26, 22);
  ctx.stroke();

  ctx.restore();
}

/** Carved Classical Wreath Medallion for lower dado wainscoting (inspired by image_758d19.jpg & image_75949e.jpg) */
function drawWreathMedallion(
  aCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
) {
  aCtx.strokeStyle = 'rgba(130, 106, 72, 0.28)';
  aCtx.lineWidth = 2.2;
  aCtx.beginPath();
  aCtx.arc(cx, cy, radius, 0, Math.PI * 2);
  aCtx.stroke();

  aCtx.strokeStyle = 'rgba(255, 250, 240, 0.48)';
  aCtx.lineWidth = 1.4;
  aCtx.beginPath();
  aCtx.arc(cx, cy, radius - 2.5, 0, Math.PI * 2);
  aCtx.stroke();

  hCtx.strokeStyle = '#BEBEBE';
  hCtx.lineWidth = 3.2;
  hCtx.beginPath();
  hCtx.arc(cx, cy, radius, 0, Math.PI * 2);
  hCtx.stroke();
}

/**
 * Generates luminous sunlit ivory-ochre stucco & classical carved relief maps:
 * - Room 0 (Dutch Golden Age & Baroque): Guilloche ribbon frieze + carved wreath wainscoting
 * - Room 1 (French Rococo): Luminous ivory Salon boiserie + gilded C-scroll corner flourishes
 * - Room 2 (Classical Portraiture & Architecture): Egg-and-dart frieze + honed travertine courses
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

  // 1. Sunlit Warm Cream-Ivory & Golden-Ochre Plaster Base
  const topTone = roomIndex === 1 ? '#FBF5EA' : roomIndex === 2 ? '#F8F0E2' : '#F6ECDA';
  const midTone = roomIndex === 1 ? '#F3E8D4' : roomIndex === 2 ? '#EFE2CB' : '#ECDEC4';
  const lowTone = roomIndex === 1 ? '#E6D6BC' : roomIndex === 2 ? '#E2D0B2' : '#DFCAA8';

  const baseGrad = aCtx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, topTone);
  baseGrad.addColorStop(0.56, midTone);
  baseGrad.addColorStop(1, lowTone);
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, width, height);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#E4E4E4';
  rCtx.fillRect(0, 0, width, height);

  // 2. Soft hand-troweled lime plaster & fresco warmth
  for (let i = 0; i < 52; i++) {
    const x = hash2(i, 1.7 + roomIndex) * width;
    const y = hash2(i, 4.3 + roomIndex) * height;
    const rad = 85 + hash2(i, 8.1) * 140;
    const g = aCtx.createRadialGradient(x, y, 8, x, y, rad);
    g.addColorStop(
      0,
      i % 2 === 0 ? 'rgba(255, 253, 246, 0.24)' : 'rgba(196, 168, 126, 0.12)'
    );
    g.addColorStop(1, 'rgba(242, 230, 208, 0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(0, 0, width, height);
  }

  // 3. Upper Carved Stucco Frieze Band (y: 34..102)
  const friezeTop = 34;
  const friezeBottom = 102;
  aCtx.fillStyle = 'rgba(198, 172, 134, 0.18)';
  aCtx.fillRect(0, friezeTop, width, friezeBottom - friezeTop);

  for (const ry of [friezeTop, friezeTop + 9, friezeBottom - 9, friezeBottom]) {
    aCtx.strokeStyle = 'rgba(128, 104, 72, 0.30)';
    aCtx.lineWidth = 1.5;
    aCtx.beginPath();
    aCtx.moveTo(0, ry);
    aCtx.lineTo(width, ry);
    aCtx.stroke();

    hCtx.strokeStyle = '#AEAEAE';
    hCtx.lineWidth = 2.4;
    hCtx.beginPath();
    hCtx.moveTo(0, ry);
    hCtx.lineTo(width, ry);
    hCtx.stroke();
  }

  const friezeMidY = (friezeTop + friezeBottom) * 0.5;
  if (roomIndex === 0) {
    drawGuillocheBand(aCtx, hCtx, width, friezeMidY);
  } else if (roomIndex === 1) {
    const step = 96;
    for (let x = step * 0.5; x < width; x += step) {
      drawRococoCornerScroll(aCtx, x - 20, friezeMidY - 12, 1, 1, 'rgba(154, 124, 78, 0.34)');
      drawRococoCornerScroll(aCtx, x + 20, friezeMidY - 12, -1, 1, 'rgba(154, 124, 78, 0.34)');
      drawRococoCornerScroll(hCtx, x - 20, friezeMidY - 12, 1, 1, '#B8B8B8');
      drawRococoCornerScroll(hCtx, x + 20, friezeMidY - 12, -1, 1, '#B8B8B8');
    }
  } else {
    drawEggAndDartBand(aCtx, hCtx, width, friezeMidY);
  }

  // 4. Main Exhibition Wall Boiserie & Carved Stucco Moldings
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

    aCtx.strokeStyle = 'rgba(134, 110, 78, 0.24)';
    aCtx.lineWidth = 1.6;
    aCtx.strokeRect(x0, y0, w0, h0);

    aCtx.strokeStyle = 'rgba(255, 253, 246, 0.55)';
    aCtx.lineWidth = 1.3;
    aCtx.strokeRect(x0 + 4, y0 + 4, w0 - 8, h0 - 8);

    hCtx.strokeStyle = '#A6A6A6';
    hCtx.lineWidth = 2.2;
    hCtx.strokeRect(x0, y0, w0, h0);

    if (roomIndex === 1) {
      drawRococoCornerScroll(aCtx, x0 + 10, y0 + 10, 1, 1, 'rgba(156, 126, 78, 0.32)');
      drawRococoCornerScroll(aCtx, x0 + w0 - 10, y0 + 10, -1, 1, 'rgba(156, 126, 78, 0.32)');
      drawRococoCornerScroll(aCtx, x0 + 10, y0 + h0 - 10, 1, -1, 'rgba(156, 126, 78, 0.32)');
      drawRococoCornerScroll(aCtx, x0 + w0 - 10, y0 + h0 - 10, -1, -1, 'rgba(156, 126, 78, 0.32)');
    }
  }

  // 5. Lower Carved Wainscoting Dado Rail & Wreath Medallion Panels
  const dadoTop = height - 118;
  const dadoBottom = height - 18;

  aCtx.fillStyle = 'rgba(188, 162, 124, 0.16)';
  aCtx.fillRect(0, dadoTop, width, dadoBottom - dadoTop);

  aCtx.strokeStyle = 'rgba(122, 98, 66, 0.32)';
  aCtx.lineWidth = 2.2;
  aCtx.beginPath();
  aCtx.moveTo(0, dadoTop);
  aCtx.lineTo(width, dadoTop);
  aCtx.stroke();

  const dadoStep = 128;
  for (let x = 0; x < width; x += dadoStep) {
    aCtx.strokeStyle = 'rgba(128, 104, 72, 0.28)';
    aCtx.lineWidth = 1.5;
    aCtx.strokeRect(x + 14, dadoTop + 10, dadoStep - 28, dadoBottom - dadoTop - 20);

    aCtx.strokeStyle = 'rgba(255, 252, 244, 0.50)';
    aCtx.lineWidth = 1.2;
    aCtx.strokeRect(x + 18, dadoTop + 14, dadoStep - 36, dadoBottom - dadoTop - 28);

    hCtx.strokeStyle = '#A8A8A8';
    hCtx.lineWidth = 2.4;
    hCtx.strokeRect(x + 14, dadoTop + 10, dadoStep - 28, dadoBottom - dadoTop - 20);

    drawWreathMedallion(
      aCtx,
      hCtx,
      x + dadoStep * 0.5,
      (dadoTop + dadoBottom) * 0.5,
      20
    );
  }

  // 6. Fine mineral plaster micro-grain
  const imgData = aCtx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const delta = (n - 0.5) * 7;
    d[i] = Math.min(255, Math.max(0, d[i] + delta));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + delta));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + delta));
  }
  aCtx.putImageData(imgData, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.5, true);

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
 * Luminous warm travertine & chalk-ivory limestone for classical pilasters & archways.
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

  aCtx.fillStyle = '#F2E8D5';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, size, size);

  // Subtle horizontal travertine mineral strata (inspired by image_1b12c5.jpg)
  for (let i = 0; i < 140; i++) {
    const x = hash2(i, 3.1) * size;
    const y = hash2(i, 7.9) * size;
    const len = 28 + hash2(i, 5.2) * 76;
    aCtx.strokeStyle =
      i % 2 === 0 ? 'rgba(255, 253, 246, 0.24)' : 'rgba(176, 152, 118, 0.14)';
    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y);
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

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.9, true);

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

/**
 * Patinated Antique-Gold Carved Museum Frame maps.
 */
export function createOrnateFrameMaps(): ArchitecturalPBRSet {
  const width = 512;
  const height = 128;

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

  const metalGrad = aCtx.createLinearGradient(0, 0, 0, height);
  metalGrad.addColorStop(0.0, '#4E3B1E');
  metalGrad.addColorStop(0.14, '#C4A262');
  metalGrad.addColorStop(0.28, '#6B522B');
  metalGrad.addColorStop(0.50, '#D2B372');
  metalGrad.addColorStop(0.72, '#6A512A');
  metalGrad.addColorStop(0.86, '#DFC384');
  metalGrad.addColorStop(1.0, '#4A371C');
  aCtx.fillStyle = metalGrad;
  aCtx.fillRect(0, 0, width, height);

  const hGrad = hCtx.createLinearGradient(0, 0, 0, height);
  hGrad.addColorStop(0.0, '#303030');
  hGrad.addColorStop(0.14, '#D0D0D0');
  hGrad.addColorStop(0.28, '#555555');
  hGrad.addColorStop(0.50, '#C0C0C0');
  hGrad.addColorStop(0.72, '#505050');
  hGrad.addColorStop(0.86, '#E2E2E2');
  hGrad.addColorStop(1.0, '#282828');
  hCtx.fillStyle = hGrad;
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#626262';
  rCtx.fillRect(0, 0, width, height);

  const repeatUnit = 64;
  for (let x = 0; x < width; x += repeatUnit) {
    const cx = x + repeatUnit * 0.5;
    const cy = height * 0.5;

    aCtx.strokeStyle = 'rgba(46, 33, 15, 0.72)';
    aCtx.lineWidth = 4.5;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(x + 4, cy + 16);
    aCtx.bezierCurveTo(x + 18, cy - 22, x + 46, cy + 22, x + 60, cy - 16);
    aCtx.stroke();

    aCtx.strokeStyle = '#E5CA8C';
    aCtx.lineWidth = 2.6;
    aCtx.beginPath();
    aCtx.moveTo(x + 4, cy + 14);
    aCtx.bezierCurveTo(x + 18, cy - 24, x + 46, cy + 20, x + 60, cy - 18);
    aCtx.stroke();

    hCtx.strokeStyle = '#F2F2F2';
    hCtx.lineWidth = 4.2;
    hCtx.lineCap = 'round';
    hCtx.beginPath();
    hCtx.moveTo(x + 4, cy + 14);
    hCtx.bezierCurveTo(x + 18, cy - 24, x + 46, cy + 20, x + 60, cy - 18);
    hCtx.stroke();

    for (const dir of [-1, 1]) {
      aCtx.strokeStyle = '#D6B774';
      aCtx.lineWidth = 2;
      aCtx.beginPath();
      aCtx.arc(cx + dir * 13, cy + dir * 4, 8, 0, Math.PI * 1.45);
      aCtx.stroke();

      hCtx.strokeStyle = '#E4E4E4';
      hCtx.lineWidth = 3;
      hCtx.beginPath();
      hCtx.arc(cx + dir * 13, cy + dir * 4, 8, 0, Math.PI * 1.45);
      hCtx.stroke();
    }
  }

  for (let bx = 6; bx < width; bx += 12) {
    aCtx.fillStyle = '#EAD092';
    aCtx.beginPath();
    aCtx.arc(bx, 108, 3.2, 0, Math.PI * 2);
    aCtx.fill();

    hCtx.fillStyle = '#FFFFFF';
    hCtx.beginPath();
    hCtx.arc(bx, 108, 3.2, 0, Math.PI * 2);
    hCtx.fill();
  }

  const imgData = aCtx.getImageData(0, 0, width, height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.sin(i * 15.73) * 43758.5453) % 1;
    const delta = (n - 0.5) * 14;
    d[i] = Math.min(255, Math.max(0, d[i] + delta));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + delta));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + delta));
  }
  aCtx.putImageData(imgData, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 2.6, true);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.repeat.set(3, 1);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.repeat.set(3, 1);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.repeat.set(3, 1);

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