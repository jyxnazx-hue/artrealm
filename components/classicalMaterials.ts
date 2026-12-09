import * as THREE from 'three';

export interface ArchitecturalPBRSet {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

function buildNormalFromHeight(
  heightCanvas: HTMLCanvasElement,
  strength = 2.8,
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
 * Generates thick carved antique-gold museum frame PBR textures:
 * Burnished 24k antique gold leaf, dark bronze patina recesses, acanthus scrollwork, and inner pearl beading.
 */
export function createAntiqueGoldFrameMaps(): ArchitecturalPBRSet {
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

  // 1. Stepped Antique Gold-Leaf Molding Profile across rail width (y: 0 = outer edge, 128 = inner sight edge)
  const goldGrad = aCtx.createLinearGradient(0, 0, 0, height);
  goldGrad.addColorStop(0.0, '#4A3413');   // Deep patinated outer lip
  goldGrad.addColorStop(0.12, '#D7B46A');  // Raised outer carved rim
  goldGrad.addColorStop(0.24, '#6E4E1E');  // Recessed patina cove
  goldGrad.addColorStop(0.48, '#E6C67C');  // Main sculpted acanthus crest
  goldGrad.addColorStop(0.70, '#6A4B1C');  // Inner patina groove
  goldGrad.addColorStop(0.84, '#F0D38C');  // Inner pearl-bead ridge
  goldGrad.addColorStop(0.94, '#C8A154');  // Inner sight bevel
  goldGrad.addColorStop(1.0, '#3D2A0E');   // Shadow rabbet edge
  aCtx.fillStyle = goldGrad;
  aCtx.fillRect(0, 0, width, height);

  const hGrad = hCtx.createLinearGradient(0, 0, 0, height);
  hGrad.addColorStop(0.0, '#262626');
  hGrad.addColorStop(0.12, '#DCDCDC');
  hGrad.addColorStop(0.24, '#4C4C4C');
  hGrad.addColorStop(0.48, '#CECECE');
  hGrad.addColorStop(0.70, '#484848');
  hGrad.addColorStop(0.84, '#EAEAEA');
  hGrad.addColorStop(0.94, '#B0B0B0');
  hGrad.addColorStop(1.0, '#202020');
  hCtx.fillStyle = hGrad;
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#565656';
  rCtx.fillRect(0, 0, width, height);

  // 2. Sculpted Baroque/Rococo Acanthus Scrollwork & Foliate Curls
  const unit = 64;
  for (let x = 0; x < width; x += unit) {
    const cx = x + unit * 0.5;
    const cy = height * 0.48;

    // Patinated bronze shadow under carved relief
    aCtx.strokeStyle = 'rgba(54, 36, 11, 0.78)';
    aCtx.lineWidth = 5.2;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(x + 3, cy + 18);
    aCtx.bezierCurveTo(x + 18, cy - 26, x + 46, cy + 26, x + 61, cy - 18);
    aCtx.stroke();

    // Burnished gold leaf spine
    aCtx.strokeStyle = '#F7DF9E';
    aCtx.lineWidth = 2.8;
    aCtx.beginPath();
    aCtx.moveTo(x + 3, cy + 16);
    aCtx.bezierCurveTo(x + 18, cy - 28, x + 46, cy + 24, x + 61, cy - 20);
    aCtx.stroke();

    hCtx.strokeStyle = '#F6F6F6';
    hCtx.lineWidth = 4.6;
    hCtx.lineCap = 'round';
    hCtx.beginPath();
    hCtx.moveTo(x + 3, cy + 16);
    hCtx.bezierCurveTo(x + 18, cy - 28, x + 46, cy + 24, x + 61, cy - 20);
    hCtx.stroke();

    // Curled acanthus side volutes
    for (const dir of [-1, 1]) {
      aCtx.strokeStyle = '#E8C87E';
      aCtx.lineWidth = 2.2;
      aCtx.beginPath();
      aCtx.arc(cx + dir * 13, cy + dir * 5, 9, 0, Math.PI * 1.5);
      aCtx.stroke();

      hCtx.strokeStyle = '#E8E8E8';
      hCtx.lineWidth = 3.2;
      hCtx.beginPath();
      hCtx.arc(cx + dir * 13, cy + dir * 5, 9, 0, Math.PI * 1.5);
      hCtx.stroke();
    }
  }

  // 3. Outer Leaf-Tip Dentils & Inner Pearl-Bead Course
  for (let bx = 6; bx < width; bx += 12) {
    // Outer scalloped leaf tips (y ≈ 14)
    aCtx.fillStyle = '#F2D68E';
    aCtx.beginPath();
    aCtx.arc(bx, 14, 3.6, 0, Math.PI * 2);
    aCtx.fill();

    hCtx.fillStyle = '#F8F8F8';
    hCtx.beginPath();
    hCtx.arc(bx, 14, 3.6, 0, Math.PI * 2);
    hCtx.fill();

    // Inner beaded pearl course (y ≈ 108)
    aCtx.fillStyle = '#F6DC9A';
    aCtx.beginPath();
    aCtx.arc(bx, 108, 3.0, 0, Math.PI * 2);
    aCtx.fill();

    hCtx.fillStyle = '#FFFFFF';
    hCtx.beginPath();
    hCtx.arc(bx, 108, 3.0, 0, Math.PI * 2);
    hCtx.fill();
  }

  // 4. Aged Gesso & Gold-Leaf Patina Micro-Grain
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

  const normalCanvas = buildNormalFromHeight(heightCanvas, 3.0, true);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.wrapS = THREE.RepeatWrapping;
  albedoMap.wrapT = THREE.ClampToEdgeWrapping;
  albedoMap.repeat.set(3.5, 1);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.ClampToEdgeWrapping;
  normalMap.repeat.set(3.5, 1);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.repeat.set(3.5, 1);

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