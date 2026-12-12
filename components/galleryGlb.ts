import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface GalleryGlbParts {
  bayArchitecture: THREE.Object3D | null;
  flutedPilaster: THREE.Object3D | null;
  steppedGoldFrameKit: THREE.Object3D | null;
  enfiladeArchway: THREE.Object3D | null;
}

let cachedParts: GalleryGlbParts | null = null;
let loadPromise: Promise<GalleryGlbParts | null> | null = null;

function loadGalleryGlbOnce(): Promise<GalleryGlbParts | null> {
  if (cachedParts) return Promise.resolve(cachedParts);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve) => {
    const loader = new GLTFLoader();
    loader.load(
      '/models/artrealm-gallery.glb',
      (gltf) => {
        const root = gltf.scene;
        root.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) {
            node.castShadow = true;
            node.receiveShadow = true;
          }
        });

        cachedParts = {
          bayArchitecture: root.getObjectByName('BayArchitecture') ?? null,
          flutedPilaster: root.getObjectByName('FlutedPilaster') ?? null,
          steppedGoldFrameKit: root.getObjectByName('SteppedGoldFrameKit') ?? null,
          enfiladeArchway: root.getObjectByName('EnfiladeArchway') ?? null,
        };
        resolve(cachedParts);
      },
      undefined,
      () => {
        resolve(null);
      }
    );
  });

  return loadPromise;
}

export function useGalleryGlbParts(): GalleryGlbParts | null {
  const [parts, setParts] = useState<GalleryGlbParts | null>(() => cachedParts);

  useEffect(() => {
    let active = true;
    void loadGalleryGlbOnce().then((res) => {
      if (active && res) setParts(res);
    });
    return () => {
      active = false;
    };
  }, []);

  return parts;
}