import { useMemo, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import { applyCurvature } from './CurvedMaterial';
import { useMuseumStore } from '../store/useMuseumStore';

export const Artwork = ({ art, k, shaders }: { art: any; k: number; shaders: React.MutableRefObject<any[]> }) => {
  // The painting surface (unlit so colors remain true)
  const artMat = useMemo(() => applyCurvature(new THREE.MeshBasicMaterial({ color: '#FDFBF7', toneMapped: false }), k), [k]);
  // The frame (standard material so it catches light)
  const frameMat = useMemo(() => applyCurvature(new THREE.MeshStandardMaterial({ color: '#2E2018', roughness: 0.6, metalness: 0.1 }), k), [k]);
  // The soft glow behind the painting
  const glowMat = useMemo(() => applyCurvature(new THREE.MeshBasicMaterial({ 
    color: '#FFF6E5', 
    transparent: true, 
    opacity: 0.15, 
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }), k), [k]);
  
  const textRef = useRef<any>(null);
  
  useEffect(() => {
    if (artMat.userData.shader) shaders.current.push(artMat.userData.shader);
    if (frameMat.userData.shader) shaders.current.push(frameMat.userData.shader);
    if (glowMat.userData.shader) shaders.current.push(glowMat.userData.shader);
  }, [artMat, frameMat, glowMat, shaders]);

  const isSettled = useMuseumStore((state) => Math.abs(state.cameraX - state.targetX) < 0.1);

  return (
    <group position={[art.x, 1.55, 0]}>
      
      {/* 1. The Glow (behind the frame) */}
      <mesh position={[0, 0, -0.02]} material={glowMat}>
        <planeGeometry args={[art.width * 2, art.height * 2, 24, 16]} />
      </mesh>

      {/* 2. The Frame (has actual 3D depth) */}
      <mesh position={[0, 0, 0]} material={frameMat}>
        <boxGeometry args={[art.width + 0.12, art.height + 0.12, 0.08, 24, 16]} />
      </mesh>
      
      {/* 3. The Canvas */}
      <mesh position={[0, 0, 0.041]} material={artMat}>
        <planeGeometry args={[art.width, art.height, 24, 16]} />
      </mesh>

      {/* 4. The Gallery Spotlight */}
      <spotLight 
        position={[0, 1.5, 1]} 
        target-position={[0, 0, 0]} 
        angle={0.6} 
        penumbra={1} 
        intensity={2} 
        color="#FFE8BC" 
      />

      {/* 5. Label */}
      <Text 
        ref={textRef}
        position={[0, -art.height / 2 - 0.25, 0.05]} 
        fontSize={0.12} 
        color="#4a4340"
        anchorX="center"
        anchorY="middle"
        fillOpacity={isSettled ? 1 : 0} 
      >
        {art.id}
      </Text>
    </group>
  );
};