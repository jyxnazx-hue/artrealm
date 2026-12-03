import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const wallVertex = `
  varying vec2 vUv;
  varying vec3 vPosition;
  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const wallFragment = `
  varying vec2 vUv;
  varying vec3 vPosition;
  uniform float uTime;

  // Simple noise function for brushwork
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }

  void main() {
    // 1. Base Plaster Color
    vec3 baseColor = vec3(0.96, 0.93, 0.87); // Warm cream
    
    // 2. Impressionist Brushwork (Stretched 3:1)
    vec2 brushUv = vUv * vec2(10.0, 3.0);
    float n = noise(brushUv + uTime * 0.01);
    vec3 brushColor = mix(baseColor, vec3(0.85, 0.88, 0.85), n * 0.06); // Subtle pale green/blue tint

    // 3. Spotlight / Focus Pool (Center of the wall)
    // Maps the center of the UV to a soft glow
    float distToCenter = length(vUv - vec2(0.5, 0.45));
    float spotlight = smoothstep(0.35, 0.0, distToCenter);
    
    // 4. Architectural detail: soft shadow at the very top and bottom
    float topShadow = smoothstep(0.9, 1.0, vUv.y) * 0.2;
    float bottomShadow = smoothstep(0.1, 0.0, vUv.y) * 0.3;

    // Combine
    vec3 finalColor = brushColor + (spotlight * 0.08);
    finalColor -= (topShadow + bottomShadow);

    // 5. Film Grain to prevent color banding
    float grain = (hash(vUv * 1000.0) - 0.5) * 0.015;
    finalColor += grain;

    gl_FragColor = vec4(finalColor, 1.0);
  }
`;

export const CurvedWall = () => {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.elapsedTime;
    }
  });

  return (
    <mesh position={[0, 0, 0]}>
      {/* 
        CylinderGeometry args: 
        radiusTop, radiusBottom, height, radialSegments, heightSegments, openEnded, thetaStart, thetaLength
        We use a radius of 12m, height of 6m, and an arc of ~70 degrees
      */}
      <cylinderGeometry args={[12, 12, 6, 64, 1, true, -Math.PI / 5, Math.PI / 2.5]} />
      
      {/* We use a custom ShaderMaterial for the artisan plaster feel */}
      <shaderMaterial
        ref={materialRef}
        vertexShader={wallVertex}
        fragmentShader={wallFragment}
        uniforms={{
          uTime: { value: 0 },
        }}
        side={THREE.BackSide} // Because the camera is inside the cylinder
      />
    </mesh>
  );
};