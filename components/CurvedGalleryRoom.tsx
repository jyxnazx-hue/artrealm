import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface CurvedGalleryRoomProps {
  pigmentA: string;
  pigmentB: string;
  focusNormalizedX: number; // -1 (left work) to +1 (right work)
  yBandNormalized: number; // 0 (bottom/spare) to 1 (top/orchestrated)
  hasNaturalGradient: boolean; // True for Year or Palette
  panDelta: number;
}

const WALL_VERTEX = `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WALL_FRAGMENT = `
  precision mediump float;
  varying vec2 vUv;
  varying vec3 vWorldPos;

  uniform float uTime;
  uniform vec3 uPlaster;
  uniform vec3 uPigmentA;
  uniform vec3 uPigmentB;
  uniform float uFocusX;      // -1..1
  uniform float uYBand;       // 0..1
  uniform float uGradientOn;  // 0 or 1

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

  // Broad, directional Impressionist plaster brushwork
  float brushwork(vec2 p) {
    float n1 = noise(p * vec2(2.6, 5.2));
    float n2 = noise((p + vec2(3.1, 1.7)) * vec2(5.4, 2.8));
    return (n1 * 0.6 + n2 * 0.4);
  }

  void main() {
    vec2 uv = vUv;
    vec3 color = uPlaster;

    // 1. Subtle 6–10% large-scale Impressionist brushwork texture
    float stroke = brushwork(uv * vec2(6.0, 3.5) + vec2(uTime * 0.008, 0.0));
    color = mix(color, color * 0.94, stroke * 0.09);

    // 2. Clamped low-chroma pigment tint drifting toward focused work
    float wash = noise(uv * 2.4 + vec2(uTime * 0.015, -uTime * 0.01));
    color = mix(color, uPigmentA, smoothstep(0.25, 0.85, wash) * 0.085);
    color = mix(color, uPigmentB, smoothstep(0.35, 0.9, 1.0 - wash) * 0.065);

    // 3. Optional faint horizontal gradient (dawn -> dusk) when X has natural order
    if (uGradientOn > 0.5) {
      vec3 dawn = vec3(0.95, 0.90, 0.82);
      vec3 dusk = vec3(0.84, 0.86, 0.90);
      vec3 sweep = mix(dawn, dusk, smoothstep(0.12, 0.88, uv.x));
      color = mix(color, sweep, 0.14);
    }

    // 4. Soft gallery skylight haze near the top of the wall
    float skylight = smoothstep(0.58, 1.0, uv.y) * 0.045;
    color += vec3(skylight);

    // 5. Focused light pool following the hovered/active work
    float focusUvX = 0.5 + uFocusX * 0.24;
    float focusDist = length(vec2((uv.x - focusUvX) * 1.45, (uv.y - 0.53) * 1.15));
    float lightPool = exp(-focusDist * focusDist * 5.2) * 0.065;
    color += vec3(lightPool);

    // 6. Subtle Y-axis horizontal light band
    float bandY = mix(0.36, 0.68, uYBand);
    float bandGlow = exp(-pow((uv.y - bandY) * 6.5, 2.0)) * 0.025;
    color += vec3(bandGlow);

    // 7. Architectural corner/doorway shadow at far left & right ends of the set
    float endShadow = smoothstep(0.08, 0.0, uv.x) + smoothstep(0.92, 1.0, uv.x);
    color = mix(color, color * 0.82, endShadow * 0.65);

    // 8. Faint dado line near lower wall & floor transition shadow
    float dado = exp(-pow((uv.y - 0.16) * 180.0, 2.0)) * 0.08;
    color -= vec3(dado);

    float grain = (hash(gl_FragCoord.xy) - 0.5) * 0.014;
    gl_FragColor = vec4(color + grain, 1.0);
  }
