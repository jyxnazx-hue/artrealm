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
        // Anchor at the center of the 38px ring; pill extends cleanly to the right
        cursorRef.current.style.transform = `translate3d(${current.x}px, ${current.y}px, 0)`;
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
        }}
      >
        {/* Artwork Hover: 38px hollow metallic ring centered on cursor + "Look closer" pill to the right */}
        {isHoveringArtwork ? (
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <svg
              width="38"
              height="38"
              viewBox="0 0 38 38"
              fill="none"
              style={{
                transform: `translate(-50%, -50%) ${isPressed ? 'scale(0.92)' : 'scale(1)'}`,
                transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                filter: 'drop-shadow(0 2px 5px rgba(59, 39, 22, 0.35))',
              }}
            >
              <defs>
                <linearGradient
                  id="artrealm-ring-38"
                  x1="0"
                  y1="0"
                  x2="38"
                  y2="38"
                  gradientUnits="userSpaceOnUse"
                >
                  <stop offset="0%" stopColor="#FFE2A8" />
                  <stop offset="50%" stopColor="#C49C72" />
                  <stop offset="100%" stopColor="#8C673E" />
                </linearGradient>
              </defs>
              <circle cx="19" cy="19" r="17.5" stroke="#3B2716" strokeWidth="1" strokeOpacity="0.65" />
              <circle cx="19" cy="19" r="16" stroke="url(#artrealm-ring-38)" strokeWidth="2" />
            </svg>

            {/* "Look closer" pill positioned strictly to the right of the ring */}
            <div
              style={{
                position: 'absolute',
                left: '26px',
                top: '0',
                transform: 'translateY(-50%)',
                whiteSpace: 'nowrap',
                background: '#EFE3CC',
                color: '#3A2A1E',
                border: '1px solid #8C673E',
                borderRadius: '999px',
                padding: '3px 10px',
                fontFamily: 'Georgia, "EB Garamond", serif',
                fontSize: '12px',
                letterSpacing: '0.02em',
                boxShadow: '0 2px 8px rgba(59, 39, 22, 0.25)',
              }}
            >
              Look closer
            </div>
          </div>
        ) : showHorizontalArrows ? (
          /* Horizontal Travel: Brushed-gold metallic bar with two sharp pointed arrowheads */
          <svg
            width="50"
            height="16"
            viewBox="0 0 50 16"
            fill="none"
            style={{
              transform: 'translate(-50%, -50%)',
              filter: 'drop-shadow(0 1px 4px rgba(59, 39, 22, 0.45))',
            }}
          >
            <defs>
              <linearGradient
                id="artrealm-gold-arrow"
                x1="0"
                y1="8"
                x2="50"
                y2="8"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#C49C72" />
                <stop offset="30%" stopColor="#FFE2A8" />
                <stop offset="70%" stopColor="#FFE2A8" />
                <stop offset="100%" stopColor="#C49C72" />
              </linearGradient>
            </defs>
            <line
              x1="8"
              y1="8"
              x2="42"
              y2="8"
              stroke="url(#artrealm-gold-arrow)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <polygon points="1,8 10,3.2 8.2,8 10,12.8" fill="url(#artrealm-gold-arrow)" />
            <polygon points="49,8 40,3.2 41.8,8 40,12.8" fill="url(#artrealm-gold-arrow)" />
          </svg>
        ) : isHoveringPortal ? (
          <svg
            width="34"
            height="34"
            viewBox="0 0 34 34"
            fill="none"
            style={{
              transform: 'translate(-50%, -50%)',
              filter: 'drop-shadow(0 2px 5px rgba(59, 39, 22, 0.35))',
            }}
          >
            <circle cx="17" cy="17" r="14.5" stroke="#FFE2A8" strokeWidth="1.7" />
          </svg>
        ) : (
          <div
            style={{
              width: '8px',
              height: '8px',
              transform: 'translate(-50%, -50%)',
              borderRadius: '999px',
              background: 'radial-gradient(circle at 35% 35%, #FFE2A8, #C49C72)',
              border: '1px solid #3B2716',
              boxShadow: '0 1px 4px rgba(59, 39, 22, 0.4)',
            }}
          />
        )}
      </div>
    </div>
  );
};