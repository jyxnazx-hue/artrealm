import React, { useEffect, useRef, useState } from 'react';

interface CustomCursorProps {
  isHoveringArtwork: boolean;
  isHoveringPortal: boolean;
  isMoving: boolean;
}

export const CustomCursor: React.FC<CustomCursorProps> = ({
  isHoveringArtwork,
  isHoveringPortal,
  isMoving,
}) => {
  const cursorRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [overButton, setOverButton] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [isGlidingHorizontally, setIsGlidingHorizontally] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)');
    if (!mq.matches) return;

    const target = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
    const current = { x: target.x, y: target.y };
    let lastX = target.x;
    let lastY = target.y;
    let glideTimeout = 0;
    let rafId = 0;

    const onMove = (e: PointerEvent) => {
      const dx = Math.abs(e.clientX - lastX);
      const dy = Math.abs(e.clientY - lastY);
      lastX = e.clientX;
      lastY = e.clientY;

      target.x = e.clientX;
      target.y = e.clientY;
      setVisible(true);

      const el = e.target as HTMLElement | null;
      setOverButton(Boolean(el?.closest('button, a, input')));

      if (dx > 1.4 && dx >= dy * 0.85) {
        setIsGlidingHorizontally(true);
        window.clearTimeout(glideTimeout);
        glideTimeout = window.setTimeout(() => {
          setIsGlidingHorizontally(false);
        }, 170);
      }
    };

    const onDown = () => setIsPressed(true);
    const onUp = () => setIsPressed(false);
    const onLeave = () => setVisible(false);

    const tick = () => {
      current.x += (target.x - current.x) * 0.42;
      current.y += (target.y - current.y) * 0.42;

      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate3d(${current.x}px, ${current.y}px, 0) translate(-50%, -50%)`;
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    document.addEventListener('mouseleave', onLeave);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
      window.clearTimeout(glideTimeout);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (!visible || overButton) return null;

  const showHorizontalArrows =
    !isHoveringArtwork && !isHoveringPortal && (isMoving || isGlidingHorizontally);

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 50,
      }}
    >
      <div
        ref={cursorRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transformOrigin: 'center center',
        }}
      >
        {/* Artwork Hover: Clean hollow circular metallic gold rim — ZERO fill and ZERO inner dot */}
        {isHoveringArtwork ? (
          <svg
            width="40"
            height="40"
            viewBox="0 0 40 40"
            fill="none"
            style={{
              transform: isPressed ? 'scale(0.92)' : 'scale(1)',
              transition: 'transform 150ms cubic-bezier(0.22, 1, 0.36, 1)',
              filter: 'drop-shadow(0 2px 5px rgba(18, 12, 6, 0.45))',
            }}
          >
            <defs>
              <linearGradient
                id="artrealm-gold-ring"
                x1="0"
                y1="0"
                x2="40"
                y2="40"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#F5DC9B" />
                <stop offset="40%" stopColor="#C49E52" />
                <stop offset="75%" stopColor="#8F6D2E" />
                <stop offset="100%" stopColor="#E8C87A" />
              </linearGradient>
            </defs>
            <circle cx="20" cy="20" r="18.5" stroke="#261B10" strokeWidth="1" strokeOpacity="0.65" />
            <circle cx="20" cy="20" r="17" stroke="url(#artrealm-gold-ring)" strokeWidth="2.1" />
          </svg>
        ) : showHorizontalArrows ? (
          /* Horizontal Travel: Brushed-gold metallic bar with two sharp pointed arrowheads */
          <svg
            width="52"
            height="16"
            viewBox="0 0 52 16"
            fill="none"
            style={{
              filter: 'drop-shadow(0 1px 4px rgba(18, 12, 6, 0.55))',
            }}
          >
            <defs>
              <linearGradient
                id="artrealm-gold-arrow"
                x1="0"
                y1="8"
                x2="52"
                y2="8"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#C9A255" />
                <stop offset="25%" stopColor="#F4DA96" />
                <stop offset="50%" stopColor="#DFBC70" />
                <stop offset="75%" stopColor="#F4DA96" />
                <stop offset="100%" stopColor="#C9A255" />
              </linearGradient>
            </defs>
            <line
              x1="8"
              y1="8"
              x2="44"
              y2="8"
              stroke="url(#artrealm-gold-arrow)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polygon points="1,8 10,3.2 8.2,8 10,12.8" fill="url(#artrealm-gold-arrow)" />
            <polygon points="51,8 42,3.2 43.8,8 42,12.8" fill="url(#artrealm-gold-arrow)" />
          </svg>
        ) : isHoveringPortal ? (
          /* Portal Entrance Hover: Hollow metallic gold circle */
          <svg
            width="34"
            height="34"
            viewBox="0 0 34 34"
            fill="none"
            style={{ filter: 'drop-shadow(0 2px 5px rgba(18, 12, 6, 0.45))' }}
          >
            <circle cx="17" cy="17" r="14.5" stroke="#E8C87A" strokeWidth="1.7" />
          </svg>
        ) : (
          /* Resting Brushed-Gold Point */
          <div
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '999px',
              background: 'radial-gradient(circle at 35% 35%, #F6DF9E, #B59048)',
              border: '1px solid #261B10',
              boxShadow: '0 1px 4px rgba(18, 12, 6, 0.5)',
            }}
          />
        )}
      </div>
    </div>
  );
};