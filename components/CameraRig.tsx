import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  MAX_GLOBAL_WALL,
  type MotionController,
  ROOM_STRIDE,
  snapToValidArtworkWall,
  useMuseumStore,
  WALLS_PER_ROOM,
} from '../store/useMuseumStore';

interface CameraRigProps {
  motionRef: React.MutableRefObject<MotionController>;
  springWallRef: React.MutableRefObject<number>;
  doorwayLightDipRef: React.MutableRefObject<number>;
  smoothTime: number;
  maxWallsPerSec: number;
}

/** Quintic smootherstep (6t^5 - 15t^4 + 10t^3) for zero-jerk acceleration & arrival */
function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export const CameraRig: React.FC<CameraRigProps> = ({
  motionRef,
  springWallRef,
  doorwayLightDipRef,
  smoothTime,
  maxWallsPerSec,
}) => {
  const lookAtTarget = useRef(new THREE.Vector3(0, 1.5, 0));

  useFrame(({ camera, pointer }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useMuseumStore.getState();
    const m = motionRef.current;

    if (state.jumpFadeActive) {
      m.position = state.activeGlobalWall;
      m.targetWall = state.activeGlobalWall;
      m.velocity = 0;
      m.mode = 'idle';
    }

    const nearestRoom = Math.floor((m.position + 0.5) / ROOM_STRIDE);
    const nearestDoorway = nearestRoom * ROOM_STRIDE + WALLS_PER_ROOM;
    const distToDoorway = Math.abs(m.position - nearestDoorway);
    const doorwayBell = 1 - smootherstep(0.0, 0.88, distToDoorway);

    // 1. DISCRETE STEP TWEEN (Quintic smootherstep)
    if (m.mode === 'tween') {
      const prevPos = m.position;
      const isDoorwayCrossing = m.tweenDuration > 1.2;
      const speedMod = isDoorwayCrossing ? 1 - 0.38 * doorwayBell : 1.0;

      m.tweenElapsed = Math.min(m.tweenDuration, m.tweenElapsed + dt * speedMod);
      const progress = m.tweenElapsed / m.tweenDuration;
      const eased = smootherstep(0, 1, progress);

      m.position = m.tweenStartWall + (m.targetWall - m.tweenStartWall) * eased;
      m.velocity = dt > 0 ? (m.position - prevPos) / dt : 0;

      if (progress >= 1 - 1e-4) {
        m.position = m.targetWall;
        m.velocity = 0;
        m.mode = 'idle';
      }
    }

    // 2. CONTINUOUS TRACKPAD / WHEEL / DRAG GLIDE
    else if (m.mode === 'glide') {
      const doorwayFactor = 1 - 0.38 * doorwayBell;
      const targetVel = THREE.MathUtils.clamp(
        m.glideInputVel * doorwayFactor,
        -maxWallsPerSec,
        maxWallsPerSec
      );

      const dampAlpha = 1 - Math.exp(-11.0 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;
      m.glideInputVel *= Math.exp(-1.8 * dt);

      if (m.position < 0) {
        m.position = 0;
        m.velocity = 0;
      } else if (m.position > MAX_GLOBAL_WALL) {
        m.position = MAX_GLOBAL_WALL;
        m.velocity = 0;
      }
    }

    // 3. CHAINED CRUISE
    else if (m.mode === 'cruise') {
      m.cruiseElapsed += dt;
      const easeIn = smootherstep(0.0, 0.3, m.cruiseElapsed);
      const doorwayFactor = 1 - 0.38 * doorwayBell;
      const cruiseSpeed = 0.92 * easeIn * doorwayFactor;
      const targetVel = m.cruiseDir * cruiseSpeed;

      const dampAlpha = 1 - Math.exp(-9.5 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;

      if (m.position <= 0 || m.position >= MAX_GLOBAL_WALL) {
        m.position = THREE.MathUtils.clamp(m.position, 0, MAX_GLOBAL_WALL);
        m.velocity = 0;
        m.mode = 'idle';
      }
    }

    // 4. POST-GLIDE / POST-CRUISE ANALYTICAL SMOOTHDAMP SETTLE
    else if (m.mode === 'settle') {
      const dist = m.targetWall - m.position;
      if (Math.abs(dist) > 0.001 || Math.abs(m.velocity) > 0.003) {
        const st = Math.max(0.18, smoothTime);
        const omega = 2.0 / st;
        const x = omega * dt;
        const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);

        let change = m.position - m.targetWall;
        const maxChange = maxWallsPerSec * st;
        change = THREE.MathUtils.clamp(change, -maxChange, maxChange);
        const clampedTarget = m.position - change;

        const temp = (m.velocity + omega * change) * dt;
        m.velocity = (m.velocity - omega * temp) * exp;
        let nextPos = clampedTarget + (change + temp) * exp;

        if ((m.targetWall - m.position > 0) === (nextPos > m.targetWall)) {
          nextPos = m.targetWall;
          m.velocity = 0;
        }
        m.position = nextPos;
      } else {
        m.position = m.targetWall;
        m.velocity = 0;
        m.mode = 'idle';
      }
    }

    springWallRef.current = m.position;
    doorwayLightDipRef.current = doorwayBell * 0.16;

    const movingNow = m.mode !== 'idle';
    state.setIsMoving(movingNow);
    state.syncActiveWall(snapToValidArtworkWall(m.position, Math.sign(m.velocity)));

    const perspCam = camera as THREE.PerspectiveCamera;
    const targetX = pointer.x * 0.14;
    const targetY = 1.5 + pointer.y * 0.055;
    const camDamp = 1 - Math.exp(-8.5 * dt);

    perspCam.position.x += (targetX - perspCam.position.x) * camDamp;
    perspCam.position.y += (targetY - perspCam.position.y) * camDamp;
    perspCam.position.z += (6.4 - perspCam.position.z) * camDamp;

    if (Math.abs(perspCam.fov - 41) > 0.05) {
      perspCam.fov += (41 - perspCam.fov) * camDamp;
      perspCam.updateProjectionMatrix();
    }

    lookAtTarget.current.set(targetX * 0.35, 1.5, 0);
    perspCam.lookAt(lookAtTarget.current);
  });

  return null;
};