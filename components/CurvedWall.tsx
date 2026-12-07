import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CurvedWallProps {
  wallRadius: number;
  springPosRef: React.MutableRefObject<number>;
  hoveredAngleRef: React.MutableRefObject<number | null>;
  doorwayLightDipRef: React.MutableRefObject<number>;
}

const WALL_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WALL_FRAG = `
  precision mediump float;
  varying vec2 vUv;

  uniform float uScrollPhase;
  uniform float uHoverU;
  uniform float uHoverActive;
  uniform float uDoorwayDip;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec2 uv = vUv;

    // Warm illuminated cream-parchment center -> warm bronze-umber edges
    vec3 centerCream = vec3(0.92, 0.86, 0.75);
    vec3 midBronze   = vec3(0.66, 0.57, 0.45);
    vec3 edgeUmber   = vec3(0.32, 0.26, 0.20);

    vec2 centered = (uv - 0.5) * vec2(1.62, 1.78);
    float radial = length(centered);

    vec3 col = mix(centerCream, midBronze, smoothstep(0.08, 0.68, radial));
    col = mix(col, edgeUmber, smoothstep(0.55, 1.25, radial));

    // Fine mineral plaster texture moving with the wall
    float worldU = uv.x * 14.0 + uScrollPhase * 2.4;
    float plaster = noise(vec2(worldU * 3.5, uv.y * 8.0)) * 0.6
                  + noise(vec2(worldU * 9.0, uv.y * 18.0)) * 0.4;
    col += (plaster - 0.5) * 0.03;

    // Warm architectural cove-light line & soft upper-wall wash where wall meets ceiling
    float coveLine = exp(-pow((uv.y - 0.992) * 180.0, 2.0));
    float coveWash = smoothstep(0.88, 0.995, uv.y) * 0.16;
    col += vec3(1.0, 0.94, 0.80) * (coveLine * 0.42 + coveWash);

    // Subtle shadow line beneath the picture rail (~0.4m below ceiling) & dado rail
    float pictureRailShadow = exp(-pow((uv.y - 0.885) * 110.0, 2.0));
    float bottomDado = exp(-pow((uv.y - 0.12) * 90.0, 2.0));
    col -= vec3(0.075) * (pictureRailShadow + bottomDado);

    // Soft radial spotlight glow on the plaster behind the hovered artwork
    float dx = (uv.x - uHoverU) * 3.8;
    float dy = (uv.y - 0.52) * 2.1;
    float spotDist = length(vec2(dx, dy));
    float hoverGlow = exp(-spotDist * spotDist * 3.4) * uHoverActive;
    col += vec3(0.20, 0.16, 0.10) * hoverGlow;

    // Subtle doorway shadow dip (max 20%)
    col *= (1.0 - clamp(uDoorwayDip, 0.0, 0.20));

    float grain = (hash(gl_FragCoord.xy) - 0.5) * 0.013;
    gl_FragColor = vec4(col + grain, 1.0);
  }
`;

export const CurvedWall: React.FC<CurvedWallProps> = ({
  wallRadius,
  springPosRef,
  hoveredAngleRef,
  doorwayLightDipRef,
}) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const wallHeight = 4.15;
  const arcAngle = Math.PI * 0.56;

  const {
    cylinderGeo,
    crownFaceGeo,
    crownLipGeo,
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
      1,
      true,
      thetaStart,
      arcAngle
    );
    mainWall.scale(-1, 1, 1);

    // 3D Crown cornice molding near ceiling junction
    const crownFace = new THREE.CylinderGeometry(
      wallRadius - 0.08,
      wallRadius - 0.08,
      0.11,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    crownFace.scale(-1, 1, 1);

    const crownLip = new THREE.RingGeometry(
      wallRadius - 0.08,
      wallRadius,
      96,
      1,
      ringStart,
      arcAngle
    );

    // Thin warm cove-light filament tucked directly above the crown cornice
    const coveStrip = new THREE.CylinderGeometry(
      wallRadius - 0.02,
      wallRadius - 0.02,
      0.022,
      96,
      1,
      true,
      thetaStart,
      arcAngle
    );
    coveStrip.scale(-1, 1, 1);

    // Horizontal picture rail ~0.4m below the ceiling
    const railFace = new THREE.CylinderGeometry(
      wallRadius - 0.045,
      wallRadius - 0.045,
      0.055,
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
      railFaceGeo: railFace,
      railLipGeo: railLip,
      coveStripGeo: coveStrip,
    };
  }, [wallRadius, wallHeight, arcAngle]);

  const uniforms = useMemo(
    () => ({
      uScrollPhase: { value: 0 },
      uHoverU: { value: 0.5 },
      uHoverActive: { value: 0 },
      uDoorwayDip: { value: 0 },
    }),
    []
  );

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    const dt = Math.min(delta, 0.05);

    mat.uniforms.uScrollPhase.value = springPosRef.current;
    mat.uniforms.uDoorwayDip.value = doorwayLightDipRef.current;

    const hoverTheta = hoveredAngleRef.current;
    const targetActive = hoverTheta !== null ? 1 : 0;
    const targetU = hoverTheta !== null ? 0.5 + hoverTheta / arcAngle : 0.5;

    const alpha = 1 - Math.exp(-dt * 8.5);
    mat.uniforms.uHoverActive.value += (targetActive - mat.uniforms.uHoverActive.value) * alpha;
    mat.uniforms.uHoverU.value += (targetU - mat.uniforms.uHoverU.value) * alpha;
  });

  return (
    <group position={[0, 1.5, wallRadius]}>
      {/* Main concave plaster wall */}
      <mesh geometry={cylinderGeo}>
        <shaderMaterial
          ref={matRef}
          uniforms={uniforms}
          vertexShader={WALL_VERT}
          fragmentShader={WALL_FRAG}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Thin warm cove-light line where upper wall meets ceiling */}
      <mesh geometry={coveStripGeo} position={[0, wallHeight * 0.5 - 0.015, 0]}>
        <meshBasicMaterial color="#FFF3D8" />
      </mesh>

      {/* Molded 3D crown cornice */}
      <mesh geometry={crownFaceGeo} position={[0, wallHeight * 0.5 - 0.08, 0]}>
        <meshStandardMaterial color="#D4C3A6" roughness={0.76} />
      </mesh>
      <mesh
        geometry={crownLipGeo}
        position={[0, wallHeight * 0.5 - 0.135, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial color="#B5A182" roughness={0.82} side={THREE.DoubleSide} />
      </mesh>

      {/* Horizontal picture rail ~0.4m below ceiling */}
      <mesh geometry={railFaceGeo} position={[0, wallHeight * 0.5 - 0.42, 0]}>
        <meshStandardMaterial color="#C8B698" roughness={0.78} />
      </mesh>
      <mesh
        geometry={railLipGeo}
        position={[0, wallHeight * 0.5 - 0.448, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <meshStandardMaterial color="#9E8A6C" roughness={0.84} side={THREE.DoubleSide} />
      </mesh>

      {/* Lightened warm architectural ceiling band */}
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
        <meshStandardMaterial color="#524538" roughness={0.92} side={THREE.DoubleSide} />
      </mesh>

      {/* Warm gallery floor band */}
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
        <meshStandardMaterial color="#463A2E" roughness={0.86} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};