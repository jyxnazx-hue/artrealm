import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createGalleryWallMaps, createMarblePilasterMaps } from './classicalMaterials';

interface CurvedWallProps {
  wallRadius: number;
  roomIndex: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef: React.MutableRefObject<number>;
}

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  roomIndex,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
}) => {
  const hoverLightRef = useRef<THREE.PointLight>(null);
  const wallMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const wallHeight = 4.15;
  const arcAngle = Math.PI * 0.56;

  const wallMaps = useMemo(() => createGalleryWallMaps(roomIndex), [roomIndex]);
  const stoneMaps = useMemo(() => createMarblePilasterMaps(), []);

  useEffect(() => {
    return () => wallMaps.dispose();
  }, [wallMaps]);

  useEffect(() => {
    return () => stoneMaps.dispose();
  }, [stoneMaps]);

  const { cylinderGeo, crownFaceGeo, crownLipGeo, coveStripGeo } = useMemo(() => {
    const thetaStart = Math.PI - arcAngle * 0.5;
    const ringStart = Math.PI * 0.5 - arcAngle * 0.5;

    const mainWall = new THREE.CylinderGeometry(
      wallRadius,
      wallRadius,
      wallHeight,
      96,
      24,
      true,
      thetaStart,
      arcAngle
    );
    mainWall.scale(-1, 1, 1);

    // Warm gallery spotlight falloff toward outer wings while keeping the mottled cream stage bright
    const uvAttr = mainWall.attributes.uv;
    const colors = new Float32Array(uvAttr.count * 3);
    const centerTint = new THREE.Color('#FFFFFF');
    const midTint = new THREE.Color('#F3EAD8');
    const wingTint = new THREE.Color('#B5A48A');
    const tmp = new THREE.Color();

    for (let i = 0; i < uvAttr.count; i++) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      const dx = (u - 0.5) * 1.55;
      const dy = (v - 0.5) * 1.38;
      const radial = Math.min(1.4, Math.hypot(dx, dy));

      if (radial < 0.72) {
        tmp.lerpColors(centerTint, midTint, radial / 0.72);
      } else {
        tmp.lerpColors(midTint, wingTint, Math.min(1, (radial - 0.72) / 0.68));
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    mainWall.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const crownFace = new THREE.CylinderGeometry(
      wallRadius - 0.085,
      wallRadius - 0.085,
      0.11,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    crownFace.scale(-1, 1, 1);

    const crownLip = new THREE.RingGeometry(
      wallRadius - 0.085,
      wallRadius,
      96,
      1,
      ringStart,
      arcAngle
    );

    const coveStrip = new THREE.CylinderGeometry(
      wallRadius - 0.018,
      wallRadius - 0.018,
      0.022,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    coveStrip.scale(-1, 1, 1);

    return {
      cylinderGeo: mainWall,
      crownFaceGeo: crownFace,
      crownLipGeo: crownLip,
      coveStripGeo: coveStrip,
    };
  }, [wallRadius, wallHeight, arcAngle]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Aligns one full walnut-and-gold architectural surround per bay (arcAngle / wallBayArc ≈ 3.2 bays across arc)
    const baysPerArc = arcAngle / 0.55;
    wallMaps.albedoMap.repeat.set(baysPerArc, 1);
    wallMaps.normalMap.repeat.set(baysPerArc, 1);
    wallMaps.roughnessMap.repeat.set(baysPerArc, 1);

    const uvOffsetX = springPosRef.current - baysPerArc * 0.5 + 0.5;
    wallMaps.albedoMap.offset.x = uvOffsetX;
    wallMaps.normalMap.offset.x = uvOffsetX;
    wallMaps.roughnessMap.offset.x = uvOffsetX;

    if (wallMatRef.current) {
      const shade = 1 - Math.min(0.16, Math.max(0, doorwayLightDipRef.current));
      wallMatRef.current.color.setRGB(shade, shade, shade);
    }

    const light = hoverLightRef.current;
    if (light) {
      const hoverTheta = hoveredAngleRef.current;
      const targetIntensity = hoverTheta !== null ? 2.4 : 0.9;
      const theta = hoverTheta ?? 0;
      const r = wallRadius - 1.1;

      const alpha = 1 - Math.exp(-dt * 9);
      const targetX = Math.sin(theta) * r;
      const targetZ = -Math.cos(theta) * r;

      light.position.x += (targetX - light.position.x) * alpha;
      light.position.z += (targetZ - light.position.z) * alpha;
      light.position.y = 0.65;
      light.intensity += (targetIntensity - light.intensity) * alpha;
    }
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Main concave mottled cream-plaster stage inside walnut surround */}
      <mesh geometry={cylinderGeo} receiveShadow>
        <meshStandardMaterial
          ref={wallMatRef}
          map={wallMaps.albedoMap}
          normalMap={wallMaps.normalMap}
          normalScale={new THREE.Vector2(0.75, 0.75)}
          roughnessMap={wallMaps.roughnessMap}
          roughness={0.82}
          metalness={0.04}
          vertexColors
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Focused gallery spotlight illuminating hovered artworks */}
      <pointLight
        ref={hoverLightRef}
        position={[0, 0.65, -(wallRadius - 1.1)]}
        color="#FFF6E5"
        intensity={0.9}
        distance={9.0}
        decay={1.9}
      />

      {/* Warm cove-light line at upper cornice */}
      <mesh geometry={coveStripGeo} position={[0, wallHeight * 0.5 - 0.014, 0]}>
        <meshBasicMaterial color="#FFF8EA" />
      </mesh>

      {/* Molded Cream-Marble Crown Cornice */}
      <mesh geometry={crownFaceGeo} position={[0, wallHeight * 0.5 - 0.075, 0]}>
        <meshStandardMaterial map={stoneMaps.albedoMap} roughness={0.76} color="#F3EBDC" />
      </mesh>
      <mesh
        geometry={crownLipGeo}
        position={[0, wallHeight * 0.5 - 0.14, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          roughness={0.8}
          color="#D2C2A8"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Warm Architectural Ceiling Band */}
      <mesh position={[0, wallHeight * 0.5 + 0.005, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry
          args={[
            Math.max(1, wallRadius - 9),
            wallRadius + 0.6,
            72,
            1,
            Math.PI * 0.5 - arcAngle * 0.65,
            arcAngle * 1.3,
          ]}
        />
        <meshStandardMaterial color="#4A3A2B" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Warm Parquet-Oak & Limestone Museum Floor Band */}
      <mesh position={[0, -wallHeight * 0.5 - 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry
          args={[
            Math.max(1, wallRadius - 9),
            wallRadius + 0.6,
            72,
            1,
            Math.PI * 0.5 - arcAngle * 0.65,
            arcAngle * 1.3,
          ]}
        />
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          roughness={0.78}
          color="#6E5740"
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};