import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { Leva, useControls } from 'leva';
import { CustomCursor } from './CustomCursor';
import {
  ALL_ARTWORKS,
  createInitialMotionController,
  getAdjacentArtworkWall,
  ROOM_STRIDE,
  ROOMS,
  roomToGlobalWall,
  snapToValidArtworkWall,
  TOTAL_ARTWORKS,
  TOTAL_ROOMS,
  useMuseumStore,
  WALLS_PER_ROOM,
} from '../store/useMuseumStore';
import { Archway } from './Archway';
import { Artwork } from './Artwork';
import { CameraRig } from './CameraRig';
import { CurvedWall } from './CurvedWall';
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
  const isMoving = useMuseumStore((s) => s.isMoving);
  const jumpFadeActive = useMuseumStore((s) => s.jumpFadeActive);

  const setHoveredWork = useMuseumStore((s) => s.setHoveredWork);
  const triggerReducedSnap = useMuseumStore((s) => s.triggerReducedSnap);

  const roomIndex = Math.floor(activeGlobalWall / ROOM_STRIDE);
  const localWallIndex = activeGlobalWall % ROOM_STRIDE;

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
    }, 140);
    return () => window.clearTimeout(timer);
  }, [isMoving]);

  const { wallRadius, wallBayArc, smoothTime, maxWallsPerSec } = useControls(
    'Gallery Motion & Curve',
    {
      wallRadius: { value: 15, min: 11, max: 24, step: 0.5 },
      wallBayArc: { value: 0.55, min: 0.44, max: 0.66, step: 0.01 },
      smoothTime: { value: 0.34, min: 0.22, max: 0.6, step: 0.01 },
      maxWallsPerSec: { value: 2.0, min: 1.0, max: 2.4, step: 0.05 },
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
    if (!hoveredWork) {
      hoveredAngleRef.current = null;
    }
  }, [hoveredWork]);

  const requestStep = useCallback(
    (delta: -1 | 1) => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      const m = motionRef.current;
      const baseWall = m.mode === 'tween' || m.mode === 'settle' ? m.targetWall : m.position;
      const nextWall = getAdjacentArtworkWall(baseWall, delta);

      if (reducedMotion) {
        m.position = nextWall;
        m.targetWall = nextWall;
        m.velocity = 0;
        m.mode = 'idle';
        triggerReducedSnap(nextWall);
        return;
      }

      if (Math.abs(nextWall - m.position) < 0.01) return;

      if (
        m.mode === 'tween' &&
        m.tweenElapsed > 0.12 &&
        Math.sign(m.targetWall - m.position) === delta
      ) {
        m.mode = 'cruise';
        m.cruiseDir = delta;
        m.cruiseElapsed = 0.28;
        m.targetWall = nextWall;

        settleTimerRef.current = window.setTimeout(() => {
          m.targetWall = snapToValidArtworkWall(m.position + delta * 0.4, delta);
          m.mode = 'settle';
        }, 300);
        return;
      }

      const span = Math.abs(nextWall - m.position);
      m.mode = 'tween';
      m.tweenStartWall = m.position;
      m.targetWall = nextWall;
      m.tweenElapsed = 0;
      m.tweenDuration = span > 1.4 ? 1.55 : 0.78;
    },
    [reducedMotion, triggerReducedSnap]
  );

  const requestGoToWall = useCallback(
    (destinationWall: number) => {
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      const target = snapToValidArtworkWall(destinationWall);
      const m = motionRef.current;
      const dist = Math.abs(target - m.position);

      if (reducedMotion || dist > 2.5) {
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
      m.tweenDuration = dist > 1.4 ? 1.55 : 0.78;
    },
    [reducedMotion, triggerReducedSnap]
  );

  // Forward momentum projection so a gentle trackpad swipe walks cleanly to the next bay
  const schedulePostGlideSettle = useCallback(() => {
    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
    }
    settleTimerRef.current = window.setTimeout(() => {
      const m = motionRef.current;
      if (m.mode === 'glide') {
        const bias = Math.sign(m.velocity || m.glideInputVel);
        m.glideInputVel = 0;
        m.targetWall = snapToValidArtworkWall(m.position + m.velocity * 0.44, bias);
        m.mode = 'settle';
      }
      settleTimerRef.current = null;
    }, 150);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(rawDelta) < 0.4) return;

      if (reducedMotion) {
        requestStep(rawDelta > 0 ? 1 : -1);
        return;
      }

      const m = motionRef.current;
      const scale = e.deltaMode === 1 ? 0.36 : 0.022;
      const impulse = rawDelta * scale;

      if (m.mode !== 'glide') {
        m.mode = 'glide';
        m.glideInputVel = m.velocity;
      }

      m.glideInputVel = Math.max(
        -maxWallsPerSec,
        Math.min(maxWallsPerSec, m.glideInputVel * 0.86 + impulse)
      );

      schedulePostGlideSettle();
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    };
  }, [maxWallsPerSec, reducedMotion, requestStep, schedulePostGlideSettle]);

  useEffect(() => {
    let heldDir: -1 | 1 | null = null;
    let holdPromoteTimer: number | null = null;

    const releaseKey = () => {
      if (holdPromoteTimer !== null) {
        window.clearTimeout(holdPromoteTimer);
        holdPromoteTimer = null;
      }
      if (heldDir !== null) {
        const dir = heldDir;
        heldDir = null;
        const m = motionRef.current;
        if (m.mode === 'cruise') {
          m.targetWall = snapToValidArtworkWall(m.position + dir * 0.32, dir);
          m.mode = 'settle';
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      if (e.repeat) return;

      const dir: -1 | 1 = e.key === 'ArrowRight' ? 1 : -1;
      releaseKey();
      heldDir = dir;

      requestStep(dir);

      holdPromoteTimer = window.setTimeout(() => {
        if (heldDir === dir && !reducedMotion) {
          const m = motionRef.current;
          m.mode = 'cruise';
          m.cruiseDir = dir;
          m.cruiseElapsed = 0.24;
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
  }, [reducedMotion, requestStep]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStateRef.current = { active: true, lastX: e.clientX, lastTime: performance.now() };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const now = performance.now();
    const dt = Math.max(0.008, (now - drag.lastTime) / 1000);
    const dx = e.clientX - drag.lastX;
    drag.lastX = e.clientX;
    drag.lastTime = now;

    if (reducedMotion) return;

    const m = motionRef.current;
    m.mode = 'glide';
    const dragVel = -dx / 230 / dt;
    m.glideInputVel = Math.max(-maxWallsPerSec, Math.min(maxWallsPerSec, dragVel * 0.78));
  };

  const handlePointerUp = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    schedulePostGlideSettle();
  };

  const roomMeta = ROOMS[roomIndex] ?? ROOMS[0];

  const windowedWorks = useMemo(
    () => ALL_ARTWORKS.filter((w) => Math.abs(w.globalWall - activeGlobalWall) <= 3),
    [activeGlobalWall]
  );

  const visiblePillars = useMemo(() => {
    const edges = new Set<number>();
    const isDoorwayIndex = (bayIdx: number) =>
      bayIdx >= 0 && bayIdx % ROOM_STRIDE === WALLS_PER_ROOM;

    for (let w = activeGlobalWall - 2; w <= activeGlobalWall + 2; w++) {
      if (w < 0 || isDoorwayIndex(w)) continue;
      if (!isDoorwayIndex(w - 1)) edges.add(w - 0.5);
      if (!isDoorwayIndex(w + 1)) edges.add(w + 0.5);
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
  const displayWork = hoveredWork ?? centerWork;

  const hasNextRoom = roomIndex < TOTAL_ROOMS - 1;
  const hasPrevRoom = roomIndex > 0;
  const isAtRoomEnd = localWallIndex === WALLS_PER_ROOM - 1 && hasNextRoom;
  const isAtRoomStart = localWallIndex === 0 && hasPrevRoom;

  const nextButtonLabel = isAtRoomEnd
    ? `Next room · ${ROOMS[roomIndex + 1].era} →`
    : 'Next wall →';

  const prevButtonLabel = isAtRoomStart
    ? `← Prev room · ${ROOMS[roomIndex - 1].era}`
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
     background: '#2D241C',
     cursor: 'none',
   }}
    >
      <Leva
        hidden={!showDebug}
        collapsed
        theme={{
          colors: {
            elevation1: '#362B20',
            elevation2: '#2D241C',
            elevation3: '#4A3B2C',
            accent1: '#C8B08A',
            accent2: '#DFC9A4',
            highlight1: '#F7F1E5',
            highlight2: '#DFD2BC',
            highlight3: '#B5A48B',
          },
        }}
      />

  <CustomCursor isHoveringArtwork={Boolean(hoveredWork)} isMoving={isMoving} />

   <Canvas
     dpr={[0.85, 1.25]}
     camera={{ position: [0, 1.5, 6.4], fov: 41, near: 0.1, far: 60 }}
   >
        <color attach="background" args={['#3A2E23']} />
        <hemisphereLight args={['#FFFDF8', '#9C876A', 1.75]} />
        <directionalLight position={[0, 4.5, 4.5]} intensity={1.15} color="#FFF8EA" />

        <RoomPrewarmer roomIndex={roomIndex} />

        <CameraRig
          motionRef={motionRef}
          springWallRef={springWallRef}
          doorwayLightDipRef={doorwayLightDipRef}
          smoothTime={smoothTime}
          maxWallsPerSec={maxWallsPerSec}
        />

        <CurvedWall
          wallRadius={wallRadius}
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
            labelsVisible={labelsVisible}
            onHover={(h) => setHoveredWork(h ? work : null)}
            onSelectWall={() => requestGoToWall(work.globalWall)}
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
            labelsVisible={labelsVisible}
            onEnter={() => requestStep(1)}
          />
        ))}

        <ContactShadows
          position={[0, -0.56, 1.5]}
          opacity={0.4}
          scale={20}
          blur={2.5}
          far={4}
          color="#1C140E"
        />
      </Canvas>

      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: '#2D241C',
          opacity: jumpFadeActive ? 0.92 : 0,
          pointerEvents: 'none',
          transition: 'opacity 125ms ease-out',
          zIndex: 8,
        }}
      />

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
          opacity: 0.92,
        }}
      >
        <strong>{roomMeta.title}</strong> · {roomMeta.era} — Bay {localWallIndex + 1} of{' '}
        {WALLS_PER_ROOM}
        {showDebug ? ` · Scale: ${TOTAL_ARTWORKS} works` : ''}
      </div>

      {displayWork && (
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
            </div>

            <button
              type="button"
              onClick={() => requestStep(1)}
              disabled={roomIndex === TOTAL_ROOMS - 1 && localWallIndex === WALLS_PER_ROOM - 1}
              style={{
                background: 'none',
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