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

function drawSubtleDamaskMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  strokeStyle: string,
  fillStyle: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.strokeStyle = strokeStyle;
  ctx.fillStyle = fillStyle;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(0, -52);
  ctx.quadraticCurveTo(12, -32, 0, -14);
  ctx.quadraticCurveTo(-12, -32, 0, -52);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(8, 0);
  ctx.lineTo(0, 10);
  ctx.lineTo(-8, 0);
  ctx.closePath();
  ctx.fill();

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);

    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(6, -16);
    ctx.bezierCurveTo(28, -42, 48, -18, 30, -2);
    ctx.bezierCurveTo(19, 6, 40, 20, 36, 38);
    ctx.bezierCurveTo(30, 48, 14, 42, 10, 28);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(24, 18, 6.5, 2.8, 0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Fine tactile sandstone plaster & whisper-faint damask weave maps (~3.5% contrast).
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

  rCtx.fillStyle = '#DCDCDC';
  rCtx.fillRect(0, 0, size, size);

  const centers: [number, number][] = [
    [128, 128],
    [384, 128],
    [0, 384],
    [256, 384],
    [512, 384],
  ];

  for (const [cx, cy] of centers) {
    drawSubtleDamaskMotif(
      aCtx,
      cx,
      cy,
      1.25,
      'rgba(146, 146, 146, 0.22)',
      'rgba(144, 144, 144, 0.18)'
    );
    drawSubtleDamaskMotif(
      hCtx,
      cx,
      cy,
      1.25,
      'rgba(150, 150, 150, 0.36)',
      'rgba(146, 146, 146, 0.30)'
    );
  }

  const aImg = aCtx.getImageData(0, 0, size, size);
  const ad = aImg.data;
  const hImg = hCtx.getImageData(0, 0, size, size);
  const hd = hImg.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const weave =
        (Math.sin((x / 3) * Math.PI * 2) + Math.sin((y / 3) * Math.PI * 2)) * 1.2;
      const grain = (hash2(x % 256, y % 256) - 0.5) * 4.0;

      const av = Math.min(255, Math.max(0, ad[idx] + weave * 0.35 + grain));
      ad[idx] = av;
      ad[idx + 1] = av;
      ad[idx + 2] = av;

      const hv = Math.min(255, Math.max(0, hd[idx] + weave * 1.0 + grain * 1.1));
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.05, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 3.5);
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
 * Warm carved sandstone-limestone maps for classical pilasters (matching image_e1bb26.jpg).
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

  aCtx.fillStyle = '#C6B498';
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#C4C4C4';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 110; i++) {
    const x = hash2(i, 2.7) * size;
    const y = hash2(i, 6.1) * size;
    const len = 18 + hash2(i, 9.3) * 48;
    aCtx.strokeStyle =
      i % 2 === 0 ? 'rgba(255, 246, 228, 0.22)' : 'rgba(112, 92, 68, 0.14)';
    aCtx.lineWidth = 1.0;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + len, y);
    aCtx.stroke();
  }

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.85, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 3);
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
 * Carved Antique-Gold & Warm Bronze Molding Maps for picture frames in Artwork.tsx.
 */
export function createRichGoldFrameMaps(): ArchitecturalPBRSet {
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

  const goldGrad = aCtx.createLinearGradient(0, 0, 0, height);
  goldGrad.addColorStop(0.0, '#4A3620');
  goldGrad.addColorStop(0.14, '#CFA962');
  goldGrad.addColorStop(0.30, '#785A30');
  goldGrad.addColorStop(0.52, '#DEC07A');
  goldGrad.addColorStop(0.74, '#70532A');
  goldGrad.addColorStop(0.88, '#EBD08C');
  goldGrad.addColorStop(1.0, '#382716');
  aCtx.fillStyle = goldGrad;
  aCtx.fillRect(0, 0, width, height);

  const hGrad = hCtx.createLinearGradient(0, 0, 0, height);
  hGrad.addColorStop(0.0, '#2A2A2A');
  hGrad.addColorStop(0.14, '#D6D6D6');
  hGrad.addColorStop(0.30, '#505050');
  hGrad.addColorStop(0.52, '#CECECE');
  hGrad.addColorStop(0.74, '#4C4C4C');
  hGrad.addColorStop(0.88, '#E4E4E4');
  hGrad.addColorStop(1.0, '#222222');
  hCtx.fillStyle = hGrad;
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#525252';
  rCtx.fillRect(0, 0, width, height);

  const unit = 32;
  for (let x = 0; x < width; x += unit) {
    const cx = x + unit * 0.5;
    const cy = height * 0.52;

    aCtx.strokeStyle = 'rgba(66, 46, 22, 0.48)';
    aCtx.lineWidth = 2.4;
    aCtx.beginPath();
    aCtx.ellipse(cx, cy, 8, 13, 0, 0, Math.PI * 2);
    aCtx.stroke();

    aCtx.strokeStyle = '#EBD08A';
    aCtx.lineWidth = 1.6;
    aCtx.beginPath();
    aCtx.ellipse(cx, cy - 1, 7, 11.5, 0, 0, Math.PI * 2);
    aCtx.stroke();

    hCtx.strokeStyle = '#EAEAEA';
    hCtx.lineWidth = 3.0;
    hCtx.beginPath();
    hCtx.ellipse(cx, cy, 7.5, 12, 0, 0, Math.PI * 2);
    hCtx.stroke();
  }

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.85, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(5, 1);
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