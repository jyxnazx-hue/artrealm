import * as THREE from 'three';

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Fine 1-2px mineral plaster grain texture at 3% contrast (no mottled patterns).
 */
export function createPlasterGrainTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const gx = Math.floor(x / 1.5);
      const gy = Math.floor(y / 1.5);
      const n1 = hash2(gx % 170, gy % 170) - 0.5;
      const n2 = hash2(x, y) - 0.5;
      const grain = (n1 * 0.65 + n2 * 0.35) * 0.03;
      const v = Math.round(Math.min(255, Math.max(0, (0.985 + grain) * 255)));

      d[idx] = v;
      d[idx + 1] = v;
      d[idx + 2] = v;
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 12);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Polished warm mid-brown oak plank floor texture (#5A402B) with subtle 5% plank seams.
 */
export function createPolishedOakFloorTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const d = img.data;

  const plankWidth = 64;
  const plankLength = 128;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const plankCol = Math.floor(x / plankWidth);
      const localX = x % plankWidth;
      const stagger = (plankCol % 2) * (plankLength * 0.5);
      const staggeredY = (y + stagger) % size;
      const plankRow = Math.floor(staggeredY / plankLength);
      const localY = staggeredY % plankLength;

      const plankId = plankCol * 19 + plankRow * 7;
      const toneShift = (hash2(plankId, 3.1) - 0.5) * 0.04;
      const grain =
        Math.sin((localX * 0.7 + Math.sin(localY * 0.06 + plankId) * 1.4) * 1.2) * 0.015 +
        (hash2(Math.floor(localX), Math.floor(localY * 0.5)) - 0.5) * 0.015;

      const isSeam = localX === 0 || localY === 0;
      const seamFactor = isSeam ? 0.95 : 1.0;
      const mult = (1.0 + toneShift + grain) * seamFactor;

      // #5A402B = rgb(90, 64, 43)
      const idx = (y * size + x) * 4;
      d[idx] = Math.round(Math.min(255, Math.max(0, 90 * mult)));
      d[idx + 1] = Math.round(Math.min(255, Math.max(0, 64 * mult)));
      d[idx + 2] = Math.round(Math.min(255, Math.max(0, 43 * mult)));
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}