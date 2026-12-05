import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const RADIUS = 5.4;
const SPACING = 0.3; 

interface ArtworkProps {
  id: number;
  spring: React.MutableRefObject<{ x: number; v: number }>;
  width: number;
  height: number;
}

export const Artwork = ({ id, spring, width, height }: ArtworkProps) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    if (!groupRef.current) return;

    const relativeIndex = id - spring.current.x;
    
    // Culling: Only show if within +/- 5 spots
    if (Math.abs(relativeIndex) > 5) {
      groupRef.current.visible = false;
      return;
    }
    groupRef.current.visible = true;

    const angle = relativeIndex * SPACING;
    
    // Math to place exactly on the concave wall
    const x = Math.sin(angle) * RADIUS;
    const z = RADIUS - Math.cos(angle) * RADIUS;

    groupRef.current.position.set(x, 1.5, z);
    // Rotate to face the camera
    groupRef.current.rotation.set(0, angle, 0);
  });

  return (
    <group ref={groupRef}>
      {/* Contact Shadow */}
      <mesh position={[0, -height / 2 - 0.05, -0.01]}>
        <planeGeometry args={[width + 0.2, 0.4]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.4} depthWrite={false} />
      </mesh>

      {/* Soft Gallery Glow */}
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[width * 1.8, height * 1.8]} />
        <meshBasicMaterial 
          color="#FFF6E5" 
          transparent 
          opacity={0.08} 
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Physical Frame */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[width + 0.1, height + 0.1, 0.06]} />
        <meshStandardMaterial color="#2E2018" roughness={0.6} metalness={0.1} />
      </mesh>

      {/* The Canvas */}
      <mesh position={[0, 0, 0.035]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#FDFBF7" toneMapped={false} />
      </mesh>
    </group>
  );
};