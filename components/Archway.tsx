import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export const Archway = () => {
  const groupRef = useRef<THREE.Group>(null);

  // Very subtle breathing effect for the spotlight frame
  useFrame((state) => {
    if (groupRef.current) {
      const t = state.clock.elapsedTime;
      groupRef.current.scale.x = 1 + Math.sin(t * 0.5) * 0.002;
      groupRef.current.scale.y = 1 + Math.sin(t * 0.5) * 0.002;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0.5, -10.5]}>
      {/* The Left Pillar */}
      <mesh position={[-2.5, 0, 0]}>
        <boxGeometry args={[0.4, 5, 0.4]} />
        <meshStandardMaterial color="#E3D8C3" roughness={0.8} />
      </mesh>
      
      {/* The Right Pillar */}
      <mesh position={[2.5, 0, 0]}>
        <boxGeometry args={[0.4, 5, 0.4]} />
        <meshStandardMaterial color="#E3D8C3" roughness={0.8} />
      </mesh>

      {/* The Top Arch Frame */}
      <mesh position={[0, 2.5, 0]}>
        <torusGeometry args={[2.5, 0.2, 16, 32, Math.PI]} />
        <meshStandardMaterial color="#E3D8C3" roughness={0.8} />
      </mesh>

      {/* The Center Spotlight (Illuminating the artwork) */}
      <spotLight
        position={[0, 2.5, 2]}
        angle={0.4}
        penumbra={1}
        intensity={5}
        color="#FFF6E5"
        castShadow
      />
    </group>
  );
};