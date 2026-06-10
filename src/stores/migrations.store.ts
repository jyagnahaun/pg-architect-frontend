// src/stores/migrations.store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { nanoid } from "nanoid";
import type { AIGenerationOutput } from "@/types/migration.types";

export interface MigrationHistoryEntry {
  id: string;
  createdAt: string;
  connectionId: string;
  connectionLabel: string;
  prompt: string;
  output: AIGenerationOutput;
}

interface MigrationsState {
  entries: MigrationHistoryEntry[];
  add: (entry: Omit<MigrationHistoryEntry, "id" | "createdAt">) => string;
  remove: (id: string) => void;
  clear: () => void;
}

export const useMigrationsStore = create<MigrationsState>()(
  persist(
    immer((set) => ({
      entries: [],
      add: (entry) => {
        const id = nanoid();
        set((state) => {
          state.entries.unshift({
            ...entry,
            id,
            createdAt: new Date().toISOString(),
          });
          if (state.entries.length > 100) state.entries.length = 100;
        });
        return id;
      },
      remove: (id) =>
        set((state) => {
          state.entries = state.entries.filter((e) => e.id !== id);
        }),
      clear: () =>
        set((state) => {
          state.entries = [];
        }),
    })),
    {
      name: "db-architect-migrations",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