`;

export const CurvedGalleryRoom: React.FC<CurvedGalleryRoomProps> = ({
  pigmentA,
  pigmentB,
  focusNormalizedX,
  yBandNormalized,
  hasNaturalGradient,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const targetA = useRef(new THREE.Color(pigmentA));
  const targetB = useRef(new THREE.Color(pigmentB));
  const targetFocusX = useRef(focusNormalizedX);
  const targetYBand = useRef(yBandNormalized);
  const targetGrad = useRef(hasNaturalGradient ? 1 : 0);
  const cursorTarget = useRef({ x: 0, y: 0 });

  useEffect(() => {
    targetA.current.set(pigmentA);
    targetB.current.set(pigmentB);
  }, [pigmentA, pigmentB]);

  useEffect(() => {
    targetFocusX.current = focusNormalizedX;
  }, [focusNormalizedX]);

  useEffect(() => {
    targetYBand.current = yBandNormalized;
  }, [yBandNormalized]);

  useEffect(() => {
    targetGrad.current = hasNaturalGradient ? 1 : 0;
  }, [hasNaturalGradient]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#EFE7D6');

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      100
    );
    camera.position.set(0, 0.15, 7.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // Build custom curved wall geometry:
    // Center 85% is flat/square-on (so works never distort), outer 15% curves 10° forward toward screen edges
    const wallWidth = 14.4;
    const wallHeight = 5.4;
    const segX = 96;
    const segY = 24;
    const wallGeo = new THREE.PlaneGeometry(wallWidth, wallHeight, segX, segY);
    const pos = wallGeo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const nx = x / (wallWidth * 0.5); // -1 to +1
      const absNx = Math.abs(nx);
      let z = 0;
      if (absNx > 0.72) {
        const wingT = (absNx - 0.72) / 0.28; // 0..1 on the flanking wing
        // Gentle 10-degree inward curve at the outer ends
        z = Math.pow(wingT, 1.65) * 0.68;
      }
      pos.setZ(i, z);
    }
    wallGeo.computeVertexNormals();

    const wallUniforms = {
      uTime: { value: 0 },
      uPlaster: { value: new THREE.Color('#F6EFE0') },
      uPigmentA: { value: new THREE.Color(pigmentA) },
      uPigmentB: { value: new THREE.Color(pigmentB) },
      uFocusX: { value: 0 },
      uYBand: { value: 0.25 },
      uGradientOn: { value: hasNaturalGradient ? 1 : 0 },
    };

    const wallMat = new THREE.ShaderMaterial({
      uniforms: wallUniforms,
      vertexShader: WALL_VERTEX,
      fragmentShader: WALL_FRAGMENT,
    });

    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.set(0, 0.35, 0);
    scene.add(wallMesh);

    // Architectural end-pilasters / doorway frames so the user sees where the room stops
    const pilasterGeo = new THREE.BoxGeometry(0.24, wallHeight + 0.4, 0.85);
    const pilasterMat = new THREE.MeshBasicMaterial({ color: '#E3D8C3' });
    const leftDoorway = new THREE.Mesh(pilasterGeo, pilasterMat);
    leftDoorway.position.set(-wallWidth * 0.5, 0.35, 0.85);
    const rightDoorway = new THREE.Mesh(pilasterGeo, pilasterMat);
    rightDoorway.position.set(wallWidth * 0.5, 0.35, 0.85);
    scene.add(leftDoorway, rightDoorway);

    // Subtle oak-ash gallery floor plane for grounded spatial reflection
    const floorGeo = new THREE.PlaneGeometry(18, 6);
    const floorMat = new THREE.MeshBasicMaterial({
      color: '#E7DEC9',
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -2.35, 2.2);
    scene.add(floorMesh);

    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = (e.clientY / window.innerHeight) * 2 - 1;
      cursorTarget.current = { x: nx, y: ny };
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = clock.getDelta();
      wallUniforms.uTime.value += dt;

      // ~750ms smooth exponential decay for pigment tint & focus pool
      const lerpAlpha = 1 - Math.exp(-dt / 0.75);
      wallUniforms.uPigmentA.value.lerp(targetA.current, lerpAlpha);
      wallUniforms.uPigmentB.value.lerp(targetB.current, lerpAlpha);
      wallUniforms.uFocusX.value +=
        (targetFocusX.current - wallUniforms.uFocusX.value) * 0.08;
      wallUniforms.uYBand.value +=
        (targetYBand.current - wallUniforms.uYBand.value) * 0.08;
      wallUniforms.uGradientOn.value +=
        (targetGrad.current - wallUniforms.uGradientOn.value) * 0.08;

      // Subtle camera micro-parallax with cursor
      const targetCamX = cursorTarget.current.x * 0.14;
      const targetCamY = 0.15 - cursorTarget.current.y * 0.07;
      camera.position.x += (targetCamX - camera.position.x) * 0.05;
      camera.position.y += (targetCamY - camera.position.y) * 0.05;
      camera.lookAt(0, 0.22, 0);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      wallGeo.dispose();
      wallMat.dispose();
      pilasterGeo.dispose();
      pilasterMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
};
