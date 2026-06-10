// src/types/migration.types.ts

export interface AIGenerationOutput {
  analysis: string;
  migrationSql: string;
  rollbackSql: string;
  affectedTables: string[];
  potentialRisks: string[];
  lockingWarnings: string[];
  confidenceScore: number;
  conventionsDetected: string[];
}

export interface MigrationRecord {
  id: string;
  createdAt: string;
  prompt: string;
  output: AIGenerationOutput;
  status: "pending" | "applied" | "rolled_back";
  connectionId: string;
}
