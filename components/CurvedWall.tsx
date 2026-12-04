import * as THREE from 'three';

export const CurvedWall = () => {
  return (
    <mesh position={[0, 0, 0]}>
      {/* Radius 12, height 6, wrapped around the camera */}
      <cylinderGeometry args={[12, 12, 6, 64, 1, true, -Math.PI / 2, Math.PI]} />
      <meshBasicMaterial color="#f7f4ed" side={THREE.BackSide} />
    </mesh>
  );
};