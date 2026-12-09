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

/** Tone-on-tone carved stone acanthus scroll relief for the upper frieze (image_dfd024.jpg) */
function drawStoneFriezeScroll(
  aCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  span: number
) {
  for (const dir of [-1, 1]) {
    // Shadow pass
    aCtx.save();
    aCtx.translate(cx + 1.5 * dir, cy + 2);
    aCtx.scale(dir, 1);
    aCtx.strokeStyle = 'rgba(116, 98, 74, 0.34)';
    aCtx.lineWidth = 3.2;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(6, 0);
    aCtx.bezierCurveTo(span * 0.25, -14, span * 0.55, 14, span * 0.88, -5);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.arc(span * 0.36, 2, 7.5, 0, Math.PI * 1.45);
    aCtx.stroke();
    aCtx.restore();

    // Stone highlight pass
    aCtx.save();
    aCtx.translate(cx, cy);
    aCtx.scale(dir, 1);
    aCtx.strokeStyle = 'rgba(255, 251, 243, 0.62)';
    aCtx.lineWidth = 2.0;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(6, 0);
    aCtx.bezierCurveTo(span * 0.25, -14, span * 0.55, 14, span * 0.88, -5);
    aCtx.stroke();
    aCtx.beginPath();
    aCtx.arc(span * 0.36, 2, 7.5, 0, Math.PI * 1.45);
    aCtx.stroke();
    aCtx.restore();

    // Normal map height pass
    hCtx.save();
    hCtx.translate(cx, cy);
    hCtx.scale(dir, 1);
    hCtx.strokeStyle = '#D6D6D6';
    hCtx.lineWidth = 3.4;
    hCtx.lineCap = 'round';
    hCtx.beginPath();
    hCtx.moveTo(6, 0);
    hCtx.bezierCurveTo(span * 0.25, -14, span * 0.55, 14, span * 0.88, -5);
    hCtx.stroke();
    hCtx.restore();
  }

  // Central burnished antique-gold cartouche medallion (matching gold crests in image_dfd024.jpg)
  aCtx.fillStyle = '#C9A45A';
  aCtx.beginPath();
  aCtx.ellipse(cx, cy, 8, 11, 0, 0, Math.PI * 2);
  aCtx.fill();

  aCtx.strokeStyle = '#F5DC9B';
  aCtx.lineWidth = 1.2;
  aCtx.beginPath();
  aCtx.ellipse(cx - 0.5, cy - 0.5, 6, 9, 0, 0, Math.PI * 2);
  aCtx.stroke();

  hCtx.fillStyle = '#E6E6E6';
  hCtx.beginPath();
  hCtx.ellipse(cx, cy, 8, 11, 0, 0, Math.PI * 2);
  hCtx.fill();
}

/** Paints a veined cream-and-rose-sienna marble inset panel for the lower dado (image_dfd024.jpg) */
function drawMarbleDadoPanel(
  aCtx: CanvasRenderingContext2D,
  hCtx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number
) {
  // Outer carved limestone molding frame
  aCtx.fillStyle = '#EAE0CE';
  aCtx.fillRect(x, y, w, h);

  aCtx.strokeStyle = 'rgba(116, 96, 72, 0.38)';
  aCtx.lineWidth = 1.6;
  aCtx.strokeRect(x, y, w, h);

  aCtx.strokeStyle = 'rgba(255, 252, 245, 0.65)';
  aCtx.lineWidth = 1.2;
  aCtx.strokeRect(x + 2, y + 2, w - 4, h - 4);

  // Inner rose-sienna & cream veined marble slab
  const pad = 10;
  const ix = x + pad;
  const iy = y + pad;
  const iw = Math.max(8, w - pad * 2);
  const ih = Math.max(8, h - pad * 2);

  const marbleGrad = aCtx.createLinearGradient(ix, iy, ix + iw, iy + ih);
  marbleGrad.addColorStop(0, '#DFC4A6');
  marbleGrad.addColorStop(0.5, '#D7B796');
  marbleGrad.addColorStop(1, '#CFA986');
  aCtx.fillStyle = marbleGrad;
  aCtx.fillRect(ix, iy, iw, ih);

  aCtx.save();
  aCtx.beginPath();
  aCtx.rect(ix, iy, iw, ih);
  aCtx.clip();

  // Organic sienna & ivory marble clouding + veins
  for (let i = 0; i < 12; i++) {
    const mx = ix + hash2(seed + i, 2.3) * iw;
    const my = iy + hash2(seed + i, 6.7) * ih;
    const mr = 14 + hash2(seed + i, 9.1) * 32;
    const mg = aCtx.createRadialGradient(mx, my, 2, mx, my, mr);
    mg.addColorStop(
      0,
      i % 2 === 0 ? 'rgba(255, 246, 234, 0.36)' : 'rgba(166, 114, 78, 0.22)'
    );
    mg.addColorStop(1, 'rgba(218, 186, 152, 0)');
    aCtx.fillStyle = mg;
    aCtx.fillRect(ix, iy, iw, ih);
  }

  aCtx.strokeStyle = 'rgba(154, 102, 68, 0.28)';
  aCtx.lineWidth = 1.3;
  aCtx.beginPath();
  aCtx.moveTo(ix + 4, iy + ih - 4);
  aCtx.bezierCurveTo(
    ix + iw * 0.35,
    iy + ih * 0.35,
    ix + iw * 0.65,
    iy + ih * 0.65,
    ix + iw - 4,
    iy + 4
  );
  aCtx.stroke();
  aCtx.restore();

  // Inner marble bevel shadow
  aCtx.strokeStyle = 'rgba(108, 86, 62, 0.42)';
  aCtx.lineWidth = 1.4;
  aCtx.strokeRect(ix, iy, iw, ih);

  hCtx.strokeStyle = '#AEAEAE';
  hCtx.lineWidth = 2.4;
  hCtx.strokeRect(x, y, w, h);
  hCtx.strokeStyle = '#707070';
  hCtx.lineWidth = 1.8;
  hCtx.strokeRect(ix, iy, iw, ih);
}

