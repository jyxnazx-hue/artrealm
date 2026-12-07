import { create } from 'zustand';

export interface ArtworkItem {
  id: string;
  globalIndex: number;
  roomIndex: number;
  wallIndex: number;      // 0..11 within room
  globalWall: number;     // Continuous gallery coordinate: roomIndex * 13 + wallIndex
  slotInWall: 0 | 1 | 2;  // Left (0), Center (1), Right (2)
  title: string;
  artist: string;
  year: number;
  aspectRatio: number;
  toneHex: string;
  glowHex: string;
}

export interface RoomMeta {
  index: number;
  title: string;
  era: string;
}

const SEED_WORKS = [
  { title: 'Impression, Sunrise', artist: 'Claude Monet', year: 1872, aspectRatio: 1.31, toneHex: '#8A9AA3', glowHex: '#FFE4B5' },
  { title: 'Harbor at Le Havre', artist: 'Eugène Boudin', year: 1873, aspectRatio: 1.38, toneHex: '#9BA5A8', glowHex: '#FFF0D4' },
  { title: 'The Boat Studio', artist: 'Claude Monet', year: 1874, aspectRatio: 1.24, toneHex: '#7A8F82', glowHex: '#E8F2D8' },
  { title: 'The Seine at Port-Marly', artist: 'Alfred Sisley', year: 1875, aspectRatio: 1.34, toneHex: '#8D9CA6', glowHex: '#FFEBC4' },
  { title: 'Woman with a Parasol', artist: 'Claude Monet', year: 1875, aspectRatio: 0.84, toneHex: '#889EAB', glowHex: '#FFF3D6' },
  { title: 'Bal du moulin de la Galette', artist: 'Pierre-Auguste Renoir', year: 1876, aspectRatio: 1.32, toneHex: '#848A9C', glowHex: '#FFE2B0' },
  { title: 'The Saint-Lazare Station', artist: 'Claude Monet', year: 1877, aspectRatio: 1.36, toneHex: '#838F99', glowHex: '#F7E7C8' },
  { title: 'Paris Street; Rainy Day', artist: 'Gustave Caillebotte', year: 1877, aspectRatio: 1.28, toneHex: '#8A9094', glowHex: '#EFE6D5' },
  { title: 'The Cliff Walk at Pourville', artist: 'Claude Monet', year: 1882, aspectRatio: 1.25, toneHex: '#83998C', glowHex: '#FFF1D0' },
  { title: 'Morning Haze at Éragny', artist: 'Camille Pissarro', year: 1885, aspectRatio: 1.28, toneHex: '#B3988E', glowHex: '#FFE3C8' },
];

const ROOM_THEMES = [
  { title: 'Harbors & Morning Mist', era: '1872–1874' },
  { title: 'The Seine at Argenteuil', era: '1874–1876' },
  { title: 'Boulevards & Steam', era: '1877–1879' },
  { title: 'Normandy Cliffs & Sea', era: '1880–1883' },
  { title: 'Gardens & Shifting Light', era: '1884–1888' },
];

export const WORKS_PER_WALL = 3;
export const WALLS_PER_ROOM = 12;
export const ROOM_STRIDE = WALLS_PER_ROOM + 1; // 12 artwork walls + 1 doorway threshold bay
export const WORKS_PER_ROOM = WORKS_PER_WALL * WALLS_PER_ROOM; // 36 works
export const TOTAL_ROOMS = 14;
export const TOTAL_ARTWORKS = WORKS_PER_ROOM * TOTAL_ROOMS; // 504 works
export const MAX_GLOBAL_WALL = (TOTAL_ROOMS - 1) * ROOM_STRIDE + (WALLS_PER_ROOM - 1);

export const ROOMS: RoomMeta[] = Array.from({ length: TOTAL_ROOMS }, (_, i) => {
  const theme = ROOM_THEMES[i % ROOM_THEMES.length];
  return {
    index: i,
    title: `Gallery ${String(i + 1).padStart(2, '0')} · ${theme.title}`,
    era: theme.era,
  };
});

export const ALL_ARTWORKS: ArtworkItem[] = Array.from({ length: TOTAL_ARTWORKS }, (_, i) => {
  const seed = SEED_WORKS[i % SEED_WORKS.length];
  const roomIndex = Math.floor(i / WORKS_PER_ROOM);
  const indexInRoom = i % WORKS_PER_ROOM;
  const wallIndex = Math.floor(indexInRoom / WORKS_PER_WALL);
  const globalWall = roomIndex * ROOM_STRIDE + wallIndex;
  const slotInWall = (indexInRoom % WORKS_PER_WALL) as 0 | 1 | 2;
  const cycle = Math.floor(i / SEED_WORKS.length);

  return {
    id: `art-${String(i + 1).padStart(3, '0')}`,
    globalIndex: i,
    roomIndex,
    wallIndex,
    globalWall,
    slotInWall,
    title: cycle === 0 ? seed.title : `${seed.title} (Study ${cycle + 1})`,
    artist: seed.artist,
    year: seed.year + (cycle % 4),
    aspectRatio: seed.aspectRatio,
    toneHex: seed.toneHex,
    glowHex: seed.glowHex,
  };
});

export function roomToGlobalWall(roomIndex: number, wallIndex = 0): number {
  return roomIndex * ROOM_STRIDE + wallIndex;
}

/** Snap any continuous gallery position to the nearest valid artwork wall (never stopping inside a doorway) */
export function snapToValidArtworkWall(rawWall: number, biasDir = 0): number {
  const clamped = Math.max(0, Math.min(MAX_GLOBAL_WALL, rawWall));
  const rounded = Math.round(clamped);
  const room = Math.floor(rounded / ROOM_STRIDE);
  const local = rounded % ROOM_STRIDE;

  if (local === WALLS_PER_ROOM) {
    // Landing on a doorway index (12): resolve to the side matching travel direction
    if (biasDir >= 0 && room < TOTAL_ROOMS - 1) {
      return (room + 1) * ROOM_STRIDE;
    }
    return room * ROOM_STRIDE + (WALLS_PER_ROOM - 1);
  }
  return rounded;
}

/** Compute next/prev artwork wall stepping cleanly over doorway bays */
export function getAdjacentArtworkWall(currentWall: number, delta: -1 | 1): number {
  const base = snapToValidArtworkWall(currentWall, delta);
  const room = Math.floor(base / ROOM_STRIDE);
  const local = base % ROOM_STRIDE;

  if (delta === 1) {
    if (local === WALLS_PER_ROOM - 1 && room < TOTAL_ROOMS - 1) {
      return (room + 1) * ROOM_STRIDE;
    }
    return Math.min(MAX_GLOBAL_WALL, base + 1);
  } else {
    if (local === 0 && room > 0) {
      return (room - 1) * ROOM_STRIDE + (WALLS_PER_ROOM - 1);
    }
    return Math.max(0, base - 1);
  }
}

export type MotionMode = 'idle' | 'tween' | 'glide' | 'cruise' | 'settle';

export interface MotionController {
  mode: MotionMode;
  position: number;        // Continuous gallery wall coordinate
  velocity: number;        // Current velocity (walls/sec)
  targetWall: number;      // Destination artwork wall for tween / settle
  tweenStartWall: number;  // Origin wall for 850ms ease-in-out step
  tweenElapsed: number;    // Seconds elapsed in current tween
  tweenDuration: number;   // 0.85s for single bay, 1.7s for doorway crossing
  glideInputVel: number;   // Target velocity driven by wheel/trackpad/drag
  cruiseDir: -1 | 0 | 1;   // Direction for held-key / chained cruise
  cruiseElapsed: number;   // Seconds elapsed in cruise (for 300ms ease-in)
}

export function createInitialMotionController(initialWall = 0): MotionController {
  return {
    mode: 'idle',
    position: initialWall,
    velocity: 0,
    targetWall: initialWall,
    tweenStartWall: initialWall,
    tweenElapsed: 0,
    tweenDuration: 0.85,
    glideInputVel: 0,
    cruiseDir: 0,
    cruiseElapsed: 0,
  };
}

export interface MuseumState {
  /** Single source of truth for both header ("Bay X of 12") and 14-room progress strip */
  activeGlobalWall: number;
  hoveredWork: ArtworkItem | null;
  isMoving: boolean;
  jumpFadeActive: boolean;

  setHoveredWork: (work: ArtworkItem | null) => void;
  setIsMoving: (moving: boolean) => void;
  syncActiveWall: (rawPosition: number) => void;
  triggerReducedSnap: (destinationWall: number) => void;
}

export const useMuseumStore = create<MuseumState>((set, get) => ({
  activeGlobalWall: 0,
  hoveredWork: null,
  isMoving: false,
  jumpFadeActive: false,

  setHoveredWork: (work) => set({ hoveredWork: work }),

  setIsMoving: (moving) => {
    if (get().isMoving !== moving) {
      set({ isMoving: moving, hoveredWork: moving ? null : get().hoveredWork });
    }
  },

  syncActiveWall: (rawPosition) => {
    const validWall = snapToValidArtworkWall(rawPosition);
    if (validWall !== get().activeGlobalWall) {
      set({ activeGlobalWall: validWall });
    }
  },

  triggerReducedSnap: (destinationWall) => {
    const valid = snapToValidArtworkWall(destinationWall);
    set({ jumpFadeActive: true, isMoving: true, hoveredWork: null });
    window.setTimeout(() => {
      set({ activeGlobalWall: valid });
      window.setTimeout(() => {
        set({ jumpFadeActive: false, isMoving: false });
      }, 125);
    }, 125);
  },
}));