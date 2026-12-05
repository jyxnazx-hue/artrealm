import { useMemo, useEffect } from 'react';
import * as THREE from 'three';
import { applyCurvature } from './CurvedMaterial';

interface ArtworkProps {
  art: { id: number; x: number; width: number; height: number };
  k: number;
  shaders: React.MutableRefObject<any[]>;
}

export const Artwork = ({ art, k, shaders }: ArtworkProps) => {
  // Cream canvas placeholder
  const artMat = useMemo(() => applyCurvature(new THREE.MeshBasicMaterial({ color: '#f0ebe1', toneMapped: false }), k), [k]);
  // Dark frame stroke
  const frameMat = useMemo(() => applyCurvature(new THREE.MeshBasicMaterial({ color: '#4a4340' }), k), [k]);

  useEffect(() => {
    if (artMat.userData.shader) shaders.current.push(artMat.userData.shader);
    if (frameMat.userData.shader) shaders.current.push(frameMat.userData.shader);
  }, [artMat, frameMat, shaders]);

  return (
    <group position={[art.x, 1.55, 0]}>
      {/* Frame (Dark Stroke) - Slightly larger than the canvas */}
      <mesh position={[0, 0, 0]} material={frameMat}>
        <planeGeometry args={[art.width + 0.08, art.height + 0.08, 24, 16]} />
      </mesh>
      
      {/* Canvas (Cream Placeholder) - Z-offset by 0.01 to prevent flickering */}
      <mesh position={[0, 0, 0.01]} material={artMat}>
        <planeGeometry args={[art.width, art.height, 24, 16]} />
      </mesh>
    </group>
  );
};