// src/lib/core/connectors/index.server.ts
// Factory that returns the right connector for a given engine.
// Only Postgres is implemented; other engines stub to NotImplementedConnectorError.
import type { DbEngineId } from "@/lib/db-engines";
import { createPostgresConnector } from "./postgres.server";
import { NotImplementedConnectorError, type ConnectorMode, type DbConnector } from "./types";

export interface ConnectorSpec {
  engine: DbEngineId;
  connectionString: string;
  mode?: ConnectorMode;
}

export function getConnector(spec: ConnectorSpec): DbConnector {
  switch (spec.engine) {
    case "postgresql":
    case "timescaledb":
    case "cockroachdb":
    case "yugabytedb":
      return createPostgresConnector({ connectionString: spec.connectionString, mode: spec.mode });
    default:
      throw new NotImplementedConnectorError(spec.engine);
  }
}

export * from "./types";
