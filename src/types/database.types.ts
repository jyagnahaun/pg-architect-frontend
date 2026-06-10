// src/types/database.types.ts

export interface DbColumn {
  name: string;
  ordinalPosition: number;
  dataType: string;
  udtName: string;
  isNullable: boolean;
  defaultValue: string | null;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  foreignKeyRef: { table: string; column: string } | null;
}

export interface DbIndex {
  name: string;
  columns: string[];
  isUnique: boolean;
  isPrimary: boolean;
  indexType: string;
  isPartial: boolean;
  predicate: string | null;
  scansCount: number;
}

export interface DbConstraint {
  name: string;
  type: "PRIMARY KEY" | "FOREIGN KEY" | "UNIQUE" | "CHECK";
  columns: string[];
  definition: string;
}

export interface DbPolicy {
  name: string;
  command: "SELECT" | "INSERT" | "UPDATE" | "DELETE" | "ALL";
  roles: string[];
  usingExpression: string | null;
  withCheckExpression: string | null;
}

export interface DbTrigger {
  name: string;
  timing: "BEFORE" | "AFTER" | "INSTEAD OF";
  event: string;
  functionName: string;
}

export interface DbTable {
  schema: string;
  name: string;
  rowCount: number | null;
  hasRLS: boolean;
  columns: DbColumn[];
  indexes: DbIndex[];
  constraints: DbConstraint[];
  policies: DbPolicy[];
  triggers: DbTrigger[];
}

export interface DbView {
  schema: string;
  name: string;
  definition: string;
  isMaterialized: boolean;
}

export interface DbSchema {
  extractedAt: string;
  pgVersion: string;
  databaseName: string;
  tables: DbTable[];
  views: DbView[];
  materializedViews: DbView[];
}
