import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  isDoorwayWall,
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
  wallRadius?: number;
  wallBayArc?: number;
  smoothTime: number;
  maxWallsPerSec: number;
}

const SLOT_OFFSETS: Record<0 | 1 | 2, number> = {
  0: -0.160,
  1: 0,
  2: 0.160,
};

function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export const CameraRig: React.FC<CameraRigProps> = ({
  motionRef,
  springWallRef,
  doorwayLightDipRef,
  wallRadius = 15,
  wallBayArc = 0.50,
  smoothTime,
  maxWallsPerSec,
}) => {
  const lookAtTarget = useRef(new THREE.Vector3(0, 1.5, 0));

  // Timed 1000ms forward dolly / 700ms return progress (0 = wall view, 1 = 1.9m close-up)
  const inspectBlendRef = useRef(0);
  const lastInspectedWorkRef = useRef<{
    globalWall: number;
    slotInWall: 0 | 1 | 2;
  } | null>(null);

  useFrame(({ camera, pointer }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const state = useMuseumStore.getState();
    const m = motionRef.current;
    const perspCam = camera as THREE.PerspectiveCamera;

    if (state.jumpFadeActive) {
      m.position = state.activeGlobalWall;
      m.targetWall = state.activeGlobalWall;
      m.velocity = 0;
      m.mode = 'idle';
      m.portal.active = false;
      state.setPortalDissolve(0);
    }

    // Forward Z-dolly across doorway threshold
    if (m.mode === 'portal' && m.portal.active) {
      m.portal.elapsed += dt;
      m.velocity = 0;

      const isForward = m.portal.direction === 1;
      const approachStartZ = 6.25;
      const approachEndZ = isForward ? 2.4 : 8.4;
      const emergeStartZ = isForward ? 8.4 : 2.4;
      const emergeEndZ = 6.25;

      if (m.portal.phase === 'approach') {
        const dur = 0.7;
        const t = Math.min(1, m.portal.elapsed / dur);
        const easeIn = (t * t * (2 - t * 0.4)) / 1.6;

        m.position = m.portal.startWall;
        springWallRef.current = m.portal.startWall;

        perspCam.position.x = 0;
        perspCam.position.y = 1.5;
        perspCam.position.z = approachStartZ + (approachEndZ - approachStartZ) * easeIn;

        const targetFov = 38 + (34 - 38) * easeIn;
        if (Math.abs(perspCam.fov - targetFov) > 0.02) {
          perspCam.fov = targetFov;
          perspCam.updateProjectionMatrix();
        }

        doorwayLightDipRef.current = 0.14 * easeIn;
        state.setPortalDissolve(smootherstep(0.55, 0.7, m.portal.elapsed));
        state.setIsMoving(true);

        if (m.portal.elapsed >= dur) {
          m.portal.phase = 'emerge';
          m.portal.elapsed = 0;
          m.position = m.portal.destinationWall;
          m.targetWall = m.portal.destinationWall;
          springWallRef.current = m.portal.destinationWall;
          state.syncActiveWall(m.portal.destinationWall);

          perspCam.position.set(0, 1.5, emergeStartZ);
          perspCam.fov = 38;
          perspCam.updateProjectionMatrix();
        }

        lookAtTarget.current.set(0, 1.5, 0);
        perspCam.lookAt(lookAtTarget.current);
        return;
      }

      if (m.portal.phase === 'emerge') {
        const dur = 0.8;
        const t = Math.min(1, m.portal.elapsed / dur);
        const easeOut = 1 - Math.pow(1 - t, 3);

        m.position = m.portal.destinationWall;
        springWallRef.current = m.portal.destinationWall;

        perspCam.position.x = 0;
        perspCam.position.y = 1.5;
        perspCam.position.z = emergeStartZ + (emergeEndZ - emergeStartZ) * easeOut;

        if (Math.abs(perspCam.fov - 38) > 0.02) {
          perspCam.fov += (38 - perspCam.fov) * 0.25;
          perspCam.updateProjectionMatrix();
        }

        doorwayLightDipRef.current = 0.14 * (1 - easeOut);
        state.setPortalDissolve(1 - smootherstep(0.0, 0.15, m.portal.elapsed));
        state.setIsMoving(true);

        lookAtTarget.current.set(0, 1.5, 0);
        perspCam.lookAt(lookAtTarget.current);

        if (m.portal.elapsed >= dur) {
          m.portal.active = false;
          m.mode = 'idle';
          doorwayLightDipRef.current = 0;
          state.setPortalDissolve(0);
          state.setIsMoving(false);
        }
        return;
      }
    }

    const nearestRoom = Math.floor((m.position + 0.5) / ROOM_STRIDE);
    const nearestDoorway = nearestRoom * ROOM_STRIDE + WALLS_PER_ROOM;
    const distToDoorway = Math.abs(m.position - nearestDoorway);
    const doorwayBell = 1 - smootherstep(0.0, 0.85, distToDoorway);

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
    } else if (m.mode === 'glide') {
      const doorwayFactor = 1 - 0.35 * doorwayBell;
      const targetVel = THREE.MathUtils.clamp(
        m.glideInputVel * doorwayFactor,
        -maxWallsPerSec,
        maxWallsPerSec
      );
      const dampAlpha = 1 - Math.exp(-12.0 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;
      m.glideInputVel *= Math.exp(-1.2 * dt);

      if (m.position < 0) {
        m.position = 0;
        m.velocity = 0;
      } else if (m.position > MAX_GLOBAL_WALL) {
        m.position = MAX_GLOBAL_WALL;
        m.velocity = 0;
      }
    } else if (m.mode === 'cruise') {
      m.cruiseElapsed += dt;
      const easeIn = smootherstep(0.0, 0.28, m.cruiseElapsed);
      const cruiseSpeed = 0.95 * easeIn;
      const targetVel = m.cruiseDir * cruiseSpeed;
      const dampAlpha = 1 - Math.exp(-9.5 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;

      if (m.position <= 0 || m.position >= MAX_GLOBAL_WALL) {
        m.position = THREE.MathUtils.clamp(m.position, 0, MAX_GLOBAL_WALL);
        m.velocity = 0;
        m.mode = 'idle';
      }
    } else if (m.mode === 'settle') {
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
    doorwayLightDipRef.current = doorwayBell * 0.08;

    const movingNow = m.mode !== 'idle';
    state.setIsMoving(movingNow);
    state.syncActiveWall(snapToValidStop(m.position));

    const atThreshold = isDoorwayWall(state.activeGlobalWall) && !movingNow;
    const inspected = !movingNow ? state.inspectedWork : null;
    if (inspected) {
      lastInspectedWorkRef.current = {
        globalWall: inspected.globalWall,
        slotInWall: inspected.slotInWall,
      };
    }

    // 1000ms forward dolly, 700ms return reverse
    if (inspected) {
      inspectBlendRef.current = Math.min(1, inspectBlendRef.current + dt / 1.0);
    } else {
      inspectBlendRef.current = Math.max(0, inspectBlendRef.current - dt / 0.7);
    }
    const blend = smootherstep(0, 1, inspectBlendRef.current);

    // Base gallery camera: z = 6.25, y = 1.5, fov = 38 (~4% ceiling, ~7% floor)
    const baseCamX = atThreshold ? 0 : pointer.x * 0.14;
    const baseCamY = atThreshold ? 1.5 : 1.5 + pointer.y * 0.05;
    const baseCamZ = 6.25;
    const baseFov = 38;
    const baseLookX = baseCamX * 0.35;
    const baseLookY = 1.5;

    let targetCamX = baseCamX;
    let targetCamY = baseCamY;
    let targetCamZ = baseCamZ;
    let targetFov = baseFov;
    let targetLookX = baseLookX;
    let targetLookY = baseLookY;

    // Perpendicular 1.9 m close-up framing (fills ~72% width, FOV 38 -> 32)
    const activeTarget = inspected ?? (blend > 0.001 ? lastInspectedWorkRef.current : null);
    if (activeTarget && blend > 0.001) {
      const wallOffset = activeTarget.globalWall - springWallRef.current;
      const theta = wallOffset * wallBayArc + SLOT_OFFSETS[activeTarget.slotInWall];
      const canvasR = wallRadius - 0.04;
      const artX = Math.sin(theta) * canvasR;
      const artZ = wallRadius - Math.cos(theta) * canvasR;
      const artY = 1.56;

      // Perpendicular 1.9 m along inward wall normal (-sin(theta), 0, cos(theta))
      const closeCamX = artX - Math.sin(theta) * 1.9 + pointer.x * 0.025;
      const closeCamY = artY + pointer.y * 0.02;
      const closeCamZ = artZ + Math.cos(theta) * 1.9;
      const closeFov = 32;

      targetCamX = baseCamX + (closeCamX - baseCamX) * blend;
      targetCamY = baseCamY + (closeCamY - baseCamY) * blend;
      targetCamZ = baseCamZ + (closeCamZ - baseCamZ) * blend;
      targetFov = baseFov + (closeFov - baseFov) * blend;
      targetLookX = baseLookX + (artX - baseLookX) * blend;
      targetLookY = baseLookY + (artY - baseLookY) * blend;
    }

    perspCam.position.set(targetCamX, targetCamY, targetCamZ);
    if (Math.abs(perspCam.fov - targetFov) > 0.02) {
      perspCam.fov = targetFov;
      perspCam.updateProjectionMatrix();
    }

    lookAtTarget.current.set(targetLookX, targetLookY, 0);
    perspCam.lookAt(lookAtTarget.current);
  });

  return null;
};