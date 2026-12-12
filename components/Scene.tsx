import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Leva, useControls } from 'leva';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import {
  ALL_ARTWORKS,
  type ArtworkItem,
  createInitialMotionController,
  getAdjacentStop,
  isDoorwayWall,
  ROOM_STRIDE,
  ROOMS,
  roomToGlobalWall,
  snapToValidStop,
  TOTAL_ARTWORKS,
  TOTAL_ROOMS,
  useMuseumStore,
  WALLS_PER_ROOM,
} from '../store/useMuseumStore';
import { Archway } from './Archway';
import { Artwork } from './Artwork';
import { CameraRig } from './CameraRig';
import { CurvedWall } from './CurvedWall';
import { CustomCursor } from './CustomCursor';
import { Pillar } from './Pillar';

const RoomPrewarmer: React.FC<{ roomIndex: number }> = ({ roomIndex }) => {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    const id = window.setTimeout(() => {
      gl.compile(scene, camera);
    }, 60);
    return () => window.clearTimeout(id);
  }, [gl, scene, camera, roomIndex]);

  return null;
};

export const Scene: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeGlobalWall = useMuseumStore((s) => s.activeGlobalWall);
  const hoveredWork = useMuseumStore((s) => s.hoveredWork);
  const hoveredPortal = useMuseumStore((s) => s.hoveredPortal);
  const inspectedWork = useMuseumStore((s) => s.inspectedWork);
  const isMoving = useMuseumStore((s) => s.isMoving);
  const jumpFadeActive = useMuseumStore((s) => s.jumpFadeActive);
  const portalDissolve = useMuseumStore((s) => s.portalDissolve);

  const setHoveredWork = useMuseumStore((s) => s.setHoveredWork);
  const setHoveredPortal = useMuseumStore((s) => s.setHoveredPortal);
  const setInspectedWork = useMuseumStore((s) => s.setInspectedWork);
  const triggerReducedSnap = useMuseumStore((s) => s.triggerReducedSnap);

  const roomIndex = Math.floor(activeGlobalWall / ROOM_STRIDE);
  const localWallIndex = activeGlobalWall % ROOM_STRIDE;
  const atDoorway = isDoorwayWall(activeGlobalWall);

  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const [showDebug, setShowDebug] = useState(() =>
    typeof window !== 'undefined' && window.location.search.includes('debug')
  );
  useEffect(() => {
    const onToggleDebug = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === 'd') {
        setShowDebug((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onToggleDebug);
    return () => window.removeEventListener('keydown', onToggleDebug);
  }, []);

  const [labelsVisible, setLabelsVisible] = useState(true);
  useEffect(() => {
    if (isMoving) {
      setLabelsVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setLabelsVisible(true);
    }, 130);
    return () => window.clearTimeout(timer);
  }, [isMoving]);

  const { wallRadius, wallBayArc, smoothTime, maxWallsPerSec } = useControls(
    'Gallery Motion & Curve',
    {
      wallRadius: { value: 15, min: 11, max: 24, step: 0.5 },
      wallBayArc: { value: 0.55, min: 0.44, max: 0.66, step: 0.01 },
      smoothTime: { value: 0.30, min: 0.18, max: 0.55, step: 0.01 },
      maxWallsPerSec: { value: 2.2, min: 1.0, max: 2.8, step: 0.05 },
    }
  );

  const motionRef = useRef(createInitialMotionController(0));
  const springWallRef = useRef(0);
  const hoveredAngleRef = useRef<number | null>(null);
  const doorwayLightDipRef = useRef(0);
  const settleTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{ active: boolean; lastX: number; lastTime: number }>({
    active: false,
    lastX: 0,
    lastTime: 0,
  });

  useEffect(() => {
    if (!hoveredWork && !inspectedWork) {
      hoveredAngleRef.current = null;
    }
  }, [hoveredWork, inspectedWork]);

  const startOptionBPortalWalk = useCallback(
    (startWall: number, destinationWall: number, direction: -1 | 1) => {
      if (reducedMotion) {
        const m = motionRef.current;
        m.position = destinationWall;
        m.targetWall = destinationWall;
        m.velocity = 0;
        m.mode = 'idle';
        triggerReducedSnap(destinationWall);
        return;
      }

      const m = motionRef.current;
      m.mode = 'portal';
      m.velocity = 0;
      m.position = startWall;
      m.targetWall = destinationWall;
      m.portal = {
        active: true,
        direction,
        phase: 'approach',
        elapsed: 0,
        startWall,
        destinationWall,
      };
    },
    [reducedMotion, triggerReducedSnap]
  );

  const requestStep = useCallback(
    (delta: -1 | 1) => {
      const m = motionRef.current;
      if (m.mode === 'portal' && m.portal.active) return;

      setInspectedWork(null);
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      const baseWall = m.mode === 'tween' || m.mode === 'settle' ? m.targetWall : m.position;
      const currentStop = snapToValidStop(baseWall);
      const nextStop = getAdjacentStop(baseWall, delta);

      if (Math.abs(nextStop - m.position) < 0.01) return;

      // Option B Threshold Motion: when at threshold stop and entering next room or going back,
      // execute forward/reverse Z-dolly with zero sideways slide
      if (isDoorwayWall(currentStop)) {
        startOptionBPortalWalk(currentStop, nextStop, delta);
        return;
      }

      if (reducedMotion) {
        m.position = nextStop;
        m.targetWall = nextStop;
        m.velocity = 0;
        m.mode = 'idle';
        triggerReducedSnap(nextStop);
        return;
      }

      if (
        m.mode === 'tween' &&
        m.tweenElapsed > 0.12 &&
        Math.sign(m.targetWall - m.position) === delta
      ) {
        m.mode = 'cruise';
        m.cruiseDir = delta;
        m.cruiseElapsed = 0.25;
        m.targetWall = nextStop;

        settleTimerRef.current = window.setTimeout(() => {
          m.targetWall = snapToValidStop(m.position + delta * 0.28);
          m.mode = 'settle';
        }, 260);
        return;
      }

      m.mode = 'tween';
      m.tweenStartWall = m.position;
      m.targetWall = nextStop;
      m.tweenElapsed = 0;
      m.tweenDuration = 0.76;
    },
    [reducedMotion, setInspectedWork, startOptionBPortalWalk, triggerReducedSnap]
  );

  const requestGoToWall = useCallback(
    (destinationWall: number) => {
      const m = motionRef.current;
      if (m.mode === 'portal' && m.portal.active) return;

      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      const target = snapToValidStop(destinationWall);
      const dist = Math.abs(target - m.position);

      if (reducedMotion || dist > 3.2) {
        m.position = target;
        m.targetWall = target;
        m.velocity = 0;
        m.mode = 'idle';
        triggerReducedSnap(target);
        return;
      }

      if (dist < 0.01) return;

      m.mode = 'tween';
      m.tweenStartWall = m.position;
      m.targetWall = target;
      m.tweenElapsed = 0;
      m.tweenDuration = dist > 1.4 ? 1.15 : 0.76;
    },
    [reducedMotion, triggerReducedSnap]
  );

  const handleArtworkClick = useCallback(
    (work: ArtworkItem) => {
      if (inspectedWork?.id === work.id) {
        setInspectedWork(null);
        return;
      }
      if (Math.abs(work.globalWall - activeGlobalWall) > 0.2) {
        setInspectedWork(null);
        requestGoToWall(work.globalWall);
      } else {
        setInspectedWork(work);
      }
    },
    [activeGlobalWall, inspectedWork, requestGoToWall, setInspectedWork]
  );

  const schedulePostGlideSettle = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      const m = motionRef.current;
      if (m.mode === 'glide') {
        m.glideInputVel = 0;
        m.targetWall = snapToValidStop(m.position + m.velocity * 0.28);
        m.mode = 'settle';
      }
      settleTimerRef.current = null;
    }, 200);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const m = motionRef.current;
      if (m.mode === 'portal' && m.portal.active) return;

      const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(rawDelta) < 0.4) return;

      if (useMuseumStore.getState().inspectedWork) {
        setInspectedWork(null);
      }

      if (reducedMotion) {
        requestStep(rawDelta > 0 ? 1 : -1);
        return;
      }

      const scale = e.deltaMode === 1 ? 0.44 : 0.036;
      const impulse = rawDelta * scale;

      if (m.mode !== 'glide') {
        m.mode = 'glide';
        m.glideInputVel = m.velocity;
      }

      m.glideInputVel = Math.max(
        -maxWallsPerSec,
        Math.min(maxWallsPerSec, m.glideInputVel * 0.90 + impulse)
      );

      schedulePostGlideSettle();
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };
  }, [maxWallsPerSec, reducedMotion, requestStep, schedulePostGlideSettle, setInspectedWork]);

  useEffect(() => {
    let heldDir: -1 | 1 | null = null;
    let holdPromoteTimer: number | null = null;

    const releaseKey = () => {
      if (holdPromoteTimer !== null) {
        window.clearTimeout(holdPromoteTimer);
        holdPromoteTimer = null;
      }
      if (heldDir !== null) {
        heldDir = null;
        const m = motionRef.current;
        if (m.mode === 'cruise') {
          m.targetWall = snapToValidStop(m.position + m.velocity * 0.24);
          m.mode = 'settle';
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const m = motionRef.current;
      if (m.mode === 'portal' && m.portal.active) return;

      if (e.key === 'Escape') {
        setInspectedWork(null);
        return;
      }
      if (e.key === 'Enter' && isDoorwayWall(useMuseumStore.getState().activeGlobalWall)) {
        e.preventDefault();
        requestStep(1);
        return;
      }
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (e.repeat) return;

      const dir: -1 | 1 = e.key === 'ArrowRight' ? 1 : -1;
      releaseKey();
      heldDir = dir;

      requestStep(dir);

      holdPromoteTimer = window.setTimeout(() => {
        if (heldDir === dir && !reducedMotion && motionRef.current.mode !== 'portal') {
          const mc = motionRef.current;
          mc.mode = 'cruise';
          mc.cruiseDir = dir;
          mc.cruiseElapsed = 0.24;
        }
      }, 240);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (
        (e.key === 'ArrowLeft' && heldDir === -1) ||
        (e.key === 'ArrowRight' && heldDir === 1)
      ) {
        releaseKey();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseKey);
    return () => {
      releaseKey();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseKey);
    };
  }, [reducedMotion, requestStep, setInspectedWork]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (motionRef.current.mode === 'portal') return;
    dragStateRef.current = { active: true, lastX: e.clientX, lastTime: performance.now() };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;
    if (motionRef.current.mode === 'portal') return;

    const now = performance.now();
    const dt = Math.max(0.008, (now - drag.lastTime) / 1000);
    const dx = e.clientX - drag.lastX;
    drag.lastX = e.clientX;
    drag.lastTime = now;

    if (reducedMotion || Math.abs(dx) < 1) return;

    if (inspectedWork) setInspectedWork(null);

    const m = motionRef.current;
    m.mode = 'glide';
    const dragVel = -dx / 190 / dt;
    m.glideInputVel = Math.max(-maxWallsPerSec, Math.min(maxWallsPerSec, dragVel * 0.92));
  };

  const handlePointerUp = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    schedulePostGlideSettle();
  };

  const roomMeta = ROOMS[roomIndex] ?? ROOMS[0];
  const nextRoomMeta = atDoorway ? ROOMS[roomIndex + 1] : null;

  const windowedWorks = useMemo(
    () => ALL_ARTWORKS.filter((w) => Math.abs(w.globalWall - activeGlobalWall) <= 3),
    [activeGlobalWall]
  );

  const visiblePillars = useMemo(() => {
    const edges = new Set<number>();
    for (let w = activeGlobalWall - 2; w <= activeGlobalWall + 2; w++) {
      if (w < 0 || isDoorwayWall(w)) continue;
      if (!isDoorwayWall(w - 1)) edges.add(w - 0.5);
      if (!isDoorwayWall(w + 1)) edges.add(w + 0.5);
    }
    return Array.from(edges);
  }, [activeGlobalWall]);

  const visibleDoorways = useMemo(() => {
    const portals: { doorwayGlobalWall: number; nextRoomIndex: number }[] = [];
    for (let r = 0; r < TOTAL_ROOMS - 1; r++) {
      const dWall = r * ROOM_STRIDE + WALLS_PER_ROOM;
      if (Math.abs(dWall - activeGlobalWall) <= 3) {
        portals.push({ doorwayGlobalWall: dWall, nextRoomIndex: r + 1 });
      }
    }
    return portals;
  }, [activeGlobalWall]);

  const activeWallWorks = useMemo(
    () => ALL_ARTWORKS.filter((w) => w.globalWall === activeGlobalWall),
    [activeGlobalWall]
  );

  const centerWork = useMemo(
    () => activeWallWorks.find((w) => w.slotInWall === 1) ?? activeWallWorks[0],
    [activeWallWorks]
  );
  const displayWork = inspectedWork ?? hoveredWork ?? centerWork;

  const nextButtonLabel = atDoorway && nextRoomMeta
    ? `Enter ${nextRoomMeta.title.split('·')[0].trim()} →`
    : localWallIndex === WALLS_PER_ROOM - 1 && roomIndex < TOTAL_ROOMS - 1
      ? 'To Entrance →'
      : 'Next wall →';

  const prevButtonLabel = atDoorway
    ? `← Back to ${roomMeta.title.split('·')[0].trim()}`
    : localWallIndex === 0 && roomIndex > 0
      ? '← To Entrance'
      : '← Prev wall';

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      style={{
        position: 'fixed',
        inset: 0,
        width: '100dvw',
        height: '100dvh',
        overflow: 'hidden',
        background: '#1E1510',
        cursor: 'none',
      }}
    >
      <CustomCursor
        isHoveringArtwork={Boolean(hoveredWork)}
        isHoveringPortal={hoveredPortal}
        isMoving={isMoving}
      />

      <Leva
        hidden={!showDebug}
        collapsed
        theme={{
          colors: {
            elevation1: '#362B20',
            elevation2: '#241D17',
            elevation3: '#4A3B2C',
            accent1: '#C8B08A',
            accent2: '#DFC9A4',
            highlight1: '#F7F1E5',
            highlight2: '#DFD2BC',
            highlight3: '#B5A48B',
          },
        }}
      />

      <Canvas
        dpr={[0.85, 1.25]}
        camera={{ position: [0, 1.5, 6.4], fov: 41, near: 0.1, far: 60 }}
        onPointerMissed={() => {
          if (inspectedWork) setInspectedWork(null);
        }}
      >
        <color attach="background" args={['#1E1610']} />
        <hemisphereLight args={['#FFF2DC', '#2A1F16', 0.85]} />
        <directionalLight position={[-3.2, 5.4, 4.6]} intensity={1.15} color="#FFE4BA" />

        {/* Warm interior museum HDRI environment for metallic gold frames & carved bevels */}
        <Environment resolution={256} frames={1}>
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#FFF0D4"
            scale={[12, 4, 1]}
            position={[0, 6, 2]}
            rotation={[Math.PI / 2, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#FFE0AE"
            scale={[6, 8, 1]}
            position={[-7, 2, 4]}
            rotation={[0, Math.PI / 3, 0]}
          />
          <Lightformer
            form="rect"
            intensity={0.9}
            color="#B89B6E"
            scale={[10, 6, 1]}
            position={[7, 1, 3]}
            rotation={[0, -Math.PI / 3, 0]}
          />
        </Environment>

        <RoomPrewarmer roomIndex={roomIndex} />

        <CameraRig
          motionRef={motionRef}
          springWallRef={springWallRef}
          doorwayLightDipRef={doorwayLightDipRef}
          wallRadius={wallRadius}
          wallBayArc={wallBayArc}
          smoothTime={smoothTime}
          maxWallsPerSec={maxWallsPerSec}
        />

        <CurvedWall
          wallRadius={wallRadius}
          wallBayArc={wallBayArc}
          roomIndex={roomIndex}
          springPosRef={springWallRef}
          hoveredAngleRef={hoveredAngleRef}
          doorwayLightDipRef={doorwayLightDipRef}
        />

        {visiblePillars.map((edge) => (
          <Pillar
            key={`pillar-${edge}`}
            globalBayEdge={edge}
            roomIndex={roomIndex}
            springWallRef={springWallRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
          />
        ))}

        {windowedWorks.map((work) => (
          <Artwork
            key={work.id}
            work={work}
            springWallRef={springWallRef}
            hoveredAngleRef={hoveredAngleRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
            isWallActive={work.globalWall === activeGlobalWall && !isMoving}
            isHovered={hoveredWork?.id === work.id && !isMoving}
            isInspected={inspectedWork?.id === work.id}
            hasFocusedWork={Boolean(inspectedWork || hoveredWork)}
            labelsVisible={labelsVisible}
            onHover={(h) => setHoveredWork(h ? work : null)}
            onClickArtwork={() => handleArtworkClick(work)}
          />
        ))}

        {visibleDoorways.map(({ doorwayGlobalWall, nextRoomIndex }) => (
          <Archway
            key={`arch-${doorwayGlobalWall}`}
            doorwayGlobalWall={doorwayGlobalWall}
            springWallRef={springWallRef}
            wallRadius={wallRadius}
            wallBayArc={wallBayArc}
            nextRoomTitle={ROOMS[nextRoomIndex].title}
            nextRoomEra={ROOMS[nextRoomIndex].era}
            onHoverPortal={(h) => setHoveredPortal(h)}
            onEnter={() => requestStep(1)}
          />
        ))}

        <ContactShadows
          position={[0, -0.56, 1.5]}
          opacity={0.34}
          scale={20}
          blur={2.6}
          far={4}
          color="#241911"
        />
      </Canvas>

      {/* 150ms Warm Threshold Dissolve Veil for Option B Portal Crossing */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: '#F0E3C4',
          opacity: jumpFadeActive ? 0.92 : portalDissolve,
          pointerEvents: 'none',
          zIndex: 8,
        }}
      />

      {/* Top Orientation Badge */}
      <div
        style={{
          position: 'fixed',
          top: 18,
          left: 22,
          zIndex: 10,
          background: '#F7F1E5',
          border: '1px solid rgba(62, 53, 40, 0.28)',
          padding: '7px 14px',
          fontFamily: 'Georgia, serif',
          fontSize: '12.5px',
          color: '#2D251B',
          opacity: 0.94,
        }}
      >
        {atDoorway && nextRoomMeta ? (
          <>
            <strong>Gallery Threshold</strong> · {roomMeta.title.split('·')[0].trim()} →{' '}
            {nextRoomMeta.title.split('·')[0].trim()}
          </>
        ) : (
          <>
            <strong>{roomMeta.title}</strong> · {roomMeta.era} — Bay {localWallIndex + 1} of{' '}
            {WALLS_PER_ROOM}
          </>
        )}
        {showDebug ? ` · Scale: ${TOTAL_ARTWORKS} works` : ''}
      </div>

      {/* Exit Artwork Focus Button when zoomed into a painting */}
      {inspectedWork && (
        <button
          type="button"
          onClick={() => setInspectedWork(null)}
          style={{
            position: 'fixed',
            top: 18,
            right: 22,
            zIndex: 10,
            background: '#2D251B',
            color: '#FBF4E8',
            border: '1px solid rgba(223, 196, 134, 0.45)',
            padding: '7px 14px',
            fontFamily: 'Georgia, serif',
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          ← Return to Wall (Esc)
        </button>
      )}

      {/* Bottom Navigation & Caption Bar */}
      {(displayWork || atDoorway) && (
        <div
          style={{
            position: 'fixed',
            bottom: 18,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 10,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '8px',
            background: '#F7F1E5',
            border: '1px solid rgba(62, 53, 40, 0.28)',
            padding: '9px 18px',
            fontFamily: 'Georgia, serif',
            color: '#2D251B',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
              type="button"
              onClick={() => requestStep(-1)}
              disabled={roomIndex === 0 && localWallIndex === 0}
              style={{
                background: 'none',
                border: '1px solid rgba(62,53,40,0.28)',
                padding: '4px 10px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '12.5px',
              }}
            >
              {prevButtonLabel}
            </button>

            <div
              style={{
                textAlign: 'center',
                minWidth: '250px',
                maxWidth: '340px',
                opacity: labelsVisible ? 1 : 0,
                transition: `opacity ${labelsVisible ? 240 : 120}ms ease-out`,
              }}
            >
              {atDoorway && nextRoomMeta ? (
                <>
                  <div style={{ fontSize: '13.5px', fontWeight: 600 }}>
                    Entrance · {nextRoomMeta.title}
                  </div>
                  <div style={{ fontSize: '11.5px', fontStyle: 'italic', color: '#685B4A' }}>
                    {nextRoomMeta.era} · Click archway or press → to step inside
                  </div>
                </>
              ) : (
                displayWork && (
                  <>
                    <div
                      style={{
                        fontSize: '13.5px',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {displayWork.title}
                    </div>
                    <div
                      style={{
                        fontSize: '11.5px',
                        fontStyle: 'italic',
                        color: '#685B4A',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {displayWork.artist}, {displayWork.year} · {displayWork.museum}
                    </div>
                  </>
                )
              )}
            </div>

            <button
              type="button"
              onClick={() => requestStep(1)}
              disabled={roomIndex === TOTAL_ROOMS - 1 && localWallIndex === WALLS_PER_ROOM - 1}
              style={{
                background: atDoorway ? '#2D251B' : 'none',
                color: atDoorway ? '#FBF4E8' : 'inherit',
                border: '1px solid rgba(62,53,40,0.28)',
                padding: '4px 10px',
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '12.5px',
              }}
            >
              {nextButtonLabel}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {ROOMS.map((r) => (
              <button
                key={r.index}
                type="button"
                onClick={() => requestGoToWall(roomToGlobalWall(r.index, 0))}
                title={`${r.title} (${r.era})`}
                style={{
                  width: r.index === roomIndex ? '20px' : '10px',
                  height: '5px',
                  border: 'none',
                  background: r.index === roomIndex ? '#2D251B' : 'rgba(45, 37, 27, 0.25)',
                  cursor: 'pointer',
                  padding: 0,
                  transition: 'width 200ms ease',
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};