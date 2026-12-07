import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createGalleryWallMaps, createTravertineStoneMaps } from './classicalMaterials';

interface CurvedWallProps {
  wallRadius: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef: React.MutableRefObject<number>;
}

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
}) => {
  const hoverLightRef = useRef<THREE.PointLight>(null);
  const wallMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const wallHeight = 4.15;
  const arcAngle = Math.PI * 0.56;

  const wallMaps = useMemo(() => createGalleryWallMaps(), []);
  const stoneMaps = useMemo(() => createTravertineStoneMaps(), []);

  useEffect(() => {
    return () => {
      wallMaps.dispose();
      stoneMaps.dispose();
    };
  }, [wallMaps, stoneMaps]);

  const {
    cylinderGeo,
    crownFaceGeo,
    crownLipGeo,
    giltFilletGeo,
    railFaceGeo,
    railLipGeo,
    coveStripGeo,
  } = useMemo(() => {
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

    // Soft Impressionist gallery daylight gradient across the curved plaster
    const uvAttr = mainWall.attributes.uv;
    const colors = new Float32Array(uvAttr.count * 3);
    const centerTint = new THREE.Color('#FFFDF9');
    const midTint = new THREE.Color('#DDD4C4');
    const wingTint = new THREE.Color('#8E8476');
    const coveTint = new THREE.Color('#FFFBF2');
    const tmp = new THREE.Color();

    for (let i = 0; i < uvAttr.count; i++) {
      const u = uvAttr.getX(i);
      const v = uvAttr.getY(i);
      const dx = (u - 0.5) * 1.65;
      const dy = (v - 0.5) * 1.48;
      const radial = Math.min(1.4, Math.hypot(dx, dy));

      if (radial < 0.65) {
        tmp.lerpColors(centerTint, midTint, radial / 0.65);
      } else {
        tmp.lerpColors(midTint, wingTint, Math.min(1, (radial - 0.65) / 0.65));
      }

      if (v > 0.88) {
        const coveFactor = ((v - 0.88) / 0.12) * 0.24;
        tmp.lerp(coveTint, coveFactor);
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    mainWall.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const crownFace = new THREE.CylinderGeometry(
      wallRadius - 0.075,
      wallRadius - 0.075,
      0.1,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    crownFace.scale(-1, 1, 1);

    const crownLip = new THREE.RingGeometry(
      wallRadius - 0.075,
      wallRadius,
      96,
      1,
      ringStart,
      arcAngle
    );

    // Delicate antique champagne-gilt bead running along the lower edge of the crown molding
    const giltFillet = new THREE.CylinderGeometry(
      wallRadius - 0.078,
      wallRadius - 0.078,
      0.014,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    giltFillet.scale(-1, 1, 1);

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

    const railFace = new THREE.CylinderGeometry(
      wallRadius - 0.04,
      wallRadius - 0.04,
      0.048,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    railFace.scale(-1, 1, 1);

    const railLip = new THREE.RingGeometry(
      wallRadius - 0.04,
      wallRadius,
      96,
      1,
      ringStart,
      arcAngle
    );

    return {
      cylinderGeo: mainWall,
      crownFaceGeo: crownFace,
      crownLipGeo: crownLip,
      giltFilletGeo: giltFillet,
      railFaceGeo: railFace,
      railLipGeo: railLip,
      coveStripGeo: coveStrip,
    };
  }, [wallRadius, wallHeight, arcAngle]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    const uvOffsetX = springPosRef.current * 0.56;
    wallMaps.albedoMap.offset.x = uvOffsetX;
    wallMaps.normalMap.offset.x = uvOffsetX;
    wallMaps.roughnessMap.offset.x = uvOffsetX;

    if (wallMatRef.current) {
      const shade = 1 - Math.min(0.2, Math.max(0, doorwayLightDipRef.current));
      wallMatRef.current.color.setRGB(shade, shade, shade);
    }

    const light = hoverLightRef.current;
    if (light) {
      const hoverTheta = hoveredAngleRef.current;
      const targetIntensity = hoverTheta !== null ? 1.85 : 0.35;
      const theta = hoverTheta ?? 0;
      const r = wallRadius - 0.95;

      const alpha = 1 - Math.exp(-dt * 8.5);
      const targetX = Math.sin(theta) * r;
      const targetZ = -Math.cos(theta) * r;

      light.position.x += (targetX - light.position.x) * alpha;
      light.position.z += (targetZ - light.position.z) * alpha;
      light.position.y = 0.45;
      light.intensity += (targetIntensity - light.intensity) * alpha;
    }
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Main concave lime-plaster & subtle Rococo boiserie wall */}
      <mesh geometry={cylinderGeo} receiveShadow>
        <meshStandardMaterial
          ref={wallMatRef}
          map={wallMaps.albedoMap}
          normalMap={wallMaps.normalMap}
          normalScale={new THREE.Vector2(0.38, 0.38)}
          roughnessMap={wallMaps.roughnessMap}
          roughness={0.9}
          metalness={0.02}
          vertexColors
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Soft gallery spotlight pool behind hovered artwork */}
      <pointLight
        ref={hoverLightRef}
        position={[0, 0.45, -(wallRadius - 0.95)]}
        color="#FFF5E0"
        intensity={0.35}
        distance={7.5}
        decay={2}
      />

      {/* Warm cove-light line at upper ceiling junction */}
      <mesh geometry={coveStripGeo} position={[0, wallHeight * 0.5 - 0.014, 0]}>
        <meshBasicMaterial color="#FFF8EA" />
      </mesh>

      {/* Smooth pale limestone crown cornice */}
      <mesh geometry={crownFaceGeo} position={[0, wallHeight * 0.5 - 0.075, 0]}>
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.3, 0.3)}
          roughness={0.82}
          color="#EFE9DD"
        />
      </mesh>
      <mesh geometry={giltFilletGeo} position={[0, wallHeight * 0.5 - 0.125, 0]}>
        <meshStandardMaterial color="#C8B48A" roughness={0.48} metalness={0.35} />
      </mesh>
      <mesh
        geometry={crownLipGeo}
        position={[0, wallHeight * 0.5 - 0.13, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          roughness={0.85}
          color="#D5CEC0"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Smooth horizontal picture rail ~0.4m below ceiling */}
      <mesh geometry={railFaceGeo} position={[0, wallHeight * 0.5 - 0.42, 0]}>
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.3, 0.3)}
          roughness={0.82}
          color="#E7E0D3"
        />
      </mesh>
      <mesh
        geometry={railLipGeo}
        position={[0, wallHeight * 0.5 - 0.444, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          roughness={0.86}
          color="#C9C0B0"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Airy French limestone ceiling band */}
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
        <meshStandardMaterial color="#8F8679" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>

      {/* Pale honed limestone gallery floor band */}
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
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.3, 0.3)}
          roughness={0.86}
          color="#867D70"
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};