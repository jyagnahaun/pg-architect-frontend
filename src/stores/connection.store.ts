// src/stores/connection.store.ts
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { nanoid } from "nanoid";
import type { DbSchema } from "@/types/database.types";
import type { DbEngineId } from "@/lib/db-engines";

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
  addConnection: (entry: Omit<ConnectionEntry, "id">) => string;
  removeConnection: (id: string) => void;
  setActive: (id: string) => void;
  upsertSchema: (connectionId: string, schema: DbSchema) => void;
  setSyncStatus: (connectionId: string, status: SyncStatus) => void;
  updateConnection: (id: string, patch: Partial<ConnectionEntry>) => void;
}

export const useConnectionStore = create<ConnectionState>()(
  persist(
    immer((set) => ({
      connections: [],
      activeConnectionId: null,
      schemaCache: {},
      syncStatus: {},
      addConnection: (entry) => {
        const id = nanoid();
        set((state) => {
          state.connections.push({ ...entry, id });
          if (!state.activeConnectionId) state.activeConnectionId = id;
        });
        return id;
      },
      removeConnection: (id) => {
        set((state) => {
          state.connections = state.connections.filter((c) => c.id !== id);
          delete state.schemaCache[id];
          delete state.syncStatus[id];
          if (state.activeConnectionId === id) {
            state.activeConnectionId = state.connections[0]?.id ?? null;
          }
        });
      },
      setActive: (id) => {
        set((state) => {
          state.activeConnectionId = id;
        });
      },
      upsertSchema: (connectionId, schema) => {
        set((state) => {
          state.schemaCache[connectionId] = schema;
          const conn = state.connections.find((c) => c.id === connectionId);
          if (conn) conn.lastSyncedAt = schema.extractedAt;
        });
      },
      setSyncStatus: (connectionId, status) => {
        set((state) => {
          state.syncStatus[connectionId] = status;
        });
      },
      updateConnection: (id, patch) => {
        set((state) => {
          const conn = state.connections.find((c) => c.id === id);
          if (conn) Object.assign(conn, patch);
        });
      },
    })),
    {
      name: "db-architect-connections",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        connections: state.connections,
        activeConnectionId: state.activeConnectionId,
        schemaCache: state.schemaCache,
      }),
    },
  ),
);
