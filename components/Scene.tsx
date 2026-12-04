import { CurvedWall } from './CurvedWall';
import { Artwork } from './Artwork';
import * as THREE from 'three';

export const Scene = () => {
  return (
    <>
      <ambientLight intensity={1.5} color="#ffffff" />
      
      {/* The Cream Wall */}
      <CurvedWall />

      {/* 3 Artworks (Landscape) */}
      <Artwork angle={-0.25} />
      <Artwork angle={0} />
      <Artwork angle={0.25} />

      {/* Top Dark Band (Ceiling) - Curves along with the wall */}
      <mesh position={[0, 4, 0]}>
        <cylinderGeometry args={[12, 12, 4, 64, 1, true, -Math.PI / 2, Math.PI]} />
        <meshBasicMaterial color="#6b635e" side={THREE.BackSide} />
      </mesh>

      {/* Bottom Dark Band (Floor) - Curves along with the wall */}
      <mesh position={[0, -4, 0]}>
        <cylinderGeometry args={[12, 12, 4, 64, 1, true, -Math.PI / 2, Math.PI]} />
        <meshBasicMaterial color="#6b635e" side={THREE.BackSide} />
      </mesh>
    </>
  );
};