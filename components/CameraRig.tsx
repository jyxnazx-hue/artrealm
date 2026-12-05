import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useMuseumStore } from '../store/useMuseumStore';

interface CameraRigProps {
  springWallRef: React.MutableRefObject<number>;
  stiffness: number;
  damping: number;
  mass: number;
}

export const CameraRig: React.FC<CameraRigProps> = ({
  springWallRef,
  stiffness,
  damping,
  mass,
}) => {
  const velocityRef = useRef(0);
  const lastRoomRef = useRef(useMuseumStore.getState().roomIndex);
  const lookAtTarget = useRef(new THREE.Vector3(0, 1.5, 0));

  useFrame(({ camera, pointer }, delta) => {
    const dt = Math.min(delta, 0.05);
    const state = useMuseumStore.getState();

    if (state.roomIndex !== lastRoomRef.current) {
      lastRoomRef.current = state.roomIndex;
      springWallRef.current = state.targetWall;
      velocityRef.current = 0;
    }

    // Damped Spring Physics (stiffness: 170, damping: 26, mass: 1)
    const displacement = springWallRef.current - state.targetWall;
    const springForce = -stiffness * displacement;
    const dampingForce = -damping * velocityRef.current;
    const acceleration = (springForce + dampingForce) / Math.max(0.1, mass);

    velocityRef.current += acceleration * dt;
    springPosStep(springWallRef, velocityRef.current * dt);

    // Closer eye-level distance (z = 6.4) so the 3-artwork bay & edge pillars fill the gallery view
    const perspCam = camera as THREE.PerspectiveCamera;
    const targetZ = state.isTransitioning ? 4.2 : 6.4;
    const targetFov = state.isTransitioning ? 52 : 41;
    const targetX = state.isTransitioning ? state.transitionDirection * 1.1 : pointer.x * 0.16;
    const targetY = 1.5 + pointer.y * 0.06;

    const camAlpha = 1 - Math.exp(-dt * 6.5);
    perspCam.position.x += (targetX - perspCam.position.x) * camAlpha;
    perspCam.position.y += (targetY - perspCam.position.y) * camAlpha;
    perspCam.position.z += (targetZ - perspCam.position.z) * camAlpha;

    if (Math.abs(perspCam.fov - targetFov) > 0.05) {
      perspCam.fov += (targetFov - perspCam.fov) * camAlpha;
      perspCam.updateProjectionMatrix();
    }

    lookAtTarget.current.set(targetX * 0.35, 1.5, 0);
    perspCam.lookAt(lookAtTarget.current);
  });

  return null;
};

function springPosStep(ref: React.MutableRefObject<number>, delta: number) {
  ref.current += delta;
}