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
  strength = 1.35,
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

function drawClassicalDamaskMotif(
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

  // Symmetrical palmette finial & diamond center
  ctx.beginPath();
  ctx.moveTo(0, -54);
  ctx.quadraticCurveTo(13, -33, 0, -14);
  ctx.quadraticCurveTo(-13, -33, 0, -54);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 54);
  ctx.quadraticCurveTo(11, 35, 0, 17);
  ctx.quadraticCurveTo(-11, 35, 0, 54);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, 11);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();

  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);

    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(6, -17);
    ctx.bezierCurveTo(30, -44, 52, -20, 32, -3);
    ctx.bezierCurveTo(21, 6, 44, 21, 40, 40);
    ctx.bezierCurveTo(34, 52, 15, 46, 11, 31);
    ctx.stroke();

    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(13, -27);
    ctx.bezierCurveTo(36, -55, 62, -40, 51, -17);
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(25, -25, 6.5, 3.0, -0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(27, 21, 7.0, 3.0, 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Tileable Warm Stone-Plaster & Delicate Tone-on-Tone Damask Relief Maps.
 */
export function createDamaskPlasterMaps(): ArchitecturalPBRSet {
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

  rCtx.fillStyle = '#E0E0E0';
  rCtx.fillRect(0, 0, size, size);

  const centers: [number, number][] = [
    [128, 128],
    [384, 128],
    [0, 384],
    [256, 384],
    [512, 384],
  ];

  for (const [cx, cy] of centers) {
    drawClassicalDamaskMotif(
      aCtx,
      cx,
      cy,
      1.3,
      'rgba(145, 145, 145, 0.30)',
      'rgba(143, 143, 143, 0.25)'
    );
    drawClassicalDamaskMotif(
      hCtx,
      cx,
      cy,
      1.3,
      'rgba(160, 160, 160, 0.50)',
      'rgba(155, 155, 155, 0.44)'
    );
    drawClassicalDamaskMotif(
      rCtx,
      cx,
      cy,
      1.3,
      'rgba(186, 186, 186, 0.60)',
      'rgba(190, 190, 190, 0.54)'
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
        (Math.sin((x / 3) * Math.PI * 2) + Math.sin((y / 3) * Math.PI * 2)) * 1.8;
      const grain = (hash2(x % 256, y % 256) - 0.5) * 5.0;

      const av = Math.min(255, Math.max(0, ad[idx] + weave * 0.5 + grain));
      ad[idx] = av;
      ad[idx + 1] = av;
      ad[idx + 2] = av;

      const hv = Math.min(255, Math.max(0, hd[idx] + weave * 1.2 + grain * 1.4));
      hd[idx] = hv;
      hd[idx + 1] = hv;
      hd[idx + 2] = hv;
    }
  }
  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.25, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(9, 3.6);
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
 * Warm Carved Limestone-Bronze PBR Maps for Classical Pilasters & Archways (image_73c1c0.jpg, image_73c850.jpg).
 */
export function createWarmLimestoneMaps(): ArchitecturalPBRSet {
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

  // Warm honey-stone base (#A69072) matching the reference gallery columns
  const grad = aCtx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, '#B29B7B');
  grad.addColorStop(0.5, '#9E8768');
  grad.addColorStop(1.0, '#8A7458');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#B8B8B8';
  rCtx.fillRect(0, 0, size, size);

  // Subtle warm mineral stone veining
  for (let v = 0; v < 26; v++) {
    let vx = hash2(v, 2.3) * size;
    let vy = 0;
    aCtx.strokeStyle =
      v % 2 === 0 ? 'rgba(245, 232, 206, 0.22)' : 'rgba(72, 56, 38, 0.16)';
    aCtx.lineWidth = 1.2 + (v % 3) * 0.4;
    aCtx.beginPath();
    aCtx.moveTo(vx, vy);
    for (let step = 0; step < 10; step++) {
      vx += (hash2(v * 9 + step, 5.1) - 0.48) * 32;
      vy += size / 10;
      aCtx.lineTo(vx, vy);
    }
    aCtx.stroke();
  }

  const normalCanvas = buildNormalFromHeight(heightCanvas, 0.9, true);

  const configure = (canvas: HTMLCanvasElement, srgb = false) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 3);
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
 * Continuous Carved Antique-Gold & Warm Bronze Molding Maps (image_73c1c4.png).
 * Clean continuous foliate relief with zero boxy patch edges.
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

  // Warm burnished bronze-gold profile gradient matching image_73c1c4.png
  const goldGrad = aCtx.createLinearGradient(0, 0, 0, height);
  goldGrad.addColorStop(0.0, '#3D2B17');
  goldGrad.addColorStop(0.14, '#C8A35C');
  goldGrad.addColorStop(0.30, '#6E5128');
  goldGrad.addColorStop(0.52, '#D8B56E');
  goldGrad.addColorStop(0.74, '#664A23');
  goldGrad.addColorStop(0.88, '#E6C67E');
  goldGrad.addColorStop(1.0, '#2E1F10');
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

  // Subtle continuous classical egg-and-dart / acanthus scroll relief along the cove
  const unit = 32;
  for (let x = 0; x < width; x += unit) {
    const cx = x + unit * 0.5;
    const cy = height * 0.52;

    aCtx.strokeStyle = 'rgba(56, 38, 16, 0.52)';
    aCtx.lineWidth = 2.6;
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

/**
 * Warm Polished Honey-Oak Parquet Floor Maps (#826040) matching image_73c1a8.png & image_73c1c4.png.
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

      // Warm honey-oak wood (#846140 = rgb(132, 97, 64))
      const idx = (y * size + x) * 4;
      ad[idx] = Math.round(Math.min(255, Math.max(36, 132 * mult)));
      ad[idx + 1] = Math.round(Math.min(255, Math.max(26, 97 * mult)));
      ad[idx + 2] = Math.round(Math.min(255, Math.max(18, 64 * mult)));
      ad[idx + 3] = 255;

      const hVal = isSeam ? 104 : Math.round(132 + grain * 220);
      hd[idx] = hVal;
      hd[idx + 1] = hVal;
      hd[idx + 2] = hVal;
      hd[idx + 3] = 255;

      const rVal = isSeam ? 172 : Math.round(86 + tone * 130);
      rd[idx] = rVal;
      rd[idx + 1] = rVal;
      rd[idx + 2] = rVal;
      rd[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  hCtx.putImageData(hImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const normalCanvas = buildNormalFromHeight(heightCanvas, 1.1, true);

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