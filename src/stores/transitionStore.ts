import { create } from "zustand";

interface TransitionState {
  isTransitioning: boolean;
  overlayVisible: boolean;

  setTransitioning: (v: boolean) => void;
  setOverlayVisible: (v: boolean) => void;
}

export const useTransitionStore = create<TransitionState>((set) => ({
  isTransitioning: false,
  overlayVisible:  false,

  setTransitioning:  (v) => set({ isTransitioning: v }),
  setOverlayVisible: (v) => set({ overlayVisible: v }),
}));
