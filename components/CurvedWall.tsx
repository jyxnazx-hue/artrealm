import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { useGalleryGlbParts } from './galleryGlb';
import { createPolishedOakFloorTexture } from './classicalMaterials';

interface CurvedWallProps {
  wallRadius: number;
  wallBayArc?: number;
  roomIndex?: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef?: React.MutableRefObject<number>;
}

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  wallBayArc = 0.55,
  springPosRef,
  hoveredAngleRef,
}) => {
  const bayRingRef = useRef<THREE.Group>(null);
  const hoverSpotRef = useRef<THREE.PointLight>(null);

  const glbParts = useGalleryGlbParts();
  const oakMap = useMemo(() => createPolishedOakFloorTexture(), []);

  useEffect(() => {
    return () => oakMap.dispose();
  }, [oakMap]);

  // Clone 7 adjacent Blender BayArchitecture modules (-3 .. +3) into a continuous curved gallery arc
  const bayClones = useMemo(() => {
    const src = glbParts?.bayArchitecture;
    if (!src) return [];
    return [-3, -2, -1, 0, 1, 2, 3].map((offset) => ({
      offset,
      object: src.clone(true),
    }));
  }, [glbParts]);

  const fallbackCylinderGeo = useMemo(() => {
    const arcAngle = Math.PI * 0.68;
    const thetaStart = Math.PI - arcAngle * 0.5;
    const geo = new THREE.CylinderGeometry(wallRadius, wallRadius, 4.15, 96, 1, true, thetaStart, arcAngle);
    geo.scale(-1, 1, 1);
    return geo;
  }, [wallRadius]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Rotate the curved bay ring smoothly in sync with springPosRef
    if (bayRingRef.current) {
      const fractionalBay = springPosRef.current - Math.round(springPosRef.current);
      bayRingRef.current.rotation.y = fractionalBay * wallBayArc;
    }

    // Track hovered artwork with a warm ceiling gallery spotlight
    const light = hoverSpotRef.current;
    if (light) {
      const hoverTheta = hoveredAngleRef.current;
      const theta = hoverTheta ?? 0;
      const r = wallRadius - 1.1;
      const alpha = 1 - Math.exp(-dt * 9);

      const targetX = Math.sin(theta) * r;
      const targetZ = -Math.cos(theta) * r;
      const targetIntensity = hoverTheta !== null ? 2.6 : 1.15;

      light.position.x += (targetX - light.position.x) * alpha;
      light.position.z += (targetZ - light.position.z) * alpha;
      light.position.y = 1.25;
      light.intensity += (targetIntensity - light.intensity) * alpha;
    }
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Focused gallery spotlight illuminating hovered artworks */}
      <pointLight
        ref={hoverSpotRef}
        position={[0, 1.25, -(wallRadius - 1.1)]}
        color="#FFE7B0"
        intensity={1.15}
        distance={10}
        decay={1.85}
      />

      {bayClones.length > 0 ? (
        <group ref={bayRingRef}>
          {bayClones.map(({ offset, object }) => {
            const theta = offset * wallBayArc;
            const scaleRatio = wallRadius / 15.0;
            return (
              <group
                key={`blender-bay-${offset}`}
                rotation={[0, -theta, 0]}
                scale={[scaleRatio, 1, scaleRatio]}
              >
                <primitive object={object} />
              </group>
            );
          })}
        </group>
      ) : (
        /* Graceful fallback if Blender .glb hasn't been exported yet */
        <mesh geometry={fallbackCylinderGeo} receiveShadow>
          <meshStandardMaterial color="#4B4338" roughness={0.85} side={THREE.FrontSide} />
        </mesh>
      )}

      {/* Polished Reflective Museum Floor (mirrors glowing paintings, gold frames & sunlit doorway) */}
      <mesh position={[0, -2.075, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[wallRadius + 0.5, 96]} />
        <MeshReflectorMaterial
          blur={[280, 90]}
          resolution={512}
          mixBlur={0.85}
          mixStrength={0.58}
          roughness={0.42}
          depthScale={0.8}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#3A2B1E"
          map={oakMap}
          metalness={0.16}
          mirror={0.38}
        />
      </mesh>
    </group>
  );
};