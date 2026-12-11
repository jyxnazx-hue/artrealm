import { create } from 'zustand';
import {
  GENERATED_WORKS,
  type PaletteFamily,
  type SubjectCategory,
  type YDepthLevel,
} from '../data/generatedCollection';

export interface ArtworkItem {
  id: string;
  globalIndex: number;
  roomIndex: number;
  wallIndex: number;
  globalWall: number;
  slotInWall: 0 | 1 | 2;
  title: string;
  artist: string;
  year: number;
  movement: string;
  subject: SubjectCategory;
  paletteFamily: PaletteFamily;
  yDepth: YDepthLevel;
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

const FALLBACK_SEEDS: {
  title: string;
  artist: string;
  year: number;
  movement: string;
  subject: SubjectCategory;
  paletteFamily: PaletteFamily;
  yDepth: YDepthLevel;
  aspectRatio: number;
  toneHex: string;
  glowHex: string;
}[] = [
  { title: 'Arrival of the Normandy Train, Gare Saint-Lazare', artist: 'Claude Monet', year: 1877, movement: 'Early Impressionism', subject: 'Modern Paris & Stage', paletteFamily: 'Cerulean & Mist', yDepth: 4, aspectRatio: 1.33, toneHex: '#8E9AA4', glowHex: '#FFE7B0' },
  { title: 'Paris Street; Rainy Day', artist: 'Gustave Caillebotte', year: 1877, movement: 'Early Impressionism', subject: 'Modern Paris & Stage', paletteFamily: 'Cerulean & Mist', yDepth: 5, aspectRatio: 1.30, toneHex: '#889098', glowHex: '#FFE7B0' },
  { title: 'Water Lilies', artist: 'Claude Monet', year: 1906, movement: 'High Impressionism', subject: 'Water & Atmosphere', paletteFamily: 'Emerald & Garden', yDepth: 1, aspectRatio: 1.12, toneHex: '#7A9688', glowHex: '#FFE7B0' },
  { title: 'Two Sisters (On the Terrace)', artist: 'Pierre-Auguste Renoir', year: 1881, movement: 'High Impressionism', subject: 'Figures & Interiors', paletteFamily: 'Coral & Rose', yDepth: 4, aspectRatio: 0.81, toneHex: '#9C8A88', glowHex: '#FFE7B0' },
  { title: 'The Bedroom', artist: 'Vincent van Gogh', year: 1889, movement: 'Post-Impressionism', subject: 'Figures & Interiors', paletteFamily: 'Sunlit Ochre', yDepth: 3, aspectRatio: 1.26, toneHex: '#8F9AA2', glowHex: '#FFE7B0' },
  { title: 'A Sunday on La Grande Jatte', artist: 'Georges Seurat', year: 1884, movement: 'Post-Impressionism', subject: 'Modern Paris & Stage', paletteFamily: 'Emerald & Garden', yDepth: 5, aspectRatio: 1.48, toneHex: '#7F9478', glowHex: '#FFE7B0' },
];

export const WORKS_PER_WALL = 3;
export const TOTAL_ROOMS = 3;
export const WALLS_PER_ROOM = GENERATED_WORKS.length >= 54 ? 6 : 4;
export const ROOM_STRIDE = WALLS_PER_ROOM + 1;
export const WORKS_PER_ROOM = WORKS_PER_WALL * WALLS_PER_ROOM;
export const TOTAL_ARTWORKS = WORKS_PER_ROOM * TOTAL_ROOMS;
export const MAX_GLOBAL_WALL = (TOTAL_ROOMS - 1) * ROOM_STRIDE + (WALLS_PER_ROOM - 1);

export const ROOMS: RoomMeta[] = [
  { index: 0, title: 'Gallery 01 · Early Impressionism — Plein Air & Paris', era: '1865–1878' },
  { index: 1, title: 'Gallery 02 · High Impressionism — Light & Gardens', era: '1879–1906' },
  { index: 2, title: 'Gallery 03 · Post-Impressionism — Color & Impasto', era: '1884–1908' },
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
      subject: real.subject,
      paletteFamily: real.paletteFamily,
      yDepth: real.yDepth,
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
    subject: fallback.subject,
    paletteFamily: fallback.paletteFamily,
    yDepth: fallback.yDepth,
    medium: 'Oil on canvas',
    museum: 'Open Access Collection',
    license: 'CC0 1.0 Public Domain',
    imageUrl: null,
    aspectRatio: fallback.aspectRatio,
    toneHex: fallback.toneHex,
    glowHex: fallback.glowHex,
  };
});

export function isDoorwayWall(wall: number): boolean {
  const rounded = Math.round(wall);
  const room = Math.floor(rounded / ROOM_STRIDE);
  const local = rounded % ROOM_STRIDE;
  return room >= 0 && room < TOTAL_ROOMS - 1 && local === WALLS_PER_ROOM;
}

export function roomToGlobalWall(roomIndex: number, wallIndex = 0): number {
  return roomIndex * ROOM_STRIDE + wallIndex;
}

export function snapToValidStop(rawWall: number): number {
  const clamped = Math.max(0, Math.min(MAX_GLOBAL_WALL, rawWall));
  return Math.round(clamped);
}

export function getAdjacentStop(currentWall: number, delta: -1 | 1): number {
  const base = snapToValidStop(currentWall);
  return Math.max(0, Math.min(MAX_GLOBAL_WALL, base + delta));
}

export type MotionMode = 'idle' | 'tween' | 'glide' | 'cruise' | 'settle' | 'portal';

export interface PortalWalkController {
  active: boolean;
  direction: -1 | 1;
  phase: 'approach' | 'emerge';
  elapsed: number;
  startWall: number;
  destinationWall: number;
}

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
  portal: PortalWalkController;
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
    portal: {
      active: false,
      direction: 1,
      phase: 'approach',
      elapsed: 0,
      startWall: initialWall,
      destinationWall: initialWall,
    },
  };
}

export interface MuseumState {
  activeGlobalWall: number;
  hoveredWork: ArtworkItem | null;
  hoveredPortal: boolean;
  inspectedWork: ArtworkItem | null;
  isMoving: boolean;
  jumpFadeActive: boolean;
  portalDissolve: number;

  setHoveredWork: (work: ArtworkItem | null) => void;
  setHoveredPortal: (hovered: boolean) => void;
  setInspectedWork: (work: ArtworkItem | null) => void;
  setIsMoving: (moving: boolean) => void;
  setPortalDissolve: (opacity: number) => void;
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
  portalDissolve: 0,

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

  setPortalDissolve: (opacity) => {
    const clamped = Math.max(0, Math.min(1, opacity));
    if (Math.abs(clamped - get().portalDissolve) > 0.005) {
      set({ portalDissolve: clamped });
    }
  },

  syncActiveWall: (rawPosition) => {
    const validStop = snapToValidStop(Math.max(0, Math.min(MAX_GLOBAL_WALL, rawPosition)));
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