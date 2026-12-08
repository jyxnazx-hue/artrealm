import React, { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  type MotionController,
  ROOM_STRIDE,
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

/** Analytical critically damped SmoothDamp (Unity / Game Programming Gems 4) */
function smoothDamp(
  current: number,
  target: number,
  velocityRef: { current: number },
  smoothTime: number,
  maxSpeed: number,
  dt: number
): number {
  const clampedSmooth = Math.max(0.0001, smoothTime);
  const omega = 2 / clampedSmooth;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

  let change = current - target;
  const originalTarget = target;
  const maxChange = maxSpeed * clampedSmooth;
  change = Math.max(-maxChange, Math.min(maxChange, change));
  const adjustedTarget = current - change;

  const temp = (velocityRef.current + omega * change) * dt;
  velocityRef.current = (velocityRef.current - omega * temp) * exp;
  let output = adjustedTarget + (change + temp) * exp;

  if ((originalTarget - current > 0) === (output > originalTarget)) {
    output = originalTarget;
    velocityRef.current = (output - originalTarget) / dt;
  }
  return output;
}

export const CameraRig: React.FC<CameraRigProps> = ({
  motionRef,
  springWallRef,
  doorwayLightDipRef,
  smoothTime,
  maxWallsPerSec,
}) => {
  const { camera } = useThree();
  const smoothVelRef = useRef(0);
  const stridePhaseRef = useRef(0);

  const setIsMoving = useMuseumStore((s) => s.setIsMoving);
  const syncActiveWall = useMuseumStore((s) => s.syncActiveWall);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const m = motionRef.current;

    const localCoord = m.position % ROOM_STRIDE;
    const distFromDoorway = Math.abs(localCoord - WALLS_PER_ROOM);
    const inDoorwayZone = distFromDoorway < 0.72;
    const doorwayFactor = inDoorwayZone
      ? 1 - Math.pow(1 - distFromDoorway / 0.72, 2) * 0.42
      : 1;

    if (m.mode === 'tween') {
      const dur = Math.max(0.1, m.tweenDuration);
      m.tweenElapsed = Math.min(dur, m.tweenElapsed + dt);
      const t = m.tweenElapsed / dur;
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const prev = m.position;
      m.position = m.tweenStartWall + (m.targetWall - m.tweenStartWall) * eased;
      m.velocity = (m.position - prev) / Math.max(0.001, dt);

      if (t >= 1) {
        m.position = m.targetWall;
        m.velocity = 0;
        m.mode = 'idle';
      }
    } else if (m.mode === 'glide') {
      const targetVel = m.glideInputVel * doorwayFactor;
      const accel = 1 - Math.exp(-dt * 12);
      m.velocity += (targetVel - m.velocity) * accel;
      m.position += m.velocity * dt;
      m.glideInputVel *= Math.exp(-dt * 2.4);
    } else if (m.mode === 'cruise') {
      m.cruiseElapsed += dt;
      const ramp = Math.min(1, m.cruiseElapsed / 0.25);
      const easeIn = ramp * ramp * (3 - 2 * ramp);
      const targetVel = m.cruiseDir * maxWallsPerSec * 0.92 * easeIn * doorwayFactor;
      m.velocity += (targetVel - m.velocity) * (1 - Math.exp(-dt * 10));
      m.position += m.velocity * dt;
    } else if (m.mode === 'settle') {
      m.position = smoothDamp(
        m.position,
        m.targetWall,
        smoothVelRef,
        Math.max(0.18, smoothTime * 0.68),
        maxWallsPerSec * 1.25,
        dt
      );
      m.velocity = smoothVelRef.current;

      if (Math.abs(m.targetWall - m.position) < 0.003 && Math.abs(m.velocity) < 0.015) {
        m.position = m.targetWall;
        m.velocity = 0;
        smoothVelRef.current = 0;
        m.mode = 'idle';
      }
    }

    // Crisp spring coupling so lateral motion feels responsive rather than laggy
    const springFollow = 1 - Math.exp(-dt * 24);
    springWallRef.current += (m.position - springWallRef.current) * springFollow;

    // Subtle doorway shadow dip (<= 20%)
    const currentLocal = springWallRef.current % ROOM_STRIDE;
    const doorDist = Math.abs(currentLocal - WALLS_PER_ROOM);
    const rawDip = doorDist < 0.65 ? Math.cos((doorDist / 0.65) * (Math.PI * 0.5)) : 0;
    doorwayLightDipRef.current = Math.max(0, rawDip * rawDip * 0.18);

    // Intimate eye-level camera (z = 5.15) with subtle gallery walking cadence & gaze lead
    const speed = Math.min(2.2, Math.abs(m.velocity));
    if (speed > 0.02) {
      stridePhaseRef.current += dt * (4.2 + speed * 3.2);
    }
    const walkBobY = Math.sin(stridePhaseRef.current) * 0.011 * Math.min(1, speed * 0.9);
    const gazeLeadX = THREE.MathUtils.clamp(m.velocity * 0.065, -0.14, 0.14);

    camera.position.x += (gazeLeadX - camera.position.x) * (1 - Math.exp(-dt * 8));
    camera.position.y += (1.52 + walkBobY - camera.position.y) * (1 - Math.exp(-dt * 12));
    camera.position.z = 5.15;
    camera.rotation.y = -camera.position.x * 0.022;

    const movingNow =
      m.mode !== 'idle' || Math.abs(m.position - springWallRef.current) > 0.008;
    setIsMoving(movingNow);
    syncActiveWall(springWallRef.current);
  });

  return null;
};