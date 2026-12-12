import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { createDamaskPlasterMaps, createPolishedParquetMaps } from './classicalMaterials';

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

const WALL_VERT = `
  varying vec2 vWallUv;
  void main() {
    vWallUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WALL_FRAG = `
  precision highp float;
  varying vec2 vWallUv;

  uniform sampler2D uDamaskMap;
  uniform float uScrollPhase;
  uniform float uArcAngle;
  uniform float uBayArc;
  uniform float uHoverU;
  uniform float uHoverActive;
  uniform float uDoorwayShade;
  uniform float uDoorway1;
  uniform float uDoorway2;

  void main() {
    float u = vWallUv.x;
    float v = vWallUv.y;

    float theta = (u - 0.5) * uArcAngle;
    float globalBay = (theta / uBayArc) + uScrollPhase;

    // Discard wall inside the archway opening so the sunlit portal is never blocked
    float d1 = abs(globalBay - uDoorway1);
    float d2 = abs(globalBay - uDoorway2);
    float nearestDoorDist = min(d1, d2);
    if (nearestDoorDist < 0.22 && v < 0.72) {
      discard;
    }

    // Subtle damask motif texture (zero greenish cast, purely warm sand-taupe)
    vec2 motifUv = vec2(globalBay * 3.0, v * 3.6);
    float motif = texture2D(uDamaskMap, motifUv).r;
    float motifRelief = 0.94 + motif * 0.12;

    // Reference palette (image_744beb / image_744bed / image_744bf0): warm honey-limestone & toasted taupe
    vec3 warmTaupeBase = vec3(0.56, 0.47, 0.35); // #8F7859
    vec3 warmCreamWash = vec3(0.73, 0.63, 0.48); // #BAA17A
    vec3 softUmberEdge = vec3(0.36, 0.29, 0.21); // #5C4A36

    float topCoveWash = smoothstep(0.42, 0.94, v);
    vec3 col = mix(warmTaupeBase, warmCreamWash, topCoveWash * 0.44) * motifRelief;

    // Soft warm ceiling spotlight cones above each of the 3 works
    float localBayTheta = mod(theta + uScrollPhase * uBayArc + uBayArc * 0.5, uBayArc) - uBayArc * 0.5;
    float slots[3];
    slots[0] = -0.172;
    slots[1] = 0.0;
    slots[2] = 0.172;

    float coneSum = 0.0;
    if (nearestDoorDist > 0.48) {
      for (int i = 0; i < 3; i++) {
        float halfW = (i == 1) ? 0.128 : 0.115;
        float ex = (localBayTheta - slots[i]) / halfW;
        float taper = mix(0.70, 1.15, smoothstep(0.88, 0.34, v));
        float ey = (v - 0.56) / 0.35;
        float d = length(vec2(ex / taper, ey));
        coneSum = max(coneSum, exp(-d * d * 2.0));
      }
    }

    float hoverTheta = (uHoverU - 0.5) * uArcAngle;
    float hEx = (theta - hoverTheta) / 0.12;
    float hEy = (v - 0.54) / 0.30;
    float hoverCone = exp(-(hEx * hEx + hEy * hEy) * 2.2) * uHoverActive;

    vec3 spotGlow = vec3(0.84, 0.73, 0.55); // #D6BA8C warm 3400K spotlight pool
    col = mix(col, spotGlow * motifRelief, clamp(coneSum * 0.46 + hoverCone * 0.25, 0.0, 0.65));

    // Warm edge vignette (keeps center luminous, edges warm umber—never black)
    float edgeDist = abs(u - 0.5) * 2.0;
    float edgeFalloff = smoothstep(0.52, 1.06, edgeDist);
    col = mix(col, softUmberEdge, edgeFalloff * 0.46);

    // Lower Wainscot Dado (0.90m = v 0.217) + Recessed Panels + Warm Walnut Skirting (0.18m)
    float dadoTopV = 0.217;
    float skirtTopV = 0.0434;

    if (v < dadoTopV) {
      float subPanel = fract(globalBay * 3.0);
      float inX = smoothstep(0.08, 0.11, subPanel) * smoothstep(0.92, 0.89, subPanel);
      float inY = smoothstep(0.062, 0.078, v) * smoothstep(0.192, 0.176, v);
      float panelInset = inX * inY;

      vec3 dadoBase = vec3(0.45, 0.37, 0.27);   // #735E45
      vec3 dadoRecess = vec3(0.38, 0.31, 0.22); // #614F38
      float railAo = exp(-max(0.0, dadoTopV - v) * 130.0) * 0.18;
      col = mix(dadoBase, dadoRecess, panelInset) * (1.0 - railAo) * (1.0 - edgeFalloff * 0.28);
    }

    // Warm walnut skirting board (#3D2E20)
    float onSkirt = smoothstep(skirtTopV + 0.003, skirtTopV - 0.003, v);
    col = mix(col, vec3(0.24, 0.18, 0.125), onSkirt);

    // Subtle crevice shadow under upper crown cornice
    float corniceAo = exp(-max(0.0, 0.92 - v) * 90.0) * step(v, 0.92) * 0.15;
    col *= (1.0 - corniceAo);

    gl_FragColor = vec4(col * uDoorwayShade, 1.0);
    #include <colorspace_fragment>
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  wallBayArc = 0.55,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
  doorwayGlobalWalls = [4, 9],
}) => {
  const ringDetailsRef = useRef<THREE.Group>(null);

  const wallHeight = 4.15;
  const arcAngle = Math.PI * 0.62;
  const halfH = wallHeight * 0.5;

  const damaskMaps = useMemo(() => createDamaskPlasterMaps(), []);
  const parquetMaps = useMemo(() => createPolishedParquetMaps(), []);

  useEffect(() => {
    return () => {
      damaskMaps.dispose();
      parquetMaps.dispose();
    };
  }, [damaskMaps, parquetMaps]);

  const wallUniforms = useMemo(
    () => ({
      uDamaskMap: { value: damaskMaps.albedoMap },
      uScrollPhase: { value: 0 },
      uArcAngle: { value: arcAngle },
      uBayArc: { value: wallBayArc },
      uHoverU: { value: 0.5 },
      uHoverActive: { value: 0 },
      uDoorwayShade: { value: 1 },
      uDoorway1: { value: doorwayGlobalWalls[0] ?? 4 },
      uDoorway2: { value: doorwayGlobalWalls[1] ?? 9 },
    }),
    [damaskMaps.albedoMap, arcAngle, wallBayArc, doorwayGlobalWalls]
  );

  const {
    cylinderGeo,
    crownCorniceGeo,
    giltAstragalGeo,
    chairRailGeo,
    ceilingBaseGeo,
    floorGeo,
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
      [0.14, halfH - 0.05],
      [0.10, halfH - 0.07],
      [0.10, halfH - 0.12],
      [0.055, halfH - 0.15],
      [0.0, halfH - 0.17],
    ]);

    const giltAstragal = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH - 0.24],
      [0.032, halfH - 0.248],
      [0.038, halfH - 0.262],
      [0.032, halfH - 0.276],
      [0.0, halfH - 0.284],
    ]);

    const dadoY = -halfH + 0.9;
    const chairRail = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, dadoY + 0.034],
      [0.052, dadoY + 0.026],
      [0.064, dadoY],
      [0.052, dadoY - 0.026],
      [0.0, dadoY - 0.034],
    ]);

    const innerR = Math.max(1, wallRadius - 8.5);
    const ceilingBase = new THREE.RingGeometry(
      innerR,
      wallRadius + 0.5,
      72,
      1,
      ringStart,
      arcAngle * 1.3
    );

    const floor = new THREE.CircleGeometry(wallRadius + 0.5, 96);

    return {
      cylinderGeo: mainWall,
      crownCorniceGeo: crownCornice,
      giltAstragalGeo: giltAstragal,
      chairRailGeo: chairRail,
      ceilingBaseGeo: ceilingBase,
      floorGeo: floor,
    };
  }, [wallRadius, wallHeight, arcAngle, halfH]);

  const { cofferBeams, circularCeilingLights } = useMemo(() => {
    const ribs: { theta: number }[] = [];
    const lights: { x: number; z: number }[] = [];
    const ribStep = wallBayArc / 3;

    for (let i = -8; i <= 8; i++) {
      ribs.push({ theta: i * ribStep });
      if (i < 8) {
        const midTheta = (i + 0.5) * ribStep;
        for (const rOffset of [0.85, 1.95]) {
          const lr = wallRadius - rOffset;
          lights.push({
            x: Math.sin(midTheta) * lr,
            z: -Math.cos(midTheta) * lr,
          });
        }
      }
    }

    return { cofferBeams: ribs, circularCeilingLights: lights };
  }, [wallBayArc, wallRadius]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    wallUniforms.uScrollPhase.value = springPosRef.current;
    wallUniforms.uBayArc.value = wallBayArc;

    if (ringDetailsRef.current) {
      const fractional = springPosRef.current - Math.round(springPosRef.current);
      ringDetailsRef.current.rotation.y = fractional * wallBayArc;
    }

    const dip = doorwayLightDipRef?.current ?? 0;
    wallUniforms.uDoorwayShade.value = 1 - Math.min(0.15, Math.max(0, dip));

    const hoverTheta = hoveredAngleRef.current;
    const targetActive = hoverTheta !== null ? 1 : 0;
    const targetU = hoverTheta !== null ? 0.5 + hoverTheta / arcAngle : 0.5;

    const alpha = 1 - Math.exp(-dt * 8.5);
    wallUniforms.uHoverActive.value +=
      (targetActive - wallUniforms.uHoverActive.value) * alpha;
    wallUniforms.uHoverU.value += (targetU - wallUniforms.uHoverU.value) * alpha;
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Warm Honey-Taupe & Stone Plaster Wall (un-crushed true color) */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          uniforms={wallUniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          toneMapped={false}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Warm Limestone-Bronze Crown Cornice, Gilt Astragal & Dado Chair Rail */}
      <mesh geometry={crownCorniceGeo}>
        <meshBasicMaterial color="#B59F7E" toneMapped={false} />
      </mesh>
      <mesh geometry={giltAstragalGeo}>
        <meshBasicMaterial color="#D4B26A" toneMapped={false} />
      </mesh>
      <mesh geometry={chairRailGeo}>
        <meshBasicMaterial color="#6B543C" toneMapped={false} />
      </mesh>

      {/* Warm Honey-Brown Coffered Ceiling & Circular Recessed Lights (image_744beb.png) */}
      <group ref={ringDetailsRef}>
        {cofferBeams.map(({ theta }, idx) => {
          const midR = wallRadius - 2.6;
          return (
            <mesh
              key={`coffer-rib-${idx}`}
              position={[Math.sin(theta) * midR, halfH - 0.035, -Math.cos(theta) * midR]}
              rotation={[0, -theta, 0]}
            >
              <boxGeometry args={[0.18, 0.09, 5.2]} />
              <meshBasicMaterial color="#4A3725" toneMapped={false} />
            </mesh>
          );
        })}

        {circularCeilingLights.map((pt, idx) => (
          <group key={`circ-light-${idx}`} position={[pt.x, halfH + 0.002, pt.z]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.044, 0.064, 24]} />
              <meshBasicMaterial color="#9E7E4C" toneMapped={false} />
            </mesh>
            <mesh position={[0, -0.001, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.044, 24]} />
              <meshBasicMaterial color="#FFE8B8" toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Warm Toasted Honey-Brown Ceiling Coffer Canopy (never pitch black) */}
      <mesh position={[0, halfH + 0.008, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <primitive object={ceilingBaseGeo} attach="geometry" />
        <meshBasicMaterial color="#6E563B" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>

      {/* Warm Polished Honey-Oak Parquet Floor (mirrors ceiling, frames & paintings) */}
      <mesh position={[0, -halfH - 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <primitive object={floorGeo} attach="geometry" />
        <MeshReflectorMaterial
          blur={[280, 90]}
          resolution={512}
          mixBlur={0.86}
          mixStrength={0.58}
          roughness={0.36}
          depthScale={0.7}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          color="#96704B"
          map={parquetMaps.albedoMap}
          normalMap={parquetMaps.normalMap}
          normalScale={new THREE.Vector2(0.35, 0.35)}
          metalness={0.12}
          mirror={0.42}
        />
      </mesh>
    </group>
  );
};