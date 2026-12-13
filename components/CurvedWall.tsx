import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createPillarStoneMaps,
  createPolishedParquetMaps,
  createWallPlasterMaps,
} from './classicalMaterials';

interface CurvedWallProps {
  wallRadius: number;
  wallBayArc?: number;
  roomIndex?: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef?: React.MutableRefObject<number>;
  doorwayGlobalWalls?: number[];
}

function buildSweptMouldingGeometry(
  wallRadius: number,
  arcAngle: number,
  profile: [number, number][],
  radialSegments = 96
): THREE.BufferGeometry {
  const thetaStart = Math.PI - arcAngle * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ringCount = radialSegments + 1;
  const profCount = profile.length;

  for (let i = 0; i < ringCount; i++) {
    const u = i / radialSegments;
    const theta = thetaStart + u * arcAngle;
    const sinT = -Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let j = 0; j < profCount; j++) {
      const [inset, py] = profile[j];
      const r = wallRadius - inset;
      positions.push(sinT * r, py, cosT * r);
      uvs.push(u * 8, j / Math.max(1, profCount - 1));
    }
  }

  for (let i = 0; i < radialSegments; i++) {
    for (let j = 0; j < profCount - 1; j++) {
      const a = i * profCount + j;
      const b = (i + 1) * profCount + j;
      const c = (i + 1) * profCount + (j + 1);
      const d = i * profCount + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  wallBayArc = 0.50,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
  doorwayGlobalWalls = [4, 9],
}) => {
  const bayTrimGroupRef = useRef<THREE.Group>(null);
  const hoverSpotRef = useRef<THREE.PointLight>(null);

  const wallHeight = 4.12;
  const arcAngle = Math.PI * 0.68;
  const halfH = wallHeight * 0.5;

  const plasterMaps = useMemo(() => createWallPlasterMaps(), []);
  const stoneMaps = useMemo(() => createPillarStoneMaps(), []);
  const parquetMaps = useMemo(() => createPolishedParquetMaps(), []);

  useEffect(() => {
    return () => {
      plasterMaps.dispose();
      stoneMaps.dispose();
      parquetMaps.dispose();
    };
  }, [plasterMaps, stoneMaps, parquetMaps]);

  const shaderUniforms = useMemo(
    () => ({
      uScrollPhase: { value: 0 },
      uArcAngle: { value: arcAngle },
      uBayArc: { value: wallBayArc },
      uHoverU: { value: 0.5 },
      uHoverActive: { value: 0 },
      uDoorwayShade: { value: 1 },
      uDoorway1: { value: doorwayGlobalWalls[0] ?? 4 },
      uDoorway2: { value: doorwayGlobalWalls[1] ?? 9 },
    }),
    [arcAngle, wallBayArc, doorwayGlobalWalls]
  );

  // Warm Creamish-Ivory & Sandstone Mineral Plaster (isotropic grain, zero horizontal stripes)
  const plasterMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: plasterMaps.albedoMap,
      normalMap: plasterMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: plasterMaps.roughnessMap,
      roughness: 0.80,
      metalness: 0.02,
      side: THREE.FrontSide,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uScrollPhase = shaderUniforms.uScrollPhase;
      shader.uniforms.uArcAngle = shaderUniforms.uArcAngle;
      shader.uniforms.uBayArc = shaderUniforms.uBayArc;
      shader.uniforms.uHoverU = shaderUniforms.uHoverU;
      shader.uniforms.uHoverActive = shaderUniforms.uHoverActive;
      shader.uniforms.uDoorwayShade = shaderUniforms.uDoorwayShade;
      shader.uniforms.uDoorway1 = shaderUniforms.uDoorway1;
      shader.uniforms.uDoorway2 = shaderUniforms.uDoorway2;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec2 vWallUv;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vWallUv = uv;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec2 vWallUv;
           uniform float uScrollPhase;
           uniform float uArcAngle;
           uniform float uBayArc;
           uniform float uHoverU;
           uniform float uHoverActive;
           uniform float uDoorwayShade;
           uniform float uDoorway1;
           uniform float uDoorway2;`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           float u = vWallUv.x;
           float v = vWallUv.y;

           float theta = (u - 0.5) * uArcAngle;
           float globalBay = (theta / uBayArc) + uScrollPhase;

           // Keep doorway opening clear
           float d1 = abs(globalBay - uDoorway1);
           float d2 = abs(globalBay - uDoorway2);
           float nearestDoorDist = min(d1, d2);
           if (nearestDoorDist < 0.22 && v < 0.72) {
             discard;
           }

           // Subtle isotropic mineral lime grain
           float grainMod = 0.96 + (diffuseColor.r - 0.84) * 0.22;

           // Warm creamish-sandstone & toasted brown museum palette (image_0b1ccb.jpg & image_0b1c8b.jpg)
           vec3 creamSandMid  = vec3(0.835, 0.776, 0.682); // #D5C6AE warm creamish plaster
           vec3 warmSpotCream = vec3(0.925, 0.878, 0.796); // #ECE0CB 3200K warm spotlight
           vec3 warmEdgeTaupe = vec3(0.655, 0.580, 0.475); // #A79479 soft warm brown edge

           float topCoveWash = smoothstep(0.46, 0.92, v);
           vec3 col = mix(creamSandMid, warmSpotCream, topCoveWash * 0.30) * grainMod;

           // Soft overhead gallery spotlight pools above each of the 3 works
           float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;
           float slots[3];
           slots[0] = -0.160;
           slots[1] = 0.0;
           slots[2] = 0.160;

           float spotPool = 0.0;
           if (nearestDoorDist > 0.48) {
             for (int i = 0; i < 3; i++) {
               float halfW = (i == 1) ? 0.118 : 0.105;
               float ex = (localBayTheta - slots[i]) / halfW;
               float taper = mix(0.68, 1.15, smoothstep(0.90, 0.34, v));
               float ey = (v - 0.56) / 0.34;
               float d = length(vec2(ex / taper, ey));
               spotPool = max(spotPool, exp(-d * d * 1.95));
             }
           }

           float hoverTheta = (uHoverU - 0.5) * uArcAngle;
           float hEx = (theta - hoverTheta) / 0.115;
           float hEy = (v - 0.54) / 0.30;
           float hoverPool = exp(-(hEx * hEx + hEy * hEy) * 2.1) * uHoverActive;

           col = mix(col, warmSpotCream * grainMod, clamp(spotPool * 0.44 + hoverPool * 0.24, 0.0, 0.66));

           // Soft warm brown falloff toward outer edges (so curved wall continues visibly past columns)
           float edgeDist = abs(u - 0.5) * 2.0;
           float edgeFalloff = smoothstep(0.56, 1.05, edgeDist);
           col = mix(col, warmEdgeTaupe, edgeFalloff * 0.42);

           // Lower Wainscot Dado (0.80m = v 0.194) with Creamish Panels & Warm Walnut Surround
           float dadoTopV = 0.194;
           float skirtTopV = 0.036;

           if (v < dadoTopV) {
             float subPanel = fract(globalBay * 3.0);
             float inX = smoothstep(0.08, 0.11, subPanel) * smoothstep(0.92, 0.89, subPanel);
             float inY = smoothstep(0.054, 0.068, v) * smoothstep(0.174, 0.160, v);
             float panelInset = inX * inY;

             vec3 dadoBrownFrame = vec3(0.490, 0.388, 0.282); // #7D6348 warm brown rail
             vec3 dadoCreamPanel = vec3(0.765, 0.702, 0.604); // #C3B39A creamish inset panel
             float railAo = exp(-max(0.0, dadoTopV - v) * 140.0) * 0.20;
             col = mix(dadoBrownFrame, dadoCreamPanel, panelInset) * (1.0 - railAo) * (1.0 - edgeFalloff * 0.22);
           }

           // Rich Warm Walnut Baseboard (#422D1B)
           float onSkirt = smoothstep(skirtTopV + 0.003, skirtTopV - 0.003, v);
           col = mix(col, vec3(0.259, 0.176, 0.106), onSkirt);

           // Crevice shadow under crown cornice
           float corniceAo = exp(-max(0.0, 0.93 - v) * 110.0) * step(v, 0.93) * 0.18;
           col *= (1.0 - corniceAo);

           diffuseColor.rgb = col * uDoorwayShade;`
        );
    };

    mat.customProgramCacheKey = () => 'artrealm-isotropic-cream-boiserie-v8';
    return mat;
  }, [plasterMaps, shaderUniforms]);

  useEffect(() => {
    return () => plasterMaterial.dispose();
  }, [plasterMaterial]);

  const {
    cylinderGeo,
    crownCorniceGeo,
    giltFriezeBandGeo,
    chairRailGeo,
    ceilingBandGeo,
    floorBandGeo,
  } = useMemo(() => {
    const thetaStart = Math.PI - arcAngle * 0.5;
    const ringStart = Math.PI * 0.5 - arcAngle * 0.65;

    const mainWall = new THREE.CylinderGeometry(
      wallRadius,
      wallRadius,
      wallHeight,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    mainWall.scale(-1, 1, 1);

    const crownCornice = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH],
      [0.14, halfH],
      [0.14, halfH - 0.045],
      [0.105, halfH - 0.065],
      [0.105, halfH - 0.105],
      [0.06, halfH - 0.135],
      [0.0, halfH - 0.155],
    ]);

    const giltFriezeBand = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH - 0.20],
      [0.032, halfH - 0.208],
      [0.04, halfH - 0.222],
      [0.032, halfH - 0.236],
      [0.0, halfH - 0.244],
    ]);

    const dadoY = -halfH + 0.80;
    const chairRail = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, dadoY + 0.032],
      [0.05, dadoY + 0.024],
      [0.062, dadoY],
      [0.05, dadoY - 0.024],
      [0.0, dadoY - 0.032],
    ]);

    const innerR = Math.max(1, wallRadius - 7.5);
    const ceilingBand = new THREE.RingGeometry(
      innerR,
      wallRadius + 0.5,
      72,
      1,
      ringStart,
      arcAngle * 1.3
    );

    const floorBand = new THREE.RingGeometry(
      innerR,
      wallRadius + 0.5,
      72,
      1,
      ringStart,
      arcAngle * 1.3
    );

    return {
      cylinderGeo: mainWall,
      crownCorniceGeo: crownCornice,
      giltFriezeBandGeo: giltFriezeBand,
      chairRailGeo: chairRail,
      ceilingBandGeo: ceilingBand,
      floorBandGeo: floorBand,
    };
  }, [wallRadius, wallHeight, arcAngle, halfH]);

  // Complete 4-sided raised walnut-brown & gold-leaf boiserie panel frames (all 4 sides clearly visible)
  const boiseriePanels = useMemo(() => {
    const items: { theta: number; panelW: number; panelH: number }[] = [];
    const slotThetas = [-0.160, 0.0, 0.160];
    for (let bay = -2; bay <= 2; bay++) {
      for (let s = 0; s < 3; s++) {
        const theta = bay * wallBayArc + slotThetas[s];
        const isCenter = s === 1;
        items.push({
          theta,
          panelW: isCenter ? 2.12 : 1.90,
          panelH: 2.16,
        });
      }
    }
    return items;
  }, [wallBayArc]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    shaderUniforms.uScrollPhase.value = springPosRef.current;
    shaderUniforms.uBayArc.value = wallBayArc;

    const uvOffsetX = springPosRef.current * 4.5;
    plasterMaps.albedoMap.offset.x = uvOffsetX;
    plasterMaps.normalMap.offset.x = uvOffsetX;
    plasterMaps.roughnessMap.offset.x = uvOffsetX;

    if (bayTrimGroupRef.current) {
      const fractional = springPosRef.current - Math.round(springPosRef.current);
      bayTrimGroupRef.current.rotation.y = fractional * wallBayArc;
    }

    const dip = doorwayLightDipRef?.current ?? 0;
    shaderUniforms.uDoorwayShade.value = 1 - Math.min(0.15, Math.max(0, dip));

    const hoverTheta = hoveredAngleRef.current;
    const targetActive = hoverTheta !== null ? 1 : 0;
    const targetU = hoverTheta !== null ? 0.5 + hoverTheta / arcAngle : 0.5;

    const alpha = 1 - Math.exp(-dt * 8.5);
    shaderUniforms.uHoverActive.value +=
      (targetActive - shaderUniforms.uHoverActive.value) * alpha;
    shaderUniforms.uHoverU.value += (targetU - shaderUniforms.uHoverU.value) * alpha;

    const light = hoverSpotRef.current;
    if (light) {
      const theta = hoverTheta ?? 0;
      const r = wallRadius - 1.1;
      const alphaLight = 1 - Math.exp(-dt * 9);
      light.position.x += (Math.sin(theta) * r - light.position.x) * alphaLight;
      light.position.z += (-Math.cos(theta) * r - light.position.z) * alphaLight;
      light.position.y = 1.25;
      light.intensity += ((hoverTheta !== null ? 2.3 : 1.2) - light.intensity) * alphaLight;
    }
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Main Creamish-Sandstone Plaster Wall */}
      <mesh geometry={cylinderGeo} material={plasterMaterial} receiveShadow />

      {/* Warm Ceiling Gallery Spotlight */}
      <pointLight
        ref={hoverSpotRef}
        position={[0, 1.25, -(wallRadius - 1.1)]}
        color="#FFE7B3"
        intensity={1.2}
        distance={10}
        decay={1.85}
      />

      {/* Carved Cream-Travertine Crown Cornice, Burnished Gold Rail & Walnut Chair Rail */}
      <mesh geometry={crownCorniceGeo} receiveShadow>
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          color="#E5D8C3"
          roughness={0.66}
        />
      </mesh>
      <mesh geometry={giltFriezeBandGeo}>
        <meshStandardMaterial color="#D8AE5E" roughness={0.3} metalness={0.78} />
      </mesh>
      <mesh geometry={chairRailGeo} receiveShadow>
        <meshStandardMaterial color="#6B4D32" roughness={0.54} metalness={0.14} />
      </mesh>

      {/* Full 4-Sided Raised Walnut-Brown & Gold-Leaf Boiserie Wall Panels (image_0b1ccb.jpg) */}
      <group ref={bayTrimGroupRef}>
        {boiseriePanels.map((p, idx) => {
          const r = wallRadius - 0.012;
          const x = Math.sin(p.theta) * r;
          const z = -Math.cos(p.theta) * r;
          const bar = 0.022;
          const halfW = p.panelW * 0.5;
          const halfPH = p.panelH * 0.5;

          return (
            <group key={`boiserie-${idx}`} position={[x, 0.14, z]} rotation={[0, -p.theta, 0]}>
              {/* Top & bottom rails */}
              <mesh position={[0, halfPH, 0]}>
                <boxGeometry args={[p.panelW + bar, bar, 0.016]} />
                <meshStandardMaterial color="#D2A85A" roughness={0.34} metalness={0.74} />
              </mesh>
              <mesh position={[0, -halfPH, 0]}>
                <boxGeometry args={[p.panelW + bar, bar, 0.016]} />
                <meshStandardMaterial color="#D2A85A" roughness={0.34} metalness={0.74} />
              </mesh>
              {/* Left & right stiles */}
              <mesh position={[-halfW, 0, 0]}>
                <boxGeometry args={[bar, p.panelH, 0.016]} />
                <meshStandardMaterial color="#D2A85A" roughness={0.34} metalness={0.74} />
              </mesh>
              <mesh position={[halfW, 0, 0]}>
                <boxGeometry args={[bar, p.panelH, 0.016]} />
                <meshStandardMaterial color="#D2A85A" roughness={0.34} metalness={0.74} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Warm Walnut Coffered Ceiling Canopy (visible at top of viewport) */}
      <mesh position={[0, halfH + 0.005, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <primitive object={ceilingBandGeo} attach="geometry" />
        <meshStandardMaterial color="#4A3624" roughness={0.82} side={THREE.DoubleSide} />
      </mesh>

      {/* Warm Honey-Walnut Parquet Floor (visible at bottom of viewport) */}
      <mesh position={[0, -halfH - 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <primitive object={floorBandGeo} attach="geometry" />
        <meshStandardMaterial
          map={parquetMaps.albedoMap}
          normalMap={parquetMaps.normalMap}
          color="#9E6E44"
          roughness={0.42}
          metalness={0.12}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};