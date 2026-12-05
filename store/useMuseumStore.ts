import { create } from 'zustand';

interface MuseumState {
  activeIndex: number;
  targetIndex: number;
  roomIndex: number;
  isTransitioning: boolean;
  setActiveIndex: (idx: number) => void;
  setTargetIndex: (idx: number) => void;
  triggerRoomTransition: () => void;
  completeSwap: () => void;
  endTransition: () => void;
}

export const useMuseumStore = create<MuseumState>((set) => ({
  activeIndex: 0,
  targetIndex: 0,
  roomIndex: 0,
  isTransitioning: false,
  setActiveIndex: (idx) => set({ activeIndex: idx }),
  setTargetIndex: (idx) => set({ targetIndex: idx }),
  triggerRoomTransition: () => set({ isTransitioning: true }),
  completeSwap: () => set((state) => ({ roomIndex: state.roomIndex + 1, activeIndex: 0, targetIndex: 0 })),
  endTransition: () => set({ isTransitioning: false }),
}));