import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createPillarStoneMaps } from './classicalMaterials';

interface PillarProps {
  globalBayEdge: number;
  roomIndex?: number;
  springWallRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
}

export const Pillar: React.FC<PillarProps> = ({
  globalBayEdge,
  springWallRef,
  wallRadius,
  wallBayArc,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const stoneMaps = useMemo(() => createPillarStoneMaps(), []);

  useEffect(() => {
    return () => stoneMaps.dispose();
  }, [stoneMaps]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;

    const bayOffset = globalBayEdge - springWallRef.current;
    const theta = bayOffset * wallBayArc;

    group.visible = Math.abs(bayOffset) <= 2.1;
    if (!group.visible) return;

    const r = wallRadius - 0.12;
    group.position.x = Math.sin(theta) * r;
    group.position.z = wallRadius - Math.cos(theta) * r;
    group.position.y = 1.5;
    group.rotation.y = -theta;
  });

  const shaftW = 0.30;
  const shaftH = 3.62;
  const shaftD = 0.20;

  return (
    <group ref={groupRef}>
      {/* Soft warm-brown wall contact shadow */}
      <mesh position={[0.014, 0, -0.05]}>
        <planeGeometry args={[0.36, 4.18]} />
        <meshBasicMaterial color="#4A3B2B" transparent opacity={0.22} depthWrite={false} />
      </mesh>

      {/* Outer Warm Sandstone Pilaster Frame */}
      <mesh position={[0, -0.01, 0.032]}>
        <boxGeometry args={[shaftW + 0.04, shaftH + 0.04, shaftD * 0.72]} />
        <meshBasicMaterial color="#9E8B70" toneMapped={false} />
      </mesh>

      {/* Main Carved Sandstone Pilaster Shaft (clearly visible, matching image_e1bb26.jpg) */}
      <mesh position={[0, -0.01, 0.052]}>
        <boxGeometry args={[shaftW, shaftH, shaftD]} />
        <meshBasicMaterial map={stoneMaps.albedoMap} color="#D4C3A7" toneMapped={false} />
      </mesh>

      {/* Lit Left Edge Bevel & Shaded Right Edge Bevel for 3D Depth */}
      <mesh position={[-shaftW * 0.5 + 0.008, -0.01, 0.153]}>
        <planeGeometry args={[0.016, shaftH]} />
        <meshBasicMaterial color="#E2D3B8" toneMapped={false} />
      </mesh>
      <mesh position={[shaftW * 0.5 - 0.008, -0.01, 0.153]}>
        <planeGeometry args={[0.016, shaftH]} />
        <meshBasicMaterial color="#A8957A" toneMapped={false} />
      </mesh>

      {/* 3 Classical Flutes with Warm Lit Fillets & Shaded Channels */}
      {[-0.072, 0, 0.072].map((fx, i) => (
        <group key={i} position={[fx, -0.01, 0.154]}>
          <mesh>
            <planeGeometry args={[0.022, shaftH - 0.26]} />
            <meshBasicMaterial color="#87745A" toneMapped={false} />
          </mesh>
          <mesh position={[-0.013, 0, 0.001]}>
            <planeGeometry args={[0.005, shaftH - 0.26]} />
            <meshBasicMaterial color="#E2D3B8" toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* Classical Capital with Muted Antique-Gold Astragals */}
      <mesh position={[0, 1.80, 0.06]}>
        <boxGeometry args={[0.35, 0.022, 0.23]} />
        <meshBasicMaterial color="#B89A64" toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.87, 0.068]}>
        <boxGeometry args={[0.40, 0.10, 0.27]} />
        <meshBasicMaterial color="#CEBC9F" toneMapped={false} />
      </mesh>
      <mesh position={[0, 1.93, 0.074]}>
        <boxGeometry args={[0.43, 0.02, 0.29]} />
        <meshBasicMaterial color="#C8AA72" toneMapped={false} />
      </mesh>
      <mesh position={[0, 2.00, 0.082]}>
        <boxGeometry args={[0.48, 0.095, 0.32]} />
        <meshBasicMaterial color="#D8C7AB" toneMapped={false} />
      </mesh>

      {/* Stepped Sandstone & Warm Brown Base Plinth */}
      <mesh position={[0, -1.83, 0.06]}>
        <boxGeometry args={[0.35, 0.022, 0.23]} />
        <meshBasicMaterial color="#B89A64" toneMapped={false} />
      </mesh>
      <mesh position={[0, -1.88, 0.065]}>
        <boxGeometry args={[0.38, 0.075, 0.25]} />
        <meshBasicMaterial color="#BFA98B" toneMapped={false} />
      </mesh>
      <mesh position={[0, -1.96, 0.075]}>
        <boxGeometry args={[0.44, 0.09, 0.29]} />
        <meshBasicMaterial color="#8A765C" toneMapped={false} />
      </mesh>
      <mesh position={[0, -2.06, 0.085]}>
        <boxGeometry args={[0.49, 0.11, 0.32]} />
        <meshBasicMaterial color="#594836" toneMapped={false} />
      </mesh>
    </group>
  );
};