import { create } from 'zustand';
import { GENERATED_WORKS } from '../data/generatedCollection';

export interface ArtworkItem {
  id: string;
  globalIndex: number;
  roomIndex: number;
  wallIndex: number;
  globalWall: number;     // Continuous coordinate including doorway stops
  slotInWall: 0 | 1 | 2;  // Left (0), Center (1), Right (2)
  title: string;
  artist: string;
  year: number;
  movement: string;
  medium: string;
  museum: string;
  license: string;
  imageUrl: string | null;
  aspectRatio: number;
  toneHex: string;
  glowHex: string;
}

export interface RoomMeta {
  index: number;
  title: string;
  era: string;
}

const FALLBACK_SEEDS = [
  { title: 'The Dancing Couple', artist: 'Jan Steen', year: 1663, movement: 'Dutch Golden Age', aspectRatio: 1.38, toneHex: '#7B6956', glowHex: '#FFE8C2' },
  { title: 'Girl with a Pearl Earring', artist: 'Johannes Vermeer', year: 1665, movement: 'Dutch Golden Age', aspectRatio: 0.86, toneHex: '#5A6770', glowHex: '#FFF0D8' },
  { title: 'Two Women at a Window', artist: 'Bartolomé Esteban Murillo', year: 1655, movement: 'Baroque', aspectRatio: 0.82, toneHex: '#6E5E4F', glowHex: '#FFE8C2' },
  { title: 'Flower Still Life', artist: 'Ambrosius Bosschaert', year: 1614, movement: 'Dutch Golden Age', aspectRatio: 1.32, toneHex: '#686A5C', glowHex: '#FFF0D4' },
  { title: 'The Threatened Swan', artist: 'Jan Asselijn', year: 1650, movement: 'Dutch Golden Age', aspectRatio: 1.24, toneHex: '#757B72', glowHex: '#FFF2DC' },
  { title: 'The Garden of Love', artist: 'Peter Paul Rubens', year: 1633, movement: 'Flemish Baroque', aspectRatio: 1.42, toneHex: '#7D6A54', glowHex: '#FFE6BE' },
];

export const WORKS_PER_WALL = 3;
export const TOTAL_ROOMS = 3;
export const WALLS_PER_ROOM = GENERATED_WORKS.length >= 54 ? 6 : 4;
export const ROOM_STRIDE = WALLS_PER_ROOM + 1; // Artwork walls + 1 doorway stop bay
export const WORKS_PER_ROOM = WORKS_PER_WALL * WALLS_PER_ROOM;
export const TOTAL_ARTWORKS = WORKS_PER_ROOM * TOTAL_ROOMS;
export const MAX_GLOBAL_WALL = (TOTAL_ROOMS - 1) * ROOM_STRIDE + (WALLS_PER_ROOM - 1);

export const ROOMS: RoomMeta[] = [
  { index: 0, title: 'Gallery 01 · Dutch Golden Age — Interiors & Light', era: '1610–1685' },
  { index: 1, title: 'Gallery 02 · Dutch Golden Age — Still Life & Flora', era: '1615–1705' },
  { index: 2, title: 'Gallery 03 · Baroque & Golden Age — Portraits & Landscapes', era: '1625–1695' },
];

export const ALL_ARTWORKS: ArtworkItem[] = Array.from({ length: TOTAL_ARTWORKS }, (_, i) => {
  const roomIndex = Math.floor(i / WORKS_PER_ROOM);
  const indexInRoom = i % WORKS_PER_ROOM;
  const wallIndex = Math.floor(indexInRoom / WORKS_PER_WALL);
  const globalWall = roomIndex * ROOM_STRIDE + wallIndex;
  const slotInWall = (indexInRoom % WORKS_PER_WALL) as 0 | 1 | 2;

  const real = GENERATED_WORKS[i];
  const fallback = FALLBACK_SEEDS[i % FALLBACK_SEEDS.length];

  if (real) {
    return {
      id: real.id,
      globalIndex: i,
      roomIndex,
      wallIndex,
      globalWall,
      slotInWall,
      title: real.title,
      artist: real.artist,
      year: real.year,
      movement: real.movement,
      medium: real.medium,
      museum: real.museum,
      license: real.license,
      imageUrl: real.imageUrl,
      aspectRatio: real.aspectRatio,
      toneHex: fallback.toneHex,
      glowHex: fallback.glowHex,
    };
  }

  return {
    id: `art-${String(i + 1).padStart(2, '0')}`,
    globalIndex: i,
    roomIndex,
    wallIndex,
    globalWall,
    slotInWall,
    title: fallback.title,
    artist: fallback.artist,
    year: fallback.year,
    movement: fallback.movement,
    medium: 'Oil on canvas',
    museum: 'Open Access Collection',
    license: 'CC0 1.0 Public Domain',
    imageUrl: null,
    aspectRatio: fallback.aspectRatio,
    toneHex: fallback.toneHex,
    glowHex: fallback.glowHex,
  };
});

/** Returns true if the given globalWall index is an archway entrance between two galleries */
export function isDoorwayWall(wall: number): boolean {
  const rounded = Math.round(wall);
  const room = Math.floor(rounded / ROOM_STRIDE);
  const local = rounded % ROOM_STRIDE;
  return room >= 0 && room < TOTAL_ROOMS - 1 && local === WALLS_PER_ROOM;
}

export function roomToGlobalWall(roomIndex: number, wallIndex = 0): number {
  return roomIndex * ROOM_STRIDE + wallIndex;
}

/**
 * Snaps to the nearest valid bay OR doorway entrance stop so users naturally pause at doors.
 */
export function snapToValidStop(rawWall: number): number {
  const clamped = Math.max(0, Math.min(MAX_GLOBAL_WALL, rawWall));
  return Math.round(clamped);
}

/**
 * Steps one bay at a time—including stopping at the doorway entrance between rooms.
 */
export function getAdjacentStop(currentWall: number, delta: -1 | 1): number {
  const base = snapToValidStop(currentWall);
  return Math.max(0, Math.min(MAX_GLOBAL_WALL, base + delta));
}

export type MotionMode = 'idle' | 'tween' | 'glide' | 'cruise' | 'settle';

export interface MotionController {
  mode: MotionMode;
  position: number;
  velocity: number;
  targetWall: number;
  tweenStartWall: number;
  tweenElapsed: number;
  tweenDuration: number;
  glideInputVel: number;
  cruiseDir: -1 | 0 | 1;
  cruiseElapsed: number;
}

export function createInitialMotionController(initialWall = 0): MotionController {
  return {
    mode: 'idle',
    position: initialWall,
    velocity: 0,
    targetWall: initialWall,
    tweenStartWall: initialWall,
    tweenElapsed: 0,
    tweenDuration: 0.78,
    glideInputVel: 0,
    cruiseDir: 0,
    cruiseElapsed: 0,
  };
}

export interface MuseumState {
  activeGlobalWall: number;
  hoveredWork: ArtworkItem | null;
  hoveredPortal: boolean;
  inspectedWork: ArtworkItem | null;
  isMoving: boolean;
  jumpFadeActive: boolean;

  setHoveredWork: (work: ArtworkItem | null) => void;
  setHoveredPortal: (hovered: boolean) => void;
  setInspectedWork: (work: ArtworkItem | null) => void;
  setIsMoving: (moving: boolean) => void;
  syncActiveWall: (rawPosition: number) => void;
  triggerReducedSnap: (destinationWall: number) => void;
}

export const useMuseumStore = create<MuseumState>((set, get) => ({
  activeGlobalWall: 0,
  hoveredWork: null,
  hoveredPortal: false,
  inspectedWork: null,
  isMoving: false,
  jumpFadeActive: false,

  setHoveredWork: (work) => set({ hoveredWork: work }),

  setHoveredPortal: (hovered) => set({ hoveredPortal: hovered }),

  setInspectedWork: (work) => set({ inspectedWork: work }),

  setIsMoving: (moving) => {
    if (get().isMoving !== moving) {
      set({
        isMoving: moving,
        hoveredWork: moving ? null : get().hoveredWork,
        hoveredPortal: moving ? false : get().hoveredPortal,
      });
    }
  },

  syncActiveWall: (rawPosition) => {
    const validStop = snapToValidStop(rawPosition);
    if (validStop !== get().activeGlobalWall) {
      set({ activeGlobalWall: validStop });
    }
  },

  triggerReducedSnap: (destinationWall) => {
    const valid = snapToValidStop(destinationWall);
    set({ jumpFadeActive: true, isMoving: true, hoveredWork: null, inspectedWork: null });
    window.setTimeout(() => {
      set({ activeGlobalWall: valid });
      window.setTimeout(() => {
        set({ jumpFadeActive: false, isMoving: false });
      }, 125);
    }, 125);
  },
}));