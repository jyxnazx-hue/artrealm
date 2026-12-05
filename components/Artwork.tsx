import * as THREE from 'three';

interface ArtworkProps {
  angle: number;
  width: number;
  height: number;
  isFocused: boolean;
}

const RADIUS = 12;

export const Artwork = ({ angle, width, height, isFocused }: ArtworkProps) => {
  const x = Math.sin(angle) * RADIUS;
  const z = Math.cos(angle) * RADIUS + 12; 
  const rotationY = angle - Math.PI; 

  return (
    <group position={[x, 1.5, z]} rotation={[0, rotationY, 0]}>
      
      <mesh position={[0, -height / 2 - 0.05, -0.01]}>
        <planeGeometry args={[width + 0.2, 0.4]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.3} depthWrite={false} />
      </mesh>

      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[width * 1.8, height * 1.8]} />
        <meshBasicMaterial 
          color="#FFF6E5" 
          transparent 
          opacity={isFocused ? 0.15 : 0.02} 
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[width + 0.1, height + 0.1, 0.06]} />
        <meshStandardMaterial color="#2E2018" roughness={0.6} metalness={0.1} />
      </mesh>

      <mesh position={[0, 0, 0.035]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#FDFBF7" toneMapped={false} />
      </mesh>
      
    </group>
  );
};