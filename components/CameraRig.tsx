import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ROOM_STRIDE,
  useMuseumStore,
  WALLS_PER_ROOM,
} from '../store/useMuseumStore';

interface CameraRigProps {
  springWallRef: React.MutableRefObject<number>;
  doorwayLightDipRef: React.MutableRefObject<number>;
  smoothTime: number;
  maxWallsPerSec: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export const CameraRig: React.FC<CameraRigProps> = ({
  springWallRef,
  doorwayLightDipRef,
  smoothTime,
  maxWallsPerSec,
}) => {
  const velocityRef = useRef(0);
  const moveStartTimeRef = useRef<number | null>(null);
  const lookAtTarget = useRef(new THREE.Vector3(0, 1.5, 0));

  useFrame(({ camera, pointer }, delta) => {
    const dt = Math.min(delta, 0.05);
    const now = performance.now();
    const state = useMuseumStore.getState();

    // If a distant jump just occurred, snap cleanly
    if (state.jumpFadeActive && Math.abs(springWallRef.current - state.targetGlobalWall) > 3) {
      springWallRef.current = state.targetGlobalWall;
      velocityRef.current = 0;
      moveStartTimeRef.current = null;
    }

    const pos = springWallRef.current;
    const target = state.targetGlobalWall;
    const dist = target - pos;
    const absDist = Math.abs(dist);
    const dir = Math.sign(dist);

    // Distance to nearest doorway boundary (roomIndex * 13 + 12)
    const nearestRoom = Math.floor((pos + 0.5) / ROOM_STRIDE);
    const nearestDoorway = nearestRoom * ROOM_STRIDE + WALLS_PER_ROOM;
    const distToDoorway = Math.abs(pos - nearestDoorway);

    // Determine if we are actively crossing a doorway threshold (2-bay span: Wall 12 -> Doorway -> Next Wall 1)
    const isCrossingDoorway =
      distToDoorway < 1.15 &&
      Math.sign(nearestDoorway - pos) === dir &&
      absDist > 0.35;

    // Determine if input is chained (held key, repeated clicks while moving, or active scroll within 260ms)
    const recentlyTriggered = now - state.lastInputTimestamp < 260;
    const isChained =
      (state.isHoldingInput || (recentlyTriggered && absDist > 0.75)) && !isCrossingDoorway;

    if (absDist > 0.002 || Math.abs(velocityRef.current) > 0.004) {
      if (moveStartTimeRef.current === null) {
        moveStartTimeRef.current = now;
      }

      const elapsedSec = (now - moveStartTimeRef.current) / 1000;

      if (isCrossingDoorway) {
        // Rule 3: 1.7s total crossing across 2 bay units (~1.18 walls/s avg), slowing to ~55% inside doorway
        const doorwayBell = 1 - smoothstep(0.0, 0.72, distToDoorway); // 1 at doorway center, 0 outside
        const baseCrossSpeed = 1.38;
        const modulatedSpeed = baseCrossSpeed * (1 - 0.45 * doorwayBell); // 55% speed inside doorway
        const desiredVel = dir * modulatedSpeed;
        const steerAlpha = 1 - Math.exp(-dt / 0.14);
        velocityRef.current += (desiredVel - velocityRef.current) * steerAlpha;
        springWallRef.current += velocityRef.current * dt;
      } else if (isChained) {
        // Rule 2: Ease in over 300ms, cruise steadily at ~0.78 walls/s (~4 m/s), no pulsing to zero
        const easeIn = smoothstep(0.0, 0.3, elapsedSec);
        const cruiseSpeed = 0.78;
        const desiredVel = dir * cruiseSpeed * easeIn;
        const steerAlpha = 1 - Math.exp(-dt / 0.14);
        velocityRef.current += (desiredVel - velocityRef.current) * steerAlpha;
        springWallRef.current += velocityRef.current * dt;
      } else {
        // Rule 1: Critically damped spring (smoothTime ~0.4s -> ~850ms single step) + max speed clamp (< 2 walls/s)
        const omega = 2.0 / Math.max(0.15, smoothTime);
        const x = omega * dt;
        const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);
        const change = pos - target;
        const temp = (velocityRef.current + omega * change) * dt;
        let nextVel = (velocityRef.current - omega * temp) * exp;

        // Clamp peak speed so a flick never exceeds maxWallsPerSec (< 2 walls/s)
        if (Math.abs(nextVel) > maxWallsPerSec) {
          nextVel = Math.sign(nextVel) * maxWallsPerSec;
        }

        velocityRef.current = nextVel;
        springWallRef.current += velocityRef.current * dt;
      }

      if (!state.isMoving) {
        state.setIsMoving(true);
      }
    } else {
      // Settled on target wall
      springWallRef.current = target;
      velocityRef.current = 0;
      moveStartTimeRef.current = null;
      if (state.isMoving) {
        state.setIsMoving(false);
      }
    }

    // Keep roomIndex synchronized seamlessly as camera passes through doorway center
    state.syncRoomFromPosition(springWallRef.current);

    // Rule 3: Light dip max 20%, tied smoothly to proximity to the doorway piers
    const doorwayProximity = 1 - smoothstep(0.12, 0.85, distToDoorway);
    doorwayLightDipRef.current = doorwayProximity * 0.2;

    // Stationary camera at [0, 1.5, 6.4] with gentle doorway Z-step & pointer parallax
    const perspCam = camera as THREE.PerspectiveCamera;
    const targetZ = 6.4 - doorwayProximity * 1.15;
    const targetFov = 41 + doorwayProximity * 5.5;
    const targetX = pointer.x * 0.15;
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