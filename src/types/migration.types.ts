// src/types/migration.types.ts

export interface CreatedColumnDetail {
  name: string;
  type: string;
  description: string;
}

export interface CreatedTableDetail {
  name: string;
  purpose: string;
  columns: CreatedColumnDetail[];
}

export interface AIGenerationOutput {
  analysis: string;
  migrationSql: string;
  rollbackSql: string;
  affectedTables: string[];
  potentialRisks: string[];
  lockingWarnings: string[];
  confidenceScore: number;
  conventionsDetected: string[];
  createdDetails?: CreatedTableDetail[];
}

export interface MigrationRecord {
  id: string;
  createdAt: string;
  prompt: string;
  output: AIGenerationOutput;
  status: "pending" | "applied" | "rolled_back";
  connectionId: string;
}
