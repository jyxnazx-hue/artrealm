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

function buildNormalFromHeight(heightCanvas: HTMLCanvasElement, strength = 1.05): HTMLCanvasElement {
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

/** Draws delicate, low-relief Rococo C-scrolls & botanical tendrils */
function drawSubtleRococoFiligree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  strokeStyle: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = strokeStyle;
  ctx.lineCap = 'round';

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);

    // Primary graceful Rococo C-scroll
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -22);
    ctx.bezierCurveTo(24, -26, 36, -8, 22, 4);
    ctx.bezierCurveTo(12, 12, -2, 6, 6, -4);
    ctx.stroke();

    // Trailing acanthus curve
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(20, 6);
    ctx.bezierCurveTo(34, 14, 28, 30, 10, 26);
    ctx.stroke();

    ctx.restore();
  }

  // Subtle central shell crest
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -23, 5, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  ctx.restore();
}

/**
 * Subtle French Lime-Plaster & Parisian Boiserie maps for the curved gallery wall.
 */
export function createGalleryWallMaps(): ArchitecturalPBRSet {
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

  // 1. Airy French chalk-ivory lime plaster base (Musée d'Orsay / Salon tone)
  const baseGrad = aCtx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, '#F3EEE4');
  baseGrad.addColorStop(0.55, '#ECE5D8');
  baseGrad.addColorStop(1, '#E2D9C9');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, width, height);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#E4E4E4';
  rCtx.fillRect(0, 0, width, height);

  // 2. Soft, painterly Impressionist daylight patina clouds
  for (let i = 0; i < 55; i++) {
    const x = hash2(i, 1.7) * width;
    const y = hash2(i, 4.3) * height;
    const rad = 65 + hash2(i, 8.1) * 120;
    const g = aCtx.createRadialGradient(x, y, 4, x, y, rad);
    g.addColorStop(
      0,
      i % 2 === 0 ? 'rgba(255, 253, 248, 0.22)' : 'rgba(208, 198, 182, 0.11)'
    );
    g.addColorStop(1, 'rgba(236, 229, 216, 0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(0, 0, width, height);
  }

  // 3. Upper Parisian Boiserie Frieze Band (delicate molded rules + whisper-quiet Rococo scrolls)
  const friezeTop = 42;
  const friezeBottom = 100;

  for (const ry of [friezeTop, friezeTop + 8, friezeBottom - 8, friezeBottom]) {
    aCtx.strokeStyle = 'rgba(154, 140, 118, 0.22)';
    aCtx.lineWidth = 1.2;
    aCtx.beginPath();
    aCtx.moveTo(0, ry);
    aCtx.lineTo(width, ry);
    aCtx.stroke();

    hCtx.strokeStyle = '#9C9C9C';
    hCtx.lineWidth = 1.6;
    hCtx.beginPath();
    hCtx.moveTo(0, ry);
    hCtx.lineTo(width, ry);
    hCtx.stroke();
  }

  const motifStep = 128;
  for (let x = motifStep * 0.5; x < width; x += motifStep) {
    const cy = (friezeTop + friezeBottom) * 0.5 + 3;
    drawSubtleRococoFiligree(aCtx, x, cy, 0.72, 'rgba(152, 138, 116, 0.20)');
    drawSubtleRococoFiligree(hCtx, x, cy, 0.72, '#A2A2A2');
  }

  // 4. Subtle French Salon Boiserie Panel Frames on the main wall field
  const panelCols = 2;
  const panelW = width / panelCols;
  const panelTop = 138;
  const panelBottom = height - 134;
  for (let c = 0; c < panelCols; c++) {
    const px = c * panelW;
    // Outer hairline molding
    aCtx.strokeStyle = 'rgba(156, 142, 120, 0.16)';
    aCtx.lineWidth = 1.2;
    aCtx.strokeRect(px + 28, panelTop, panelW - 56, panelBottom - panelTop);

    // Inner highlight rule
    aCtx.strokeStyle = 'rgba(255, 252, 246, 0.42)';
    aCtx.lineWidth = 1;
    aCtx.strokeRect(px + 32, panelTop + 4, panelW - 64, panelBottom - panelTop - 8);

    hCtx.strokeStyle = '#949494';
    hCtx.lineWidth = 1.5;
    hCtx.strokeRect(px + 28, panelTop, panelW - 56, panelBottom - panelTop);
  }

  // 5. Lower Wainscoting Dado Panels with subtle Rococo center ornament
  const dadoTop = height - 110;
  const dadoBottom = height - 22;
  const dadoStep = 128;
  for (let x = 0; x < width; x += dadoStep) {
    aCtx.strokeStyle = 'rgba(150, 136, 114, 0.20)';
    aCtx.lineWidth = 1.2;
    aCtx.strokeRect(x + 14, dadoTop + 8, dadoStep - 28, dadoBottom - dadoTop - 16);

    aCtx.strokeStyle = 'rgba(255, 252, 246, 0.40)';
    aCtx.strokeRect(x + 17, dadoTop + 11, dadoStep - 34, dadoBottom - dadoTop - 22);

    hCtx.strokeStyle = '#989898';
    hCtx.lineWidth = 1.6;
    hCtx.strokeRect(x + 14, dadoTop + 8, dadoStep - 28, dadoBottom - dadoTop - 16);

    drawSubtleRococoFiligree(
      aCtx,
      x + dadoStep * 0.5,
      (dadoTop + dadoBottom) * 0.5 + 2,
      0.58,
      'rgba(152, 138, 116, 0.16)'
    );
  }

  // 6. Fine cotton-rag / lime-wash micro-grain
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

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.05);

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
 * Generates honed Pale Parisian Limestone (Pierre de Paris) maps for pilasters, moldings, and archway.
 */
export function createTravertineStoneMaps(): ArchitecturalPBRSet {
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

  // Pale, silky Parisian chalk-limestone base (never dark brown wood)
  aCtx.fillStyle = '#E7E0D3';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#DEDEDE';
  rCtx.fillRect(0, 0, size, size);

  // Subtle oolitic limestone flecks & soft mineral warmth
  for (let i = 0; i < 95; i++) {
    const x = hash2(i, 2.1) * size;
    const y = hash2(i, 6.7) * size;
    const rx = 14 + hash2(i, 3.4) * 44;
    const ry = 4 + hash2(i, 9.2) * 10;
    const isLight = i % 2 === 0;

    aCtx.fillStyle = isLight
      ? 'rgba(255, 253, 248, 0.22)'
      : 'rgba(182, 170, 152, 0.12)';
    aCtx.beginPath();
    aCtx.ellipse(x, y, rx, ry, (hash2(i, 5.5) - 0.5) * 0.25, 0, Math.PI * 2);
    aCtx.fill();

    if (!isLight && i % 3 === 0) {
      hCtx.fillStyle = 'rgba(116, 116, 116, 0.25)';
      hCtx.beginPath();
      hCtx.ellipse(x, y, rx * 0.5, ry * 0.5, 0, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  // Fine honed limestone grain
  const imgData = aCtx.getImageData(0, 0, size, size);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.sin(i * 19.31) * 43758.5453) % 1;
    const delta = (n - 0.5) * 7;
    d[i] = Math.min(255, Math.max(0, d[i] + delta));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + delta));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + delta));
  }
  aCtx.putImageData(imgData, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.0);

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