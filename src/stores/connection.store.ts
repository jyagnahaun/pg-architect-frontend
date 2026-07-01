// src/stores/connection.store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type { DbSchema } from "@/types/database.types";
import type { DbEngineId } from "@/lib/db-engines";
import apiClient from "@/types/apiClient";

export interface ConnectionEntry {
  id: string;
  label: string;
  dbType?: "postgresql" | "mysql" | "mssql" | "mongodb" | "redis" | "oracle" | "sqlite" | "elasticsearch" | "cassandra" | "snowflake" | "mariadb";
  /** Fine-grained engine id used for AI dialect targeting (e.g. "timescaledb", "cockroachdb"). Falls back to dbType when absent. */
  engine?: DbEngineId;
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  sslMode: "require" | "disable" | "prefer";
  poolSize: number;
  pgVersion: string | null;
  lastSyncedAt: string | null;

  // Database-specific fields
  instanceName?: string;
  encrypt?: boolean;
  
  mongoUri?: string;
  mongoUseUri?: boolean;
  authSource?: string;
  replicaSet?: string;
  
  redisDbNumber?: number;
  redisTls?: boolean;
  
  oracleSidOrService?: "sid" | "service";
  oracleSidOrServiceName?: string;
  
  apiKey?: string;
  elasticIndex?: string;
  
  cassandraKeyspace?: string;
  cassandraDatacenter?: string;
  
  snowflakeAccount?: string;
  snowflakeSchema?: string;
  snowflakeWarehouse?: string;
  snowflakeRole?: string;
}

export type SyncStatus = "idle" | "syncing" | "error";

interface ConnectionState {
  connections: ConnectionEntry[];
  activeConnectionId: string | null;
  schemaCache: Record<string, DbSchema>;
  syncStatus: Record<string, SyncStatus>;
  performanceCache: Record<string, any>;
  historyCache: Record<string, any>;
  initialize: () => Promise<void>;
  addConnection: (entry: Omit<ConnectionEntry, "id">) => Promise<string>;
  removeConnection: (id: string) => Promise<void>;
  setActive: (id: string) => void;
  upsertSchema: (connectionId: string, schema: DbSchema) => void;
  removeSchema: (connectionId: string) => void;
  setSyncStatus: (connectionId: string, status: SyncStatus) => void;
  updateConnection: (id: string, patch: Partial<ConnectionEntry>) => Promise<void>;
  fetchPerformance: (id: string) => Promise<void>;
  fetchHistory: (id: string) => Promise<void>;
}

export const useConnectionStore = create<ConnectionState>()(
  persist(
    immer((set, get) => ({
      connections: [],
      activeConnectionId: null,
      schemaCache: {},
      syncStatus: {},
      performanceCache: {},
      historyCache: {},
      initialize: async () => {
        try {
          const res = await apiClient.get("/connections");
          if (res.data?.success) {
            set((state) => {
              state.connections = res.data.data;
              // Set active connection if none is selected
              if (res.data.data.length > 0 && !state.activeConnectionId) {
                state.activeConnectionId = res.data.data[0].id;
              }
            });
            const activeId = get().activeConnectionId || (res.data.data.length > 0 ? res.data.data[0].id : null);
            if (activeId) {
              void get().fetchPerformance(activeId);
              void get().fetchHistory(activeId);
            }
          }
        } catch (err) {
          console.error("Failed to fetch connections from backend:", err);
        }
      },
      addConnection: async (entry) => {
        try {
          const res = await apiClient.post("/connections", entry);
          if (res.data?.success) {
            const saved = res.data.data;
            set((state) => {
              state.connections.push(saved);
              if (!state.activeConnectionId) state.activeConnectionId = saved.id;
            });
            return saved.id;
          }
        } catch (err) {
          console.error("Failed to save connection to backend:", err);
        }
        return "";
      },
      removeConnection: async (id) => {
        try {
          const res = await apiClient.delete(`/connections/${id}`);
          if (res.data?.success) {
            set((state) => {
              state.connections = state.connections.filter((c) => c.id !== id);
              delete state.schemaCache[id];
              delete state.syncStatus[id];
              if (state.activeConnectionId === id) {
                state.activeConnectionId = state.connections[0]?.id ?? null;
              }
            });
          }
        } catch (err) {
          console.error("Failed to delete connection on backend:", err);
        }
      },
      setActive: (id) => {
        set((state) => {
          state.activeConnectionId = id;
        });
        void get().fetchPerformance(id);
        void get().fetchHistory(id);
      },
      upsertSchema: (connectionId, schema) => {
        set((state) => {
          state.schemaCache[connectionId] = schema;
          const conn = state.connections.find((c) => c.id === connectionId);
          if (conn) conn.lastSyncedAt = schema.extractedAt;
        });
      },
      removeSchema: (connectionId) => {
        set((state) => {
          delete state.schemaCache[connectionId];
          const conn = state.connections.find((c) => c.id === connectionId);
          if (conn) conn.lastSyncedAt = null;
        });
      },
      setSyncStatus: (connectionId, status) => {
        set((state) => {
          state.syncStatus[connectionId] = status;
        });
      },
      updateConnection: async (id, patch) => {
        try {
          const existing = get().connections.find((c) => c.id === id);
          if (!existing) return;

          const updated = { ...existing, ...patch };
          const res = await apiClient.put(`/connections/${id}`, updated);
          if (res.data?.success) {
            set((state) => {
              const conn = state.connections.find((c) => c.id === id);
              if (conn) Object.assign(conn, res.data.data);
            });
          }
        } catch (err) {
          console.error("Failed to update connection on backend:", err);
        }
      },
      fetchPerformance: async (id) => {
        try {
          const res = await apiClient.get(`/connections/${id}/performance`);
          if (res.data?.success) {
            set((state) => {
              state.performanceCache[id] = res.data.data;
            });
          }
        } catch (err) {
          console.error("Failed to fetch performance data:", err);
        }
      },
      fetchHistory: async (id) => {
        try {
          const res = await apiClient.get(`/connections/${id}/history`);
          if (res.data?.success) {
            set((state) => {
              state.historyCache[id] = res.data.data;
            });
          }
        } catch (err) {
          console.error("Failed to fetch history data:", err);
        }
      },
    })),
    {
      name: "db-architect-connections",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        activeConnectionId: state.activeConnectionId,
        schemaCache: state.schemaCache,
      }),
    },
  ),
);
