import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createArchitecturalStoneMaps, createPlasterPBRMaps } from './classicalMaterials';

interface CurvedWallProps {
  wallRadius: number;
  roomIndex: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef: React.MutableRefObject<number>;
}

/**
 * Builds a true 3D swept architectural moulding mesh along the curved gallery wall.
 * `profile` is an array of [radialInsetFromWall, yOffsetFromCenter] points.
 */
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
    // Match CylinderGeometry.scale(-1, 1, 1) coordinate convention
    const sinT = -Math.sin(theta);
    const cosT = Math.cos(theta);

    for (let j = 0; j < profCount; j++) {
      const [inset, py] = profile[j];
      const r = wallRadius - inset;
      positions.push(sinT * r, py, cosT * r);
      uvs.push(u * 6, j / Math.max(1, profCount - 1));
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

const PLASTER_GLSL_HELPERS = `
  varying vec2 vPlasterUv;
  uniform float uScrollPhase;
  uniform float uHoverU;
  uniform float uHoverActive;
  uniform float uDoorwayShade;
  uniform float uRoomTintShift;

  float pHash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float pNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(pHash(i), pHash(i + vec2(1.0, 0.0)), f.x),
      mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float pFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * pNoise(p);
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  roomIndex,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
}) => {
  const hoverLightRef = useRef<THREE.PointLight>(null);

  const wallHeight = 4.15;
  const arcAngle = Math.PI * 0.56;

  const plasterMaps = useMemo(() => createPlasterPBRMaps(), []);
  const stoneMaps = useMemo(() => createArchitecturalStoneMaps(), []);

  useEffect(() => {
    return () => plasterMaps.dispose();
  }, [plasterMaps]);

  useEffect(() => {
    return () => stoneMaps.dispose();
  }, [stoneMaps]);

  // Shared GLSL shader uniforms updated at 60fps with zero React re-renders
  const shaderUniforms = useMemo(
    () => ({
      uScrollPhase: { value: 0 },
      uHoverU: { value: 0.5 },
      uHoverActive: { value: 0 },
      uDoorwayShade: { value: 1 },
      uRoomTintShift: { value: roomIndex * 0.15 },
    }),
    []
  );

  useEffect(() => {
    shaderUniforms.uRoomTintShift.value = roomIndex * 0.15;
  }, [roomIndex, shaderUniforms]);

  // Custom MeshStandardMaterial + GLSL Domain-Warped fBm Painterly Plaster + Crevice AO
  const plasterMaterial = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      map: plasterMaps.albedoMap,
      normalMap: plasterMaps.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: plasterMaps.roughnessMap,
      roughness: 0.86,
      metalness: 0.03,
      side: THREE.FrontSide,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uScrollPhase = shaderUniforms.uScrollPhase;
      shader.uniforms.uHoverU = shaderUniforms.uHoverU;
      shader.uniforms.uHoverActive = shaderUniforms.uHoverActive;
      shader.uniforms.uDoorwayShade = shaderUniforms.uDoorwayShade;
      shader.uniforms.uRoomTintShift = shaderUniforms.uRoomTintShift;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           varying vec2 vPlasterUv;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vPlasterUv = uv;`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           ${PLASTER_GLSL_HELPERS}`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
           vec2 pUv = vec2(vPlasterUv.x * 5.6 + uScrollPhase * 0.85, vPlasterUv.y * 2.6);

           // Two-stage domain warping for organic hand-troweled Venetian lime plaster
           vec2 q = vec2(
             pFbm(pUv + vec2(0.0, 0.0)),
             pFbm(pUv + vec2(5.2, 1.3))
           );
           vec2 r = vec2(
             pFbm(pUv + 3.1 * q + vec2(1.7, 9.2)),
             pFbm(pUv + 3.1 * q + vec2(8.3, 2.8))
           );
           float f = pFbm(pUv + 2.6 * r);
           float micro = pNoise(pUv * 28.0);

           // Painterly aged slate-verdigris, antique ochre & warm parchment plaster palette
           vec3 slateVerdigris = vec3(0.25, 0.32, 0.30);
           vec3 antiqueOchre   = vec3(0.49, 0.42, 0.29);
           vec3 warmLinen      = vec3(0.60, 0.53, 0.40);
           vec3 smokedUmber    = vec3(0.16, 0.17, 0.14);

           vec3 plasterCol = mix(slateVerdigris, antiqueOchre, smoothstep(0.24, 0.74, f));
           plasterCol = mix(plasterCol, warmLinen, smoothstep(0.56, 0.88, r.x) * 0.62);
           plasterCol = mix(plasterCol, smokedUmber, smoothstep(0.58, 0.90, q.y) * 0.52);
           plasterCol += (micro - 0.5) * 0.028;

           // Subtle crevice Ambient Occlusion under 3D cornice, around chair rail & lower dado
           float topAo = smoothstep(0.86, 0.98, vPlasterUv.y);
           float chairRailAo = exp(-pow((vPlasterUv.y - 0.17) * 32.0, 2.0));
           float floorAo = smoothstep(0.16, 0.0, vPlasterUv.y);
           float ao = 1.0 - (topAo * 0.36 + chairRailAo * 0.32 + floorAo * 0.42);

           // Controlled gallery lighting falloff so artworks remain visually dominant
           vec2 spotCoord = (vPlasterUv - vec2(0.5, 0.54)) * vec2(1.42, 1.62);
           float basePool = 1.0 - smoothstep(0.18, 1.15, length(spotCoord));
           float hoverDx = (vPlasterUv.x - uHoverU) * 4.2;
           float hoverDy = (vPlasterUv.y - 0.52) * 2.2;
           float hoverPool = exp(-(hoverDx * hoverDx + hoverDy * hoverDy) * 3.2) * uHoverActive;

           float lightEnvelope = (0.72 + basePool * 0.42 + hoverPool * 0.36) * ao * uDoorwayShade;
           diffuseColor.rgb = plasterCol * lightEnvelope;`
        );
    };

    mat.customProgramCacheKey = () => 'artrealm-glsl-venetian-plaster-v1';
    return mat;
  }, [plasterMaps, shaderUniforms]);

  useEffect(() => {
    return () => plasterMaterial.dispose();
  }, [plasterMaterial]);

  // True 3D Swept Architectural Mouldings (Cornice, Frieze Rail, Chair Rail, Wainscoting Dado)
  const {
    cylinderGeo,
    crownCorniceGeo,
    friezeAstragalGeo,
    chairRailGeo,
    dadoRecessGeo,
    baseboardGeo,
  } = useMemo(() => {
    const thetaStart = Math.PI - arcAngle * 0.5;
    const halfH = wallHeight * 0.5;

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

    // 1. Stepped 3D Upper Crown Cornice (top of wall: y = +1.86 .. +2.075)
    const crownCornice = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH],
      [0.105, halfH],
      [0.105, halfH - 0.055],
      [0.082, halfH - 0.065],
      [0.082, halfH - 0.115],
      [0.052, halfH - 0.135],
      [0.052, halfH - 0.175],
      [0.0, halfH - 0.185],
    ]);

    // 2. 3D Gilded-Bronze Frieze Astragal Bead (y = +1.64)
    const friezeAstragal = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, halfH - 0.36],
      [0.032, halfH - 0.368],
      [0.038, halfH - 0.382],
      [0.032, halfH - 0.396],
      [0.0, halfH - 0.404],
    ]);

    // 3. 3D Carved Chair Rail Moulding above Dado (y = -1.36)
    const chairRailY = -halfH + 0.68;
    const chairRail = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.0, chairRailY + 0.045],
      [0.048, chairRailY + 0.038],
      [0.058, chairRailY + 0.015],
      [0.052, chairRailY - 0.015],
      [0.032, chairRailY - 0.032],
      [0.0, chairRailY - 0.045],
    ]);

    // 4. 3D Wainscoting Dado Backing Band (y = -2.075 .. -1.38)
    const dadoRecess = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.018, chairRailY - 0.04],
      [0.018, -halfH + 0.16],
    ]);

    // 5. 3D Stepped Baseboard Plinth (y = -2.075 .. -1.91)
    const baseboard = buildSweptMouldingGeometry(wallRadius, arcAngle, [
      [0.018, -halfH + 0.17],
      [0.048, -halfH + 0.155],
      [0.054, -halfH + 0.12],
      [0.054, -halfH],
      [0.0, -halfH],
    ]);

    return {
      cylinderGeo: mainWall,
      crownCorniceGeo: crownCornice,
      friezeAstragalGeo: friezeAstragal,
      chairRailGeo: chairRail,
      dadoRecessGeo: dadoRecess,
      baseboardGeo: baseboard,
    };
  }, [wallRadius, wallHeight, arcAngle]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // Sync GLSL shader & PBR normal/roughness UVs smoothly with lateral movement
    shaderUniforms.uScrollPhase.value = springPosRef.current;
    plasterMaps.normalMap.offset.x = springPosRef.current * 0.85;
    plasterMaps.roughnessMap.offset.x = springPosRef.current * 0.85;

    const dip = doorwayLightDipRef.current;
    shaderUniforms.uDoorwayShade.value = 1 - Math.min(0.18, Math.max(0, dip));

    const hoverTheta = hoveredAngleRef.current;
    const targetActive = hoverTheta !== null ? 1 : 0;
    const targetU = hoverTheta !== null ? 0.5 + hoverTheta / arcAngle : 0.5;

    const alpha = 1 - Math.exp(-dt * 8.5);
    shaderUniforms.uHoverActive.value +=
      (targetActive - shaderUniforms.uHoverActive.value) * alpha;
    shaderUniforms.uHoverU.value += (targetU - shaderUniforms.uHoverU.value) * alpha;

    const light = hoverLightRef.current;
    if (light) {
      const targetIntensity = hoverTheta !== null ? 2.2 : 0.85;
      const theta = hoverTheta ?? 0;
      const r = wallRadius - 1.1;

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
      {/* Main Concave Wall with Custom GLSL Painterly Plaster Shader + PBR Maps */}
      <mesh geometry={cylinderGeo} material={plasterMaterial} receiveShadow />

      {/* Controlled Gallery Spotlight illuminating the focused artwork */}
      <pointLight
        ref={hoverLightRef}
        position={[0, 0.65, -(wallRadius - 1.1)]}
        color="#FFF4DD"
        intensity={0.85}
        distance={9.5}
        decay={1.9}
      />

      {/* True 3D Extruded Upper Crown Cornice */}
      <mesh geometry={crownCorniceGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.5, 0.5)}
          roughness={0.72}
          color="#8E7C5E"
        />
      </mesh>

      {/* True 3D Gilded-Bronze Frieze Astragal Moulding */}
      <mesh geometry={friezeAstragalGeo}>
        <meshStandardMaterial color="#9E824E" roughness={0.44} metalness={0.48} />
      </mesh>

      {/* True 3D Carved Chair Rail Moulding */}
      <mesh geometry={chairRailGeo} castShadow receiveShadow>
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.6, 0.6)}
          roughness={0.62}
          color="#78664B"
        />
      </mesh>

      {/* True 3D Wainscoting Dado Wall Band */}
      <mesh geometry={dadoRecessGeo} receiveShadow>
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          normalMap={stoneMaps.normalMap}
          normalScale={new THREE.Vector2(0.45, 0.45)}
          roughness={0.8}
          color="#544735"
        />
      </mesh>

      {/* True 3D Stepped Baseboard Plinth */}
      <mesh geometry={baseboardGeo} receiveShadow>
        <meshStandardMaterial
          map={stoneMaps.albedoMap}
          roughness={0.74}
          color="#3C3224"
        />
      </mesh>

      {/* Smoked-Umber Architectural Ceiling Band */}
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
        <meshStandardMaterial color="#251E17" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>

      {/* Warm Smoked-Walnut Gallery Floor Band */}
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
          roughness={0.8}
          color="#3D3124"
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
};