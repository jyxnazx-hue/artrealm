import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createClassicalWallTextures } from '../stages/exploration/wallTextures';

interface CurvedWallSceneProps {
  hoveredIndex: number | null; // 0 (left), 1 (center), 2 (right), or null
  activeShiftIndex: number;
  tintHex: string;
  reducedMotion: boolean;
}

export const CurvedWallScene: React.FC<CurvedWallSceneProps> = ({
  hoveredIndex,
  activeShiftIndex,
  tintHex,
  reducedMotion,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [fallbackBgUrl, setFallbackBgUrl] = useState<string | null>(null);

  const hoverRef = useRef<number | null>(hoveredIndex);
  const shiftRef = useRef<number>(activeShiftIndex);
  const tintRef = useRef<THREE.Color>(new THREE.Color(tintHex));
  const pointerRef = useRef({ x: 0, y: 0 });
  const reducedRef = useRef(reducedMotion);

  useEffect(() => {
    hoverRef.current = hoveredIndex;
  }, [hoveredIndex]);

  useEffect(() => {
    shiftRef.current = activeShiftIndex;
  }, [activeShiftIndex]);

  useEffect(() => {
    tintRef.current.set(tintHex);
  }, [tintHex]);

  useEffect(() => {
    reducedRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const textures = createClassicalWallTextures();
    setFallbackBgUrl(textures.cssFallbackUrl);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'low-power',
      });
    } catch {
      return () => textures.dispose();
    }

    // Rule 3: Render WebGL at 0.75x resolution or less
    const cappedDpr = Math.min(window.devicePixelRatio || 1, 1) * 0.75;
    renderer.setPixelRatio(cappedDpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#D8CCB6');
    scene.fog = new THREE.FogExp2('#D8CCB6', 0.028);

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      60
    );
    camera.position.set(0, 0.16, 8.2);

    // Primary limestone material with normal-mapped stone joints & engraving relief
    const stoneWallMat = new THREE.MeshStandardMaterial({
      map: textures.albedoMap,
      normalMap: textures.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.roughnessMap,
      roughness: 0.86,
      metalness: 0.04,
      color: new THREE.Color('#F2E8D5'),
    });

    const carvedTrimMat = new THREE.MeshStandardMaterial({
      color: '#DFD2BA',
      roughness: 0.78,
      metalness: 0.05,
    });

    // 1. Curved Continuous Wall Backdrop (square-on center 85%, bending 10-12° at screen edges)
    const wallW = 16.0;
    const wallH = 6.2;
    const wallGeo = new THREE.PlaneGeometry(wallW, wallH, 112, 32);
    const pos = wallGeo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const nx = x / (wallW * 0.5); // -1..1
      const absX = Math.abs(nx);
      let z = 0;
      if (absX > 0.66) {
        const wingT = (absX - 0.66) / 0.34;
        z = Math.pow(wingT, 1.55) * 0.92;
      }
      pos.setZ(i, z);
    }
    wallGeo.computeVertexNormals();

    const wallMesh = new THREE.Mesh(wallGeo, stoneWallMat);
    wallMesh.position.set(0, 0.35, -0.35);
    scene.add(wallMesh);

    // 2. Central Classical Coffered Archway & Stepped Piers (inspired by Reference 2)
    const archGroup = new THREE.Group();
    archGroup.position.set(0, 0.25, -0.22);

    const archInnerRadius = 1.65;
    const archOuterRadius = 2.28;
    const springY = 0.45;
    const pierHeight = 2.65;
    const pierWidth = 0.78;
    const pierDepth = 0.32;

    // Left & Right Ashlar Stone Piers framing the central threshold
    const pierGeo = new THREE.BoxGeometry(pierWidth, pierHeight, pierDepth);
    const leftPier = new THREE.Mesh(pierGeo, stoneWallMat);
    leftPier.position.set(-(archInnerRadius + pierWidth * 0.5 - 0.06), springY - pierHeight * 0.5, 0.08);
    const rightPier = new THREE.Mesh(pierGeo, stoneWallMat);
    rightPier.position.set(archInnerRadius + pierWidth * 0.5 - 0.06, springY - pierHeight * 0.5, 0.08);
    archGroup.add(leftPier, rightPier);

    // Impost capitals where the arch springs from the piers
    const impostGeo = new THREE.BoxGeometry(pierWidth + 0.14, 0.14, pierDepth + 0.1);
    const leftImpost = new THREE.Mesh(impostGeo, carvedTrimMat);
    leftImpost.position.set(leftPier.position.x, springY + 0.04, 0.1);
    const rightImpost = new THREE.Mesh(impostGeo, carvedTrimMat);
    rightImpost.position.set(rightPier.position.x, springY + 0.04, 0.1);
    archGroup.add(leftImpost, rightImpost);

    // 3-Tier Stepped Stone Plinths at the base of both piers (Reference 2)
    const disposables: THREE.BufferGeometry[] = [wallGeo, pierGeo, impostGeo];
    for (const side of [-1, 1]) {
      const baseX = side * (archInnerRadius + pierWidth * 0.5 - 0.06);
      const baseY = springY - pierHeight;
      for (let tier = 0; tier < 3; tier++) {
        const w = pierWidth + 0.16 + tier * 0.14;
        const d = pierDepth + 0.12 + tier * 0.12;
        const h = 0.13;
        const stepGeo = new THREE.BoxGeometry(w, h, d);
        disposables.push(stepGeo);
        const stepMesh = new THREE.Mesh(stepGeo, carvedTrimMat);
        stepMesh.position.set(baseX, baseY - tier * h + 0.05, 0.08 + tier * 0.03);
        archGroup.add(stepMesh);
      }
    }

    // Concentric Carved Archivolt Rings (Outer & Inner Moldings)
    const outerRingGeo = new THREE.RingGeometry(archInnerRadius, archOuterRadius, 64, 1, 0, Math.PI);
    const innerBeadGeo = new THREE.RingGeometry(archInnerRadius - 0.06, archInnerRadius + 0.04, 64, 1, 0, Math.PI);
    const outerBeadGeo = new THREE.RingGeometry(archOuterRadius - 0.04, archOuterRadius + 0.07, 64, 1, 0, Math.PI);
    disposables.push(outerRingGeo, innerBeadGeo, outerBeadGeo);

    const archivoltMesh = new THREE.Mesh(outerRingGeo, stoneWallMat);
    archivoltMesh.position.set(0, springY, 0.18);
    const innerBead = new THREE.Mesh(innerBeadGeo, carvedTrimMat);
    innerBead.position.set(0, springY, 0.22);
    const outerBead = new THREE.Mesh(outerBeadGeo, carvedTrimMat);
    outerBead.position.set(0, springY, 0.22);
    archGroup.add(archivoltMesh, innerBead, outerBead);

    // Coffered Oval / Radial Voussoir Medallions inside the Archivolt (Reference 2)
    const cofferCount = 19;
    const cofferGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.05, 20);
    cofferGeo.rotateX(Math.PI / 2);
    disposables.push(cofferGeo);

    const midRadius = (archInnerRadius + archOuterRadius) * 0.5;
    for (let c = 0; c < cofferCount; c++) {
      const theta = ((c + 0.5) / cofferCount) * Math.PI;
      const cx = Math.cos(theta) * midRadius;
      const cy = springY + Math.sin(theta) * midRadius;
      const coffer = new THREE.Mesh(cofferGeo, carvedTrimMat);
      coffer.position.set(cx, cy, 0.2);
      coffer.rotation.z = theta - Math.PI / 2;
      coffer.scale.set(1.35, 0.72, 1);
      archGroup.add(coffer);
    }

    // Deep Recessed Sanctuary Alcove inside the Archway (subtle shaded threshold)
    const alcoveGeo = new THREE.PlaneGeometry(archInnerRadius * 2, pierHeight + archInnerRadius);
    const alcoveMat = new THREE.MeshStandardMaterial({
      color: '#C7B89C',
      roughness: 0.95,
    });
    disposables.push(alcoveGeo);
    const alcoveMesh = new THREE.Mesh(alcoveGeo, alcoveMat);
    alcoveMesh.position.set(0, springY - 0.45, -0.08);
    archGroup.add(alcoveMesh);

    scene.add(archGroup);

    // 3. End Doorway Pilasters framing the far left & right edges of the curved room
    const endPilasterGeo = new THREE.BoxGeometry(0.45, wallH + 0.6, 1.2);
    disposables.push(endPilasterGeo);
    const leftDoor = new THREE.Mesh(endPilasterGeo, carvedTrimMat);
    leftDoor.position.set(-wallW * 0.5, 0.35, 0.85);
    const rightDoor = new THREE.Mesh(endPilasterGeo, carvedTrimMat);
    rightDoor.position.set(wallW * 0.5, 0.35, 0.85);
    scene.add(leftDoor, rightDoor);

    // 4. Warm Limestone Gallery Floor
    const floorGeo = new THREE.PlaneGeometry(22, 9);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#CFC0A3',
      roughness: 0.72,
      metalness: 0.05,
    });
    disposables.push(floorGeo);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -2.35, 2.5);
    scene.add(floorMesh);

    // 5. Museum Lighting: Soft warm fill + raking skylight + reactive hover spotlight pool
    const ambientLight = new THREE.AmbientLight('#F6ECD8', 1.25);
    scene.add(ambientLight);

    const rakingLight = new THREE.DirectionalLight('#FFF6E5', 0.95);
    rakingLight.position.set(-2.5, 5.2, 3.6);
    scene.add(rakingLight);

    const hoverSpot = new THREE.SpotLight('#FFE8BC', 0.6, 16, Math.PI * 0.25, 0.75, 1.2);
    hoverSpot.position.set(0, 2.8, 4.8);
    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, 0.25, 0);
    scene.add(hoverSpot, spotTarget);
    hoverSpot.target = spotTarget;

    const onPointerMove = (e: PointerEvent) => {
      if (reducedRef.current) return;
      pointerRef.current = {
        x: (e.clientX / window.innerWidth) * 2 - 1,
        y: (e.clientY / window.innerHeight) * 2 - 1,
      };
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
    const baseStone = new THREE.Color('#F2E8D5');
    const blendedStone = new THREE.Color('#F2E8D5');

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);

      // Standard 240ms transition for hover light pool gliding across the stone & arch
      const standardAlpha = 1 - Math.exp(-dt / 0.24);
      const hIdx = hoverRef.current;
      const targetSpotX = hIdx === null ? 0 : (hIdx - 1) * 3.1;
      const targetSpotIntensity = hIdx === null ? 0.65 : 3.4;

      spotTarget.position.x += (targetSpotX - spotTarget.position.x) * standardAlpha;
      hoverSpot.position.x += (targetSpotX * 0.85 - hoverSpot.position.x) * standardAlpha;
      hoverSpot.intensity += (targetSpotIntensity - hoverSpot.intensity) * standardAlpha;

      // Large 550ms clamped undertone shift
      const largeAlpha = 1 - Math.exp(-dt / 0.55);
      blendedStone.copy(baseStone).lerp(tintRef.current, hIdx === null ? 0.04 : 0.12);
      stoneWallMat.color.lerp(blendedStone, largeAlpha);

      // Subtle 3D camera parallax & raking light angle shift on hover
      if (!reducedRef.current) {
        const hoverCamX = hIdx === null ? 0 : (hIdx - 1) * 0.24;
        const targetCamX = pointerRef.current.x * 0.2 + hoverCamX;
        const targetCamY = 0.16 - pointerRef.current.y * 0.08;
        camera.position.x += (targetCamX - camera.position.x) * 0.06;
        camera.position.y += (targetCamY - camera.position.y) * 0.06;
        camera.lookAt(hoverCamX * 0.35, 0.25, 0);

        rakingLight.position.x += ((-2.5 + targetCamX * 2.2) - rakingLight.position.x) * 0.06;
      } else {
        camera.position.set(0, 0.16, 8.2);
        camera.lookAt(0, 0.25, 0);
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      disposables.forEach((g) => g.dispose());
      stoneWallMat.dispose();
      carvedTrimMat.dispose();
      alcoveMat.dispose();
      floorMat.dispose();
      textures.dispose();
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
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
        backgroundColor: '#E2D4BA',
        backgroundImage: fallbackBgUrl ? `url(${fallbackBgUrl})` : undefined,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    />
  );
};
