import * as THREE from 'three';

export interface ArchitecturalTextureSet {
  albedoMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  cssFallbackUrl: string;
  dispose: () => void;
}

// Deterministic pseudo-random helper for staggered ashlar stone & mineral veining
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

// Convert a grayscale heightfield canvas into a tangent-space RGB Normal Map
function createNormalFromHeight(heightCanvas: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const out = outCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number) => {
    const cx = Math.max(0, Math.min(w - 1, x));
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

export function createClassicalWallTextures(): ArchitecturalTextureSet {
  const width = 2048;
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

  // 1. Warm Limestone & Cotton-Rag Base (References 2 & 3)
  const baseGrad = aCtx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, '#E9DEC8');
  baseGrad.addColorStop(0.5, '#E2D4BA');
  baseGrad.addColorStop(1, '#D4C3A3');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, width, height);

  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, width, height);

  rCtx.fillStyle = '#D8D8D8';
  rCtx.fillRect(0, 0, width, height);

  // 2. Staggered Ashlar Stone Blocks with Organic Travertine Mineral Veining (Reference 2)
  const courses = 10;
  const courseH = height / courses;

  for (let row = 0; row < courses; row++) {
    const y = row * courseH;
    let x = -(hash2(row, 1.3) * 140);
    let col = 0;

    while (x < width) {
      const blockW = 150 + Math.round(hash2(row, col) * 170);
      const toneShift = (hash2(row * 3.1, col * 7.7) - 0.5) * 12;

      // Subtle per-block limestone tonal variation
      aCtx.fillStyle =
        toneShift > 0
          ? `rgba(250, 243, 228, ${Math.min(0.22, toneShift * 0.018)})`
          : `rgba(148, 126, 94, ${Math.min(0.16, Math.abs(toneShift) * 0.015)})`;
      aCtx.fillRect(x + 2, y + 2, blockW - 4, courseH - 4);

      // Organic mineral / fossil veining inside selected travertine blocks
      if (hash2(row + 11, col + 5) > 0.35) {
        aCtx.save();
        aCtx.beginPath();
        aCtx.rect(x + 4, y + 4, blockW - 8, courseH - 8);
        aCtx.clip();

        aCtx.fillStyle = 'rgba(156, 132, 96, 0.14)';
        const veins = 3 + Math.floor(hash2(row, col + 9) * 4);
        for (let v = 0; v < veins; v++) {
          const vx = x + hash2(v, row + col) * blockW;
          const vy = y + hash2(col, v + row) * courseH;
          aCtx.beginPath();
          aCtx.ellipse(
            vx,
            vy,
            18 + hash2(v, 2) * 34,
            6 + hash2(v, 5) * 14,
            (hash2(v, 8) - 0.5) * 0.6,
            0,
            Math.PI * 2
          );
          aCtx.fill();
        }
        aCtx.restore();
      }

      // Carved stone mortar joint (Albedo + Heightfield groove)
      aCtx.strokeStyle = 'rgba(104, 86, 62, 0.24)';
      aCtx.lineWidth = 1.4;
      aCtx.strokeRect(x + 0.75, y + 0.75, blockW - 1.5, courseH - 1.5);

      // Upper-left sunlight bevel on each ashlar block
      aCtx.strokeStyle = 'rgba(255, 251, 242, 0.32)';
      aCtx.lineWidth = 1;
      aCtx.beginPath();
      aCtx.moveTo(x + 2, y + courseH - 2);
      aCtx.lineTo(x + 2, y + 2);
      aCtx.lineTo(x + blockW - 2, y + 2);
      aCtx.stroke();

      // Recessed mortar joint in height map
      hCtx.strokeStyle = '#383838';
      hCtx.lineWidth = 2.5;
      hCtx.strokeRect(x + 1, y + 1, blockW - 2, courseH - 2);

      // Slightly smoother face vs porous mortar in roughness map
      rCtx.strokeStyle = '#F5F5F5';
      rCtx.lineWidth = 2.5;
      rCtx.strokeRect(x + 1, y + 1, blockW - 2, courseH - 2);

      x += blockW;
      col++;
    }
  }

  // 3. Piranesi Copperplate Intaglio Cross-Hatching & Fluted Pilaster Engravings (Reference 3)
  // Placed along the architectural frieze & outer colonnade bays so the center arch sanctuary stays serene
  const drawEngravedPilaster = (px: number, pw: number) => {
    aCtx.save();
    aCtx.strokeStyle = 'rgba(78, 62, 44, 0.24)';
    hCtx.strokeStyle = '#585858';

    // Outer classical pilaster frame
    aCtx.lineWidth = 1.5;
    aCtx.strokeRect(px, 88, pw, height - 210);
    hCtx.lineWidth = 2;
    hCtx.strokeRect(px, 88, pw, height - 210);

    // Vertical architectural fluting lines
    const flutes = 7;
    const step = (pw - 24) / flutes;
    for (let f = 0; f <= flutes; f++) {
      const fx = px + 12 + f * step;
      aCtx.lineWidth = 1.1;
      aCtx.beginPath();
      aCtx.moveTo(fx, 128);
      aCtx.lineTo(fx, height - 155);
      aCtx.stroke();

      hCtx.beginPath();
      hCtx.moveTo(fx, 128);
      hCtx.lineTo(fx, height - 155);
      hCtx.stroke();
    }

    // Fine copperplate horizontal & diagonal hatching inside the pilaster shadow
    aCtx.lineWidth = 0.75;
    aCtx.strokeStyle = 'rgba(78, 62, 44, 0.14)';
    for (let hy = 132; hy < height - 158; hy += 6) {
      aCtx.beginPath();
      aCtx.moveTo(px + 12, hy);
      aCtx.lineTo(px + pw - 12, hy);
      aCtx.stroke();
    }
    aCtx.restore();
  };

  drawEngravedPilaster(140, 118);
  drawEngravedPilaster(340, 118);
  drawEngravedPilaster(width - 458, 118);
  drawEngravedPilaster(width - 258, 118);

  // Upper entablature cornice & coffered dentil molding band
  aCtx.strokeStyle = 'rgba(78, 62, 44, 0.28)';
  aCtx.lineWidth = 1.6;
  aCtx.beginPath();
  aCtx.moveTo(0, 74);
  aCtx.lineTo(width, 74);
  aCtx.moveTo(0, 86);
  aCtx.lineTo(width, 86);
  aCtx.stroke();

  for (let dx = 12; dx < width; dx += 22) {
    aCtx.strokeRect(dx, 76, 12, 8);
    hCtx.fillStyle = '#B8B8B8';
    hCtx.fillRect(dx, 76, 12, 8);
  }

  // Fine rag-paper / limestone tooth grain
  const imgData = aCtx.getImageData(0, 0, width, height);
  const data = imgData.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const g = (n - 0.5) * 8;
    data[i] = Math.min(255, Math.max(0, data[i] + g));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + g));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + g));
  }
  aCtx.putImageData(imgData, 0, 0);

  const normalCanvas = createNormalFromHeight(heightCanvas, 2.6);

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normalCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);

  return {
    albedoMap,
    normalMap,
    roughnessMap,
    cssFallbackUrl: albedoCanvas.toDataURL('image/jpeg', 0.85),
    dispose: () => {
      albedoMap.dispose();
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}