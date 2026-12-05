import { create } from 'zustand';

interface MuseumState {
  targetIndex: number;
  roomIndex: number;
  isTransitioning: boolean;
  setTargetIndex: (idx: number) => void;
  triggerRoomTransition: () => void;
  completeSwap: () => void;
  endTransition: () => void;
}

export const useMuseumStore = create<MuseumState>((set) => ({
  targetIndex: 0,
  roomIndex: 0,
  isTransitioning: false,
  setTargetIndex: (idx) => set({ targetIndex: idx }),
  triggerRoomTransition: () => set({ isTransitioning: true }),
  completeSwap: () => set((state) => ({ roomIndex: state.roomIndex + 1, targetIndex: 0 })),
  endTransition: () => set({ isTransitioning: false }),
}));