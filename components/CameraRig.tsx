import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  MAX_GLOBAL_WALL,
  type MotionController,
  ROOM_STRIDE,
  snapToValidStop,
  useMuseumStore,
  WALLS_PER_ROOM,
} from '../store/useMuseumStore';

interface CameraRigProps {
  motionRef: React.MutableRefObject<MotionController>;
  springWallRef: React.MutableRefObject<number>;
  doorwayLightDipRef: React.MutableRefObject<number>;
  wallRadius: number;
  wallBayArc: number;
  smoothTime: number;
  maxWallsPerSec: number;
}

const SLOT_OFFSETS: Record<0 | 1 | 2, number> = {
  0: -0.172,
  1: 0,
  2: 0.172,
};

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export const CameraRig: React.FC<CameraRigProps> = ({
  motionRef,
  springWallRef,
  doorwayLightDipRef,
  wallRadius,
  wallBayArc,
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
    const doorwayBell = 1 - smootherstep(0.0, 0.85, distToDoorway);

    // 1. DISCRETE STEP TWEEN (Quintic smootherstep)
    if (m.mode === 'tween') {
      const prevPos = m.position;
      m.tweenElapsed = Math.min(m.tweenDuration, m.tweenElapsed + dt);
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

    // 2. FLUID TRACKPAD / WHEEL / DRAG GLIDE (zero sticky drag)
    else if (m.mode === 'glide') {
      const targetVel = THREE.MathUtils.clamp(
        m.glideInputVel,
        -maxWallsPerSec,
        maxWallsPerSec
      );

      const dampAlpha = 1 - Math.exp(-13.5 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;
      m.glideInputVel *= Math.exp(-1.1 * dt);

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
      const easeIn = smootherstep(0.0, 0.28, m.cruiseElapsed);
      const cruiseSpeed = 1.05 * easeIn;
      const targetVel = m.cruiseDir * cruiseSpeed;

      const dampAlpha = 1 - Math.exp(-10.0 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;

      if (m.position <= 0 || m.position >= MAX_GLOBAL_WALL) {
        m.position = THREE.MathUtils.clamp(m.position, 0, MAX_GLOBAL_WALL);
        m.velocity = 0;
        m.mode = 'idle';
      }
    }

    // 4. POST-GLIDE / POST-CRUISE CRITICALLY DAMPED SETTLE
    else if (m.mode === 'settle') {
      const dist = m.targetWall - m.position;
      if (Math.abs(dist) > 0.001 || Math.abs(m.velocity) > 0.003) {
        const st = Math.max(0.16, smoothTime);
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
    doorwayLightDipRef.current = doorwayBell * 0.14;

    const movingNow = m.mode !== 'idle';
    state.setIsMoving(movingNow);
    state.syncActiveWall(snapToValidStop(m.position));

    // Smooth camera framing: [0, 1.5, 6.4] at rest, or cinematic dolly focus onto clicked artwork
    const perspCam = camera as THREE.PerspectiveCamera;
    const inspected = state.inspectedWork;

    let targetCamX = pointer.x * 0.14;
    let targetCamY = 1.5 + pointer.y * 0.055;
    let targetCamZ = 6.4;
    let targetFov = 41;
    let targetLookX = targetCamX * 0.35;
    let targetLookY = 1.5;

    if (inspected && !movingNow) {
      const wallOffset = inspected.globalWall - springWallRef.current;
      const theta = wallOffset * wallBayArc + SLOT_OFFSETS[inspected.slotInWall];
      const r = wallRadius - 0.26;
      const artX = Math.sin(theta) * r;

      targetCamX = artX * 0.72 + pointer.x * 0.04;
      targetCamY = 1.54 + pointer.y * 0.03;
      targetCamZ = 4.35;
      targetFov = 36;
      targetLookX = artX * 0.94;
      targetLookY = 1.54;
    }

    const camDamp = 1 - Math.exp(-7.5 * dt);
    perspCam.position.x += (targetCamX - perspCam.position.x) * camDamp;
    perspCam.position.y += (targetCamY - perspCam.position.y) * camDamp;
    perspCam.position.z += (targetCamZ - perspCam.position.z) * camDamp;

    if (Math.abs(perspCam.fov - targetFov) > 0.05) {
      perspCam.fov += (targetFov - perspCam.fov) * camDamp;
      perspCam.updateProjectionMatrix();
    }

    lookAtTarget.current.x += (targetLookX - lookAtTarget.current.x) * camDamp;
    lookAtTarget.current.y += (targetLookY - lookAtTarget.current.y) * camDamp;
    lookAtTarget.current.z = 0;
    perspCam.lookAt(lookAtTarget.current);
  });

  return null;
};
