// src/stores/ui.store.ts
import { create } from "zustand";
import { immer } from "zustand/middleware/immer";

export type NavKey =
  | "dashboard"
  | "connections"
  | "schema"
  | "architect"
  | "analyzer"
  | "history"
  | "settings";

export type ArchitectTab = "migration" | "rollback";

interface UIState {
  sidebarOpen: boolean;
  activeNav: NavKey;
  modals: { connectionForm: boolean; deleteConfirm: boolean };
  architectTab: ArchitectTab;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setActiveNav: (nav: NavKey) => void;
  setModal: (key: keyof UIState["modals"], open: boolean) => void;
  setArchitectTab: (tab: ArchitectTab) => void;
}

export const useUIStore = create<UIState>()(
  immer((set) => ({
    sidebarOpen: true,
    activeNav: "connections",
    modals: { connectionForm: false, deleteConfirm: false },
    architectTab: "migration",
    setSidebarOpen: (open) =>
      set((state) => {
        state.sidebarOpen = open;
      }),
    toggleSidebar: () =>
      set((state) => {
        state.sidebarOpen = !state.sidebarOpen;
      }),
    setActiveNav: (nav) =>
      set((state) => {
        state.activeNav = nav;
      }),
    setModal: (key, open) =>
      set((state) => {
        state.modals[key] = open;
      }),
    setArchitectTab: (tab) =>
      set((state) => {
        state.architectTab = tab;
      }),
  })),
);
