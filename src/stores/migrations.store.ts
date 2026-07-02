// src/stores/migrations.store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type { AIGenerationOutput } from "@/types/migration.types";
import apiClient from "@/types/apiClient";

export interface MigrationHistoryEntry {
  id: string;
  createdAt: string;
  connectionId: string;
  connectionLabel: string;
  prompt: string;
  status?: string;
  output: AIGenerationOutput;
}

interface MigrationsState {
  entries: MigrationHistoryEntry[];
  initialize: () => Promise<void>;
  add: (entry: Omit<MigrationHistoryEntry, "id" | "createdAt">) => Promise<string>;
  remove: (id: string) => Promise<void>;
  clear: () => Promise<void>;
  updateStatus: (id: string, status: string, appliedAt?: string | null) => Promise<void>;
}

export const useMigrationsStore = create<MigrationsState>()(
  persist(
    immer((set, get) => ({
      entries: [],
      initialize: async () => {
        try {
          const res = await apiClient.get("/migrations");
          if (res.data?.success) {
            set((state) => {
              state.entries = res.data.data;
            });
          }
        } catch (err) {
          console.error("Failed to load migration history from backend:", err);
        }
      },
      add: async (entry) => {
        try {
          const res = await apiClient.post("/migrations", {
            connectionId: entry.connectionId,
            prompt: entry.prompt,
            description: entry.output.analysis,
            status: entry.status || "pending",
            type: "forward",
            sqlUp: entry.output.migrationSql,
            sqlDown: entry.output.rollbackSql,
            aiOutput: {
              affectedTables: entry.output.affectedTables,
              potentialRisks: entry.output.potentialRisks,
              lockingWarnings: entry.output.lockingWarnings,
              confidenceScore: entry.output.confidenceScore,
              conventionsDetected: entry.output.conventionsDetected,
              createdDetails: entry.output.createdDetails
            }
          });

          if (res.data?.success) {
            const saved = res.data.data;
            set((state) => {
              state.entries.unshift(saved);
            });
            return saved.id;
          }
        } catch (err) {
          console.error("Failed to save migration to database:", err);
        }
        return "";
      },
      remove: async (id) => {
        try {
          const res = await apiClient.delete(`/migrations/${id}`);
          if (res.data?.success) {
            set((state) => {
              state.entries = state.entries.filter((e) => e.id !== id);
            });
          }
        } catch (err) {
          console.error("Failed to delete migration from database:", err);
        }
      },
      clear: async () => {
        try {
          const entries = get().entries;
          for (const e of entries) {
            await apiClient.delete(`/migrations/${e.id}`);
          }
          set((state) => {
            state.entries = [];
          });
        } catch (err) {
          console.error("Failed to clear migration history from database:", err);
        }
      },
      updateStatus: async (id, status, appliedAt = null) => {
        try {
          const res = await apiClient.patch(`/migrations/${id}`, { status, appliedAt });
          if (res.data?.success) {
            set((state) => {
              const entry = state.entries.find((e) => e.id === id);
              if (entry) {
                entry.status = status;
              }
            });
          }
        } catch (err) {
          console.error("Failed to update migration status on backend:", err);
          // Fallback to local state if backend is offline
          set((state) => {
            const entry = state.entries.find((e) => e.id === id);
            if (entry) {
              entry.status = status;
            }
          });
        }
      },
    })),
    {
      name: "db-architect-migrations",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        entries: state.entries,
      }),
    },
  ),
);
