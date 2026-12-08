import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createGalleryWallMaps, createLimestoneMaps } from './classicalMaterials';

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
  const stoneMaps = useMemo(() => createLimestoneMaps(), []);

  useEffect(() => {
    return () => wallMaps.dispose();
  }, [wallMaps]);

  useEffect(() => {
    return () => stoneMaps.dispose();
  }, [stoneMaps]);

  const {
    cylinderGeo,
    crownFaceGeo,
    crownLipGeo,
    giltTrimGeo,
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

    // Luminous Sunlit Cream-Ivory Center -> Warm Golden-Bronze Wings
    const uvAttr = mainWall.attributes.uv;
    const colors = new Float32Array(uvAttr.count * 3);
    const centerTint = new THREE.Color('#FFFFFF');
    const midTint = new THREE.Color('#EFE2CA');
    const wingTint = new THREE.Color('#967F62');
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
        tmp.lerpColors(midTint, wingTint, Math.min(1, (radial - 0.65) / 0.72));
      }

      if (v > 0.89) {
        const coveFactor = ((v - 0.89) / 0.11) * 0.3;
        tmp.lerp(coveTint, coveFactor);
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

    const giltTrim = new THREE.CylinderGeometry(
      wallRadius - 0.088,
      wallRadius - 0.088,
      0.018,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    giltTrim.scale(-1, 1, 1);

    const coveStrip = new THREE.CylinderGeometry(
      wallRadius - 0.018,
      wallRadius - 0.018,
      0.024,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    coveStrip.scale(-1, 1, 1);

    const railFace = new THREE.CylinderGeometry(
      wallRadius - 0.045,
      wallRadius - 0.045,
      0.05,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    railFace.scale(-1, 1, 1);

    const railLip = new THREE.RingGeometry(
      wallRadius - 0.045,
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
      giltTrimGeo: giltTrim,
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
      const targetIntensity = hoverTheta !== null ? 2.6 : 1.05;
      const theta = hoverTheta ?? 0;
      const r = wallRadius - 1.1;

      const alpha = 1 - Math.exp(-dt * 9);
      const targetX = Math.sin(theta) * r;
      const targetZ = -Math.cos(theta) * r;

      light.position.x += (targetX - light.position.x) * alpha;
      light.position.z += (targetZ - light.position.z) * alpha;
      light.position.y = 0.6;
      light.intensity += (targetIntensity - light.intensity) * alpha;
    }
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Main concave sunlit cream-ivory stucco & carved relief wall */}
      <mesh geometry={cylinderGeo} receiveShadow>
        <meshStandardMaterial
          ref={wallMatRef}
          map={wallMaps.albedoMap}
          normalMap={wallMaps.normalMap}
          normalScale={new THREE.Vector2(0.65, 0.65)}
          roughnessMap={wallMaps.roughnessMap}
          roughness={0.82}
          metalness={0.02}
          vertexColors
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Warm museum gallery wash spotlight */}
      <pointLight
        ref={hoverLightRef}
        position={[0, 0.6, -(wallRadius - 1.1)]}
        color="#FFF5E2"
        intensity={1.05}
        distance={9.5}
        decay={1.8}
      />

      {/* Warm cove-light filament at upper ceiling junction */}
      <mesh geometry={coveStripGeo} position={[0, wallHeight * 0.5 - 0.014, 0]}>
        <meshBasicMaterial color="#FFF8EA" />
      </mesh>

      {/* Molded cream-travertine crown cornice */}
      <mesh geometry={crownFaceGeo} position={[0, wallHeight * 0.5 - 0.075, 0]}>
        <meshStandardMaterial map={stoneMaps.albedoMap} roughness={0.76} color="#F5ECDC" />
      </mesh>
      <mesh geometry={giltTrimGeo} position={[0, wallHeight * 0.5 - 0.132, 0]}>
        <meshStandardMaterial color="#B89860" roughness={0.45} metalness={0.38} />
      </mesh>
      <mesh
        geometry={crownLipGeo}
        position={[0, wallHeight * 0.5 - 0.14, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          roughness={0.8}
          color="#D8C8AE"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Horizontal picture rail ~0.4m below ceiling */}
      <mesh geometry={railFaceGeo} position={[0, wallHeight * 0.5 - 0.42, 0]}>
        <meshStandardMaterial map={stoneMaps.albedoMap} roughness={0.78} color="#EFE3CE" />
      </mesh>
      <mesh
        geometry={railLipGeo}
        position={[0, wallHeight * 0.5 - 0.445, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          roughness={0.82}
          color="#C2B094"
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Warm espresso-umber coffered ceiling band */}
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
        <meshStandardMaterial color="#4A3B2D" roughness={0.9} side={THREE.DoubleSide} />
      </mesh>

      {/* Warm walnut-umber gallery floor band */}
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
          roughness={0.84}
          color="#46382B"
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};