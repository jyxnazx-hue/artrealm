import * as THREE from 'three';

export const Artwork = ({ angle }: { angle: number }) => {
  // Landscape ratio
  const width = 2.4;
  const height = 1.6;

  // Place on the 12m wall
  const wallRadius = 11.9; 
  const x = Math.sin(angle) * wallRadius;
  const z = Math.cos(angle) * wallRadius;
  
  // Face the center (0,0,0)
  const rotationY = angle + Math.PI; 

  return (
    <group position={[x, 0, z]} rotation={[0, rotationY, 0]}>
      
      {/* 1. The Dark Frame */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[width + 0.1, height + 0.1, 0.05]} />
        <meshBasicMaterial color="#4a4340" />
      </mesh>

      {/* 2. The Canvas Interior */}
      <mesh position={[0, 0, 0.03]}>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#f0ebe1" />
      </mesh>
      
    </group>
  );
};