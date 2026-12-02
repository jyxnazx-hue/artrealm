import React, { useMemo, useState } from 'react';
import { ArtGlyph } from '../../components/ArtGlyph';
import { ImpressionistWallCanvas } from '../../components/ImpressionistWallCanvas';
import {
  type ArrangementMode,
  IMPRESSIONISM_WORKS,
  type ImpressionistWork,
  Y_DEPTH_LABELS,
} from './impressionismData';
import './exploration.css';

interface ExplorationStageProps {
  onBackToVestibule?: () => void;
  onSelectArtwork?: (work: ImpressionistWork) => void;
}

const BAYS = [
  { id: '1872-73', label: '1872–73' },
  { id: '1874-76', label: '1874–76' },
  { id: '1877-79', label: '1877–79' },
  { id: '1880-86', label: '1880–86' },
];

export const ExplorationStage: React.FC<ExplorationStageProps> = ({
  onBackToVestibule,
  onSelectArtwork,
}) => {
  const [arrangeBy, setArrangeBy] = useState<ArrangementMode>('chronology');
  const [pinnedBayId, setPinnedBayId] = useState<string | null>(null);
  const [yDepth, setYDepth] = useState<1 | 2 | 3 | 4 | 5>(2); // Default: Hushed · 2
  const [isLockedXY, setIsLockedXY] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const [savedIds, setSavedIds] = useState<string[]>(['imp-01', 'imp-02', 'imp-03']);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryQuery, setInquiryQuery] = useState('');

  // Order and optionally filter works by pinned bay
  const arrangedWorks = useMemo(() => {
    const base = pinnedBayId
      ? IMPRESSIONISM_WORKS.filter((w) => w.bayId === pinnedBayId)
      : [...IMPRESSIONISM_WORKS];

    return base.sort((a, b) => {
      if (arrangeBy === 'chronology') return a.year - b.year;
      if (arrangeBy === 'artist') return a.artist.localeCompare(b.artist);
      if (arrangeBy === 'subject') return a.subject.localeCompare(b.subject);
      return a.paletteFamily.localeCompare(b.paletteFamily);
    });
  }, [arrangeBy, pinnedBayId]);

  const PAGE_SIZE = 3;
  const totalPages = Math.max(1, Math.ceil(arrangedWorks.length / PAGE_SIZE));
  const safePage = Math.min(pageIndex, totalPages - 1);
  const visibleWorks = arrangedWorks.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE
  );

  // Sample 2 dominant low-chroma tones from active wall works for Three.js plaster tinting
  const [wallPigmentA, wallPigmentB] = useMemo(() => {
    const lead = visibleWorks[0] ?? IMPRESSIONISM_WORKS[0];
    const second = visibleWorks[1] ?? lead;
    return [lead.wallPigments[0], second.wallPigments[1]];
  }, [visibleWorks]);

  // Count works matching current Y-depth on the active wall
  const matchingYCount = visibleWorks.filter((w) => w.yDepth === yDepth).length;

  // Dynamic Exhibition Cornice string
  const corniceText = useMemo(() => {
    const years = visibleWorks.map((w) => w.year);
    const span =
      years.length > 0
        ? `${Math.min(...years)} – ${Math.max(...years)}`
        : '1872 – 1886';
    return `IMPRESSIONISM · ${arrangeBy.toUpperCase()} · ${span}`;
  }, [arrangeBy, visibleWorks]);

  // Computed curatorial wall text (appears when X+Y locked or a bay is pinned)
  const wallObservation = useMemo(() => {
    if (!isLockedXY && !pinnedBayId) return null;
    const count = visibleWorks.length;
    const register = Y_DEPTH_LABELS[yDepth].toLowerCase();
    return {
      text: `“${count} works hung in ${arrangeBy} sequence share a ${register} atmospheric register.”`,
      sourceNote: `(based on ${count} works)`,
    };
  }, [isLockedXY, pinnedBayId, visibleWorks.length, yDepth, arrangeBy]);

  const toggleSave = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSavedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <main className="stage04-viewport">
      {/* Computer-Generated Three.js Impressionist Plaster & Pigment Atmosphere */}
      <ImpressionistWallCanvas
        pigmentA={wallPigmentA}
        pigmentB={wallPigmentB}
        panOffset={safePage}
      />

      {/* 1. TOP BAR (56px) */}
      <header className="stage04-topbar">
        <button
          type="button"
          className="stage04-back-btn"
          onClick={onBackToVestibule}
        >
          <ArtGlyph name="chevron-left" size={13} />
          <span>Vestibule</span>
        </button>

        <div className="stage04-cornice">{corniceText}</div>

        <div className="stage04-top-actions">
          <button
            type="button"
            className="stage04-icon-trigger"
            onClick={() => setInquiryOpen((v) => !v)}
            aria-label="Open inquiry strip"
          >
            <ArtGlyph name="search" size={14} />
          </button>
          <button type="button" className="stage04-icon-trigger">
            <span>Saved ({savedIds.length})</span>
          </button>
        </div>
      </header>

      {/* Expandable Single-Line Parchment Inquiry Strip */}
      {inquiryOpen && (
        <div className="stage04-inquiry-strip">
          <input
            type="text"
            className="stage04-inquiry-input"
            placeholder="quiet morning mist along the Seine..."
            value={inquiryQuery}
            onChange={(e) => setInquiryQuery(e.target.value)}
            autoFocus
          />
          <div className="stage04-inquiry-chips">
            {['morning mist', 'Seine bridges', 'dappled sun'].map((chip) => (
              <button
                key={chip}
                type="button"
                className="stage04-chip"
                onClick={() => setInquiryQuery(chip)}
              >
                {chip}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="stage04-page-btn"
            onClick={() => {
              setInquiryQuery('');
              setInquiryOpen(false);
            }}
            aria-label="Close inquiry"
          >
            <ArtGlyph name="close" size={13} />
          </button>
        </div>
      )}

      {/* 2. MIDDLE ZONE — THE GALLERY WALL (724px) */}
      <section className="stage04-wall" aria-label="Exhibition Gallery Wall">
        {wallObservation && (
          <div className="stage04-wall-note">
            {wallObservation.text}
            <span>{wallObservation.sourceNote}</span>
          </div>
        )}

        {/* 145cm Eye-Level Centerline Hang */}
        <div className="stage04-hang-row">
          {visibleWorks.map((work, idx) => {
            const isDimmedByY = work.yDepth !== yDepth;
            const isSaved = savedIds.includes(work.id);
            const baseHeight = idx === 1 ? 268 : 238;
            const width = Math.round(baseHeight * work.aspectRatio);

            return (
              <article
                key={work.id}
                className={`stage04-work-unit ${isDimmedByY ? 'is-dimmed' : ''}`}
                onClick={() => onSelectArtwork?.(work)}
              >
                <div
                  className="stage04-placeholder-canvas"
                  style={{
                    width: `${width}px`,
                    height: `${baseHeight}px`,
                    backgroundColor: work.placeholderTone,
                  }}
                >
                  <div className="stage04-placeholder-meta">
                    <span>Artwork 0{idx + 1}</span>
                    <button
                      type="button"
                      className={`stage04-save-pin ${isSaved ? 'is-saved' : ''}`}
                      onClick={(e) => toggleSave(e, work.id)}
                    >
                      <ArtGlyph name="pin-target" size={11} />
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>
                  </div>

                  <div className="stage04-placeholder-meta">
                    <span>{work.subject}</span>
                    <span>Y · {work.yDepth}</span>
                  </div>
                </div>

                <div className="stage04-plaque" style={{ maxWidth: `${width}px` }}>
                  <div className="stage04-plaque-title">
                    {work.title} · {work.artist}, {work.year}
                  </div>
                  <div className="stage04-plaque-hook">{work.hook}</div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Right-Center Y-Axis Architectural Caliper */}
        <aside className="stage04-caliper" aria-label="Visual Density Register">
          {([5, 4, 3, 2, 1] as const).map((level) => {
            const isActive = yDepth === level;
            const isZeroWorks = isActive && matchingYCount === 0;

            return (
              <button
                key={level}
                type="button"
                className="stage04-caliper-step"
                onClick={() => setYDepth(level)}
              >
                {isActive && (
                  <span className="stage04-caliper-whisper">
                    {isZeroWorks
                      ? '0 works in this bay'
                      : `${Y_DEPTH_LABELS[level]} · ${level}`}
                    <span className="stage04-caliper-tick" />
                  </span>
                )}
                {isActive ? (
                  <span
                    className={`stage04-caliper-ring ${
                      isZeroWorks ? 'is-empty' : ''
                    }`}
                  />
                ) : (
                  <span className="stage04-caliper-tick" />
                )}
              </button>
            );
          })}
        </aside>

        {/* 1px Architectural Dado / Wainscoting Line */}
        <div className="stage04-dado-line" />
      </section>

      {/* 3. SPECTRUM RAIL (48px) */}
      <nav className="stage04-spectrum" aria-label="Exhibition Spectrum Rail">
        <button
          type="button"
          className="stage04-rail-arrow"
          onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
          disabled={safePage === 0}
          aria-label="Previous bay"
        >
          <ArtGlyph name="chevron-left" size={13} />
        </button>

        <div className="stage04-spectrum-track">
          {BAYS.map((bay) => {
            const bayWorks = IMPRESSIONISM_WORKS.filter((w) => w.bayId === bay.id);
            const hasVisible = visibleWorks.some((vw) => vw.bayId === bay.id);
            const isPinned = pinnedBayId === bay.id;

            return (
              <div key={bay.id} className="stage04-bay-group">
                <div
                  className={`stage04-bay-slices ${
                    hasVisible ? 'is-active-bay' : ''
                  }`}
                >
                  {bayWorks.map((w) => {
                    const isInView = visibleWorks.some((vw) => vw.id === w.id);
                    const isHit =
                      inquiryQuery.trim().length > 0 &&
                      (w.title.toLowerCase().includes(inquiryQuery.toLowerCase()) ||
                        w.hook.toLowerCase().includes(inquiryQuery.toLowerCase()));

                    return (
                      <span
                        key={w.id}
                        className={`stage04-slice ${isInView ? 'is-in-view' : ''} ${
                          isHit ? 'is-search-hit' : ''
                        }`}
                        style={{ height: `${6 + w.yDepth * 3}px` }}
                        title={`${w.title} (${w.year})`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  className={`stage04-bay-pin-btn ${isPinned ? 'is-pinned' : ''}`}
                  onClick={() => {
                    setPinnedBayId(isPinned ? null : bay.id);
                    setPageIndex(0);
                  }}
                >
                  <span>{bay.label}</span>
                  <ArtGlyph name="pin-target" size={11} />
                </button>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className="stage04-rail-arrow"
          onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
          disabled={safePage >= totalPages - 1}
          aria-label="Next bay"
        >
          <ArtGlyph name="chevron-right" size={13} />
        </button>
      </nav>

      {/* 4. X-AXIS LEDGE STRIP (36px) */}
      <div className="stage04-xledge">
        {pinnedBayId && (
          <>
            <span>Pinned:</span>
            <button
              type="button"
              className="stage04-pinned-pill"
              onClick={() => setPinnedBayId(null)}
            >
              <ArtGlyph name="pin-target" size={11} />
              <span>{pinnedBayId} ×</span>
            </button>
            <span>›</span>
          </>
        )}

        <span>Arrange by:</span>
        <div className="stage04-arrange-options">
          {(
            [
              ['chronology', 'Chronology'],
              ['subject', 'Subject'],
              ['artist', 'Artist'],
              ['palette', 'Palette'],
            ] as const
          ).map(([mode, label], index) => (
            <React.Fragment key={mode}>
              {index > 0 && <span>·</span>}
              <button
                type="button"
                className={`stage04-arrange-btn ${
                  arrangeBy === mode ? 'is-active' : ''
                }`}
                onClick={() => {
                  setArrangeBy(mode);
                  setPageIndex(0);
                }}
              >
                {label}
              </button>
            </React.Fragment>
          ))}
          <span>·</span>
          <button type="button" className="stage04-arrange-btn">
            More ▾
          </button>
        </div>
      </div>

      {/* 5. BOTTOM LEDGE (36px) */}
      <footer className="stage04-bottom-ledge">
        <div className="stage04-bottom-left">
          <span>Y: {Y_DEPTH_LABELS[yDepth]}</span>
          <span>·</span>
          <button
            type="button"
            className={`stage04-lock-btn ${isLockedXY ? 'is-locked' : ''}`}
            onClick={() => setIsLockedXY((v) => !v)}
          >
            {isLockedXY ? 'Locked X+Y' : 'Lock X+Y'}
          </button>
        </div>

        <button type="button" className="stage04-display-btn">
          Display Options
        </button>

        <div className="stage04-pagination">
          <button
            type="button"
            className="stage04-page-btn"
            onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
            disabled={safePage === 0}
            aria-label="Previous wall"
          >
            <ArtGlyph name="chevron-left" size={12} />
          </button>
          <span>
            {safePage + 1} / {totalPages}
          </span>
          <button
            type="button"
            className="stage04-page-btn"
            onClick={() => setPageIndex((p) => Math.min(totalPages - 1, p + 1))}
            disabled={safePage >= totalPages - 1}
            aria-label="Next wall"
          >
            <ArtGlyph name="chevron-right" size={12} />
          </button>
        </div>
      </footer>
    </main>
  );
};