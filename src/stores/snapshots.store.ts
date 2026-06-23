// src/stores/snapshots.store.ts
// Append-only schema snapshot store, persisted to localStorage.
// Capped per connection (last 50 raw snapshots) so we don't blow past quota.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { nanoid } from "nanoid";
import type { DbSchema } from "@/types/database.types";
import { hashSchema } from "@/lib/core/snapshots/diff";

export interface SchemaSnapshot {
  id: string;
  connectionId: string;
  takenAt: string; // ISO
  contentHash: string;
  schema: DbSchema;
  /** Where the snapshot came from. */
  source: "manual" | "drift-monitor" | "post-migration" | "initial-sync";
}

const MAX_PER_CONNECTION = 50;

interface SnapshotsState {
  snapshots: SchemaSnapshot[];
  /** Returns the new snapshot id, or the existing id if hash-identical to the latest. */
  takeSnapshot: (connectionId: string, schema: DbSchema, source?: SchemaSnapshot["source"]) => string;
  list: (connectionId: string, range?: { from?: string; to?: string }) => SchemaSnapshot[];
  latest: (connectionId: string) => SchemaSnapshot | null;
  get: (id: string) => SchemaSnapshot | null;
  clear: (connectionId?: string) => void;
}

export const useSnapshotsStore = create<SnapshotsState>()(
  persist(
    immer((set, get) => ({
      snapshots: [],
      takeSnapshot: (connectionId, schema, source = "manual") => {
        const contentHash = hashSchema(schema);
        const latest = get().latest(connectionId);
        if (latest && latest.contentHash === contentHash) return latest.id;
        const id = nanoid();
        set((state) => {
          state.snapshots.push({
            id,
            connectionId,
            takenAt: new Date().toISOString(),
            contentHash,
            schema,
            source,
          });
          // Cap per connection
          const forConn = state.snapshots.filter((s) => s.connectionId === connectionId);
          if (forConn.length > MAX_PER_CONNECTION) {
            const drop = forConn.length - MAX_PER_CONNECTION;
            const dropIds = new Set(forConn.slice(0, drop).map((s) => s.id));
            state.snapshots = state.snapshots.filter((s) => !dropIds.has(s.id));
          }
        });
        return id;
      },
      list: (connectionId, range) => {
        const all = get().snapshots.filter((s) => s.connectionId === connectionId);
        const from = range?.from ? Date.parse(range.from) : -Infinity;
        const to = range?.to ? Date.parse(range.to) : Infinity;
        return all
          .filter((s) => {
            const t = Date.parse(s.takenAt);
            return t >= from && t <= to;
          })
          .sort((a, b) => a.takenAt.localeCompare(b.takenAt));
      },
      latest: (connectionId) => {
        const list = get().snapshots.filter((s) => s.connectionId === connectionId);
        if (!list.length) return null;
        return list.reduce((a, b) => (a.takenAt > b.takenAt ? a : b));
      },
      get: (id) => get().snapshots.find((s) => s.id === id) ?? null,
      clear: (connectionId) =>
        set((state) => {
          state.snapshots = connectionId
            ? state.snapshots.filter((s) => s.connectionId !== connectionId)
            : [];
        }),
    })),
    {
      name: "schemapilot-snapshots",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