/**
 * Generates the exact classical gallery wall from image_dfd024.jpg:
 * - Upper carved stone dentil & scroll entablature with subtle gold crests
 * - Uninterrupted, luminous mottled cream-parchment Venetian plaster field
 * - Lower 3-bay rose-sienna veined marble wainscoting dado
 */
export function createGalleryWallMaps(roomIndex = 0): ArchitecturalPBRSet {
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

  // 1. Base Luminous Cream-Parchment Venetian Plaster (#F2E8D6 -> #E5D6BE)
  const plasterGrad = aCtx.createLinearGradient(0, 100, 0, height - 135);
  plasterGrad.addColorStop(0, '#F3EAD8');
  plasterGrad.addColorStop(0.45, '#ECE0CA');
  plasterGrad.addColorStop(1, '#E2D2B8');
  aCtx.fillStyle = plasterGrad;
  aCtx.fillRect(0, 0, width, height);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#E4E4E4';
  rCtx.fillRect(0, 0, width, height);

  // 2. Multi-Scale Hand-Troweled Venetian Lime Plaster Mottling (image_dfd024.jpg)
  for (let i = 0; i < 220; i++) {
    const x = hash2(i, 1.7 + roomIndex * 3) * width;
    const y = 95 + hash2(i, 4.9 + roomIndex * 3) * (height - 220);
    const rad = 28 + hash2(i, 8.3) * 135;
    const isLight = i % 3 !== 0;
    const g = aCtx.createRadialGradient(x, y, 3, x, y, rad);
    g.addColorStop(
      0,
      isLight ? 'rgba(255, 252, 244, 0.22)' : 'rgba(182, 158, 124, 0.13)'
    );
    g.addColorStop(1, 'rgba(235, 224, 204, 0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(0, 95, width, height - 220);

    const hg = hCtx.createRadialGradient(x, y, 3, x, y, rad);
    hg.addColorStop(0, isLight ? 'rgba(136, 136, 136, 0.24)' : 'rgba(118, 118, 118, 0.24)');
    hg.addColorStop(1, 'rgba(128, 128, 128, 0)');
    hCtx.fillStyle = hg;
    hCtx.fillRect(0, 95, width, height - 220);
  }

  // 3. Upper Carved Stone Entablature, Dentils & Scroll Frieze (y: 0..108, matching image_dfd024.jpg)
  const friezeTop = 16;
  const friezeBottom = 104;

  const entablatureGrad = aCtx.createLinearGradient(0, 0, 0, friezeBottom);
  entablatureGrad.addColorStop(0, '#EFE6D5');
  entablatureGrad.addColorStop(0.35, '#DFD2BC');
  entablatureGrad.addColorStop(0.85, '#D7C8B0');
  entablatureGrad.addColorStop(1, '#CBB99E');
  aCtx.fillStyle = entablatureGrad;
  aCtx.fillRect(0, 0, width, friezeBottom);

  // Horizontal stepped architrave & cornice moldings
  for (const [ry, lw, col] of [
    [friezeTop, 2.0, 'rgba(116, 94, 68, 0.36)'] as const,
    [friezeTop + 16, 1.8, 'rgba(116, 94, 68, 0.32)'] as const,
    [friezeBottom - 14, 1.8, 'rgba(116, 94, 68, 0.34)'] as const,
    [friezeBottom, 2.4, 'rgba(104, 82, 56, 0.44)'] as const,
  ]) {
    aCtx.strokeStyle = col;
    aCtx.lineWidth = lw;
    aCtx.beginPath();
    aCtx.moveTo(0, ry);
    aCtx.lineTo(width, ry);
    aCtx.stroke();

    hCtx.strokeStyle = '#B8B8B8';
    hCtx.lineWidth = lw + 1;
    hCtx.beginPath();
    hCtx.moveTo(0, ry);
    hCtx.lineTo(width, ry);
    hCtx.stroke();
  }

  // Crisp dentil blocks along upper cornice
  for (let dx = 4; dx < width; dx += 20) {
    aCtx.fillStyle = '#F8F1E4';
    aCtx.fillRect(dx, friezeTop + 3, 11, 10);
    aCtx.strokeStyle = 'rgba(122, 100, 72, 0.25)';
    aCtx.lineWidth = 0.8;
    aCtx.strokeRect(dx, friezeTop + 3, 11, 10);

    hCtx.fillStyle = '#CECECE';
    hCtx.fillRect(dx, friezeTop + 3, 11, 10);
  }

  // Three carved stone & gold frieze bays matching the 3-artwork rhythm
  const friezeSpan = width / 3;
  for (let f = 0; f < 3; f++) {
    drawStoneFriezeScroll(
      aCtx,
      hCtx,
      (f + 0.5) * friezeSpan,
      (friezeTop + 16 + friezeBottom - 14) * 0.5,
      friezeSpan * 0.44
    );
  }

  // 4. Lower Cream & Rose-Sienna Veined Marble Wainscoting Dado (y: height-136 .. height, image_dfd024.jpg)
  const dadoTop = height - 136;
  const dadoBottom = height;

  const dadoBaseGrad = aCtx.createLinearGradient(0, dadoTop, 0, dadoBottom);
  dadoBaseGrad.addColorStop(0, '#EBE1CF');
  dadoBaseGrad.addColorStop(0.12, '#DFD2BC');
  dadoBaseGrad.addColorStop(1, '#CFC0A6');
  aCtx.fillStyle = dadoBaseGrad;
  aCtx.fillRect(0, dadoTop, width, dadoBottom - dadoTop);

  // Stepped dado cap molding
  aCtx.strokeStyle = 'rgba(108, 86, 60, 0.42)';
  aCtx.lineWidth = 2.4;
  aCtx.beginPath();
  aCtx.moveTo(0, dadoTop);
  aCtx.lineTo(width, dadoTop);
  aCtx.stroke();

  aCtx.strokeStyle = 'rgba(255, 252, 245, 0.65)';
  aCtx.lineWidth = 1.6;
  aCtx.beginPath();
  aCtx.moveTo(0, dadoTop + 3);
  aCtx.lineTo(width, dadoTop + 3);
  aCtx.stroke();

  // Alternating wide marble panels & narrow pedestal blocks (exact rhythm of image_dfd024.jpg)
  const py = dadoTop + 14;
  const ph = dadoBottom - dadoTop - 26;
  const m = 18;
  const narrowW = 54;
  const wideW = (width - m * 2 - narrowW * 2 - 12 * 4) / 3;

  let cursorX = m;
  drawMarbleDadoPanel(aCtx, hCtx, cursorX, py, wideW, ph, 10);
  cursorX += wideW + 12;
  drawMarbleDadoPanel(aCtx, hCtx, cursorX, py, narrowW, ph, 20);
  cursorX += narrowW + 12;
  drawMarbleDadoPanel(aCtx, hCtx, cursorX, py, wideW, ph, 30);
  cursorX += wideW + 12;
  drawMarbleDadoPanel(aCtx, hCtx, cursorX, py, narrowW, ph, 40);
  cursorX += narrowW + 12;
  drawMarbleDadoPanel(aCtx, hCtx, cursorX, py, wideW, ph, 50);

  // 5. Fine Mineral Lime-Plaster Micro-Grain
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

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.35, true);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;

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
 * Cream-veined classical marble for fluted pilasters & archway piers (image_dfd024.jpg).
 */
export function createMarblePilasterMaps(): ArchitecturalPBRSet {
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

  aCtx.fillStyle = '#F2EBE0';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#D4D4D4';
  rCtx.fillRect(0, 0, size, size);

  for (let v = 0; v < 20; v++) {
    let vx = hash2(v, 1.9) * size;
    let vy = 0;
    aCtx.strokeStyle =
      v % 2 === 0 ? 'rgba(158, 120, 84, 0.18)' : 'rgba(255, 252, 246, 0.38)';
    aCtx.lineWidth = 1.4 + (v % 3) * 0.6;
    aCtx.beginPath();
    aCtx.moveTo(vx, vy);
    for (let step = 0; step < 8; step++) {
      vx += (hash2(v * 9 + step, 4.1) - 0.45) * 44;
      vy += size / 8;
      aCtx.lineTo(vx, vy);
    }
    aCtx.stroke();
  }

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.85, true);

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
 * Woven Linen & Impasto Brushstroke Micro-Relief map so frameless canvases catch subtle gallery light.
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

export const createLimestoneMaps = createMarblePilasterMaps;
export const createTravertineStoneMaps = createMarblePilasterMaps;