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

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Exact cubic-bezier(0.45, 0.05, 0.2, 1) evaluator for 850ms steps */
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

  // Binary search parameter s for x(s) = u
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

    // Handle reduced-motion or distant room jump sync
    if (state.jumpFadeActive) {
      m.position = state.activeGlobalWall;
      m.targetWall = state.activeGlobalWall;
      m.velocity = 0;
      m.mode = 'idle';
    }

    // Distance to nearest doorway bay (roomIndex * 13 + 12)
    const nearestRoom = Math.floor((m.position + 0.5) / ROOM_STRIDE);
    const nearestDoorway = nearestRoom * ROOM_STRIDE + WALLS_PER_ROOM;
    const distToDoorway = Math.abs(m.position - nearestDoorway);
    // 1.0 at doorway center, tapering smoothly to 0.0 at adjacent artwork bays
    const doorwayBell = 1 - smoothstep(0.0, 0.85, distToDoorway);

    // 1. DISCRETE STEP TWEEN (850ms ease-in-out or 1.7s doorway walk-through)
    if (m.mode === 'tween') {
      const prevPos = m.position;
      // Modulate time progression inside doorway piers so camera slows to ~55% speed
      const isDoorwayCrossing = m.tweenDuration > 1.2;
      const speedMod = isDoorwayCrossing ? 1 - 0.45 * doorwayBell : 1.0;

      m.tweenElapsed = Math.min(m.tweenDuration, m.tweenElapsed + dt * speedMod);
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

    // 2. CONTINUOUS TRACKPAD / WHEEL / DRAG GLIDE (zero detents while scrolling)
    else if (m.mode === 'glide') {
      // Slow glide speed smoothly to ~55% when passing through doorway piers
      const doorwayFactor = 1 - 0.45 * doorwayBell;
      const targetVel = THREE.MathUtils.clamp(
        m.glideInputVel * doorwayFactor,
        -maxWallsPerSec,
        maxWallsPerSec
      );

      // Frame-rate-independent delta-time damping (lambda = 8.5)
      const dampAlpha = 1 - Math.exp(-8.5 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;

      // Soft boundary resistance at start of Gallery 01 and end of Gallery 14
      if (m.position < 0) {
        m.position = 0;
        m.velocity = 0;
      } else if (m.position > MAX_GLOBAL_WALL) {
        m.position = MAX_GLOBAL_WALL;
        m.velocity = 0;
      }
    }

    // 3. CHAINED CRUISE (held arrow key / continuous button hold: 300ms ease-in, steady ~4 m/s)
    else if (m.mode === 'cruise') {
      m.cruiseElapsed += dt;
      const easeIn = smoothstep(0.0, 0.3, m.cruiseElapsed);
      const doorwayFactor = 1 - 0.45 * doorwayBell;
      const cruiseSpeed = 0.82 * easeIn * doorwayFactor;
      const targetVel = m.cruiseDir * cruiseSpeed;

      const dampAlpha = 1 - Math.exp(-8.0 * dt);
      m.velocity += (targetVel - m.velocity) * dampAlpha;
      m.position += m.velocity * dt;

      if (m.position <= 0 || m.position >= MAX_GLOBAL_WALL) {
        m.position = THREE.MathUtils.clamp(m.position, 0, MAX_GLOBAL_WALL);
        m.velocity = 0;
        m.mode = 'idle';
      }
    }

    // 4. POST-GLIDE / POST-CRUISE ANALYTICAL SMOOTHDAMP SETTLE (150ms after input stops)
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

        // Prevent overshoot so arrival settles cleanly on the bay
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

    // Sync shared wall ref & doorway light dip (max 20% shadow dip inside piers)
    springWallRef.current = m.position;
    doorwayLightDipRef.current = doorwayBell * 0.2;

    // Update single-source-of-truth integer bay & movement state (zero per-frame setState)
    const movingNow = m.mode !== 'idle';
    state.setIsMoving(movingNow);
    state.syncActiveWall(snapToValidArtworkWall(m.position, Math.sign(m.velocity)));

    // Steady lateral camera path at [0, 1.5, 6.4] (no Z-zoom bounce) + delta-time pointer parallax
    const perspCam = camera as THREE.PerspectiveCamera;
    const targetX = pointer.x * 0.14;
    const targetY = 1.5 + pointer.y * 0.055;
    const camDamp = 1 - Math.exp(-8.0 * dt);

    perspCam.position.x += (targetX - perspCam.position.x) * camDamp;
    perspCam.position.y += (targetY - perspCam.position.y) * camDamp;
    perspCam.position.z += (6.4 - perspCam.position.z) * camDamp;

    lookAtTarget.current.set(targetX * 0.35, 1.5, 0);
    perspCam.lookAt(lookAtTarget.current);
  });

  return null;
};