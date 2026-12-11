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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function evalCubicBezierEase(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  if (u === 0 || u === 1) return u;

  const p1x = 0.45;
  const p1y = 0.05;
  const p2x = 0.2;
  const p2y = 1.0;

  const sampleX = (s: number) =>
    3 * (1 - s) * (1 - s) * s * p1x + 3 * (1 - s) * s * s * p2x + s * s * s;
  const sampleY = (s: number) =>
    3 * (1 - s) * (1 - s) * s * p1y + 3 * (1 - s) * s * s * p2y + s * s * s;

  let lo = 0;
  let hi = 1;
  let s = u;
  for (let i = 0; i < 14; i++) {
    s = 0.5 * (lo + hi);
    if (sampleX(s) < u) lo = s;
    else hi = s;
  }
  return sampleY(s);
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
    const perspCam = camera as THREE.PerspectiveCamera;

    if (state.jumpFadeActive) {
      m.position = state.activeGlobalWall;
      m.targetWall = state.activeGlobalWall;
      m.velocity = 0;
      m.mode = 'idle';
      m.portal.active = false;
      state.setPortalDissolve(0);
    }

    // OPTION B THRESHOLD MOTION:
    // Forward: z 5.4 -> 2.4 (700ms ease-in), FOV 38 -> 34, light dip 15%, 150ms dissolve,
    // swap room (no sideways slide), then next room fades in with z 8.4 -> 5.4 (800ms ease-out).
    // Reverse: z 5.4 -> 8.4 (700ms ease-in), FOV 38 -> 34, light dip 15%, 150ms dissolve,
    // swap room (no sideways slide), then previous room fades in with z 2.4 -> 5.4 (800ms ease-out).
    if (m.mode === 'portal' && m.portal.active) {
      m.portal.elapsed += dt;
      m.velocity = 0;

      const isForward = m.portal.direction === 1;
      const approachStartZ = 5.4;
      const approachEndZ = isForward ? 2.4 : 8.4;
      const emergeStartZ = isForward ? 8.4 : 2.4;
      const emergeEndZ = 5.4;

      if (m.portal.phase === 'approach') {
        const dur = 0.7; // 700 ms
        const t = Math.min(1, m.portal.elapsed / dur);
        const easeIn = t * t * (2 - t * 0.4) / 1.6;

        // Strictly centered on arch — zero lateral/sideways slide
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

        doorwayLightDipRef.current = 0.15 * easeIn;

        // 150 ms dissolve across the threshold (550 ms -> 700 ms)
        const dissolveT = smoothstep(0.55, 0.70, m.portal.elapsed);
        state.setPortalDissolve(dissolveT);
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
        const dur = 0.8; // 800 ms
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

        doorwayLightDipRef.current = 0.15 * (1 - easeOut);

        const dissolveOut = 1 - smoothstep(0.0, 0.15, m.portal.elapsed);
        state.setPortalDissolve(dissolveOut);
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
    const doorwayBell = 1 - smoothstep(0.0, 0.85, distToDoorway);

    // 1. DISCRETE STEP TWEEN
    if (m.mode === 'tween') {
      const prevPos = m.position;
      m.tweenElapsed = Math.min(m.tweenDuration, m.tweenElapsed + dt);
      const progress = m.tweenElapsed / m.tweenDuration;
      const eased = evalCubicBezierEase(progress);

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
      const doorwayFactor = 1 - 0.35 * doorwayBell;
      const targetVel = THREE.MathUtils.clamp(
        m.glideInputVel * doorwayFactor,
        -maxWallsPerSec,
        maxWallsPerSec
      );

      const dampAlpha = 1 - Math.exp(-10.5 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;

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
      const easeIn = smoothstep(0.0, 0.28, m.cruiseElapsed);
      const doorwayFactor = 1 - 0.35 * doorwayBell;
      const cruiseSpeed = 0.9 * easeIn * doorwayFactor;
      const targetVel = m.cruiseDir * cruiseSpeed;

      const dampAlpha = 1 - Math.exp(-9.0 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;

      if (m.position <= 0 || m.position >= MAX_GLOBAL_WALL) {
        m.position = THREE.MathUtils.clamp(m.position, 0, MAX_GLOBAL_WALL);
        m.velocity = 0;
        m.mode = 'idle';
      }
    }

    // 4. POST-GLIDE / POST-CRUISE SMOOTHDAMP SETTLE
    else if (m.mode === 'settle') {
      const dist = m.targetWall - m.position;
      if (Math.abs(dist) > 0.0012 || Math.abs(m.velocity) > 0.004) {
        const st = Math.max(0.15, smoothTime);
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

    // At the threshold stop, camera centers cleanly on the arch at z = 5.4, fov = 38
    const atThreshold = isDoorwayWall(state.activeGlobalWall) && !movingNow;
    const targetZ = atThreshold ? 5.4 : 6.4;
    const targetFov = atThreshold ? 38 : 41;
    const targetX = atThreshold ? 0 : pointer.x * 0.14;
    const targetY = atThreshold ? 1.5 : 1.5 + pointer.y * 0.055;
    const camDamp = 1 - Math.exp(-8.5 * dt);

    perspCam.position.x += (targetX - perspCam.position.x) * camDamp;
    perspCam.position.y += (targetY - perspCam.position.y) * camDamp;
    perspCam.position.z += (targetZ - perspCam.position.z) * camDamp;

    if (Math.abs(perspCam.fov - targetFov) > 0.04) {
      perspCam.fov += (targetFov - perspCam.fov) * camDamp;
      perspCam.updateProjectionMatrix();
    }

    lookAtTarget.current.set(targetX * 0.35, 1.5, 0);
    perspCam.lookAt(lookAtTarget.current);
  });

  return null;
};
