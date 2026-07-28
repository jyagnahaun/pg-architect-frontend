// src/stores/recommendation.store.ts
// Tracks the review lifecycle of database recommendations:
// review -> approve -> generate migration -> apply -> document.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { RecommendationStatus } from "@/lib/core/architect/types";

interface RecommendationState {
  status: Record<string, RecommendationStatus>;
  notes: Record<string, string>;
  setStatus: (id: string, status: RecommendationStatus) => void;
  setNote: (id: string, note: string) => void;
  reset: () => void;
}

export const useRecommendationStore = create<RecommendationState>()(
  persist(
    (set) => ({
      status: {},
      notes: {},
      setStatus: (id, status) => set((s) => ({ status: { ...s.status, [id]: status } })),
      setNote: (id, note) => set((s) => ({ notes: { ...s.notes, [id]: note } })),
      reset: () => set({ status: {}, notes: {} }),
    }),
    {
      name: "schemapilot-recommendations",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
