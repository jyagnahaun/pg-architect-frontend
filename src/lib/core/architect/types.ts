// src/lib/core/architect/types.ts
// Core domain types for the Database Architect brain.
// Every capability in the product produces or consumes these.

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type ImprovementCategory =
  | "schema"
  | "performance"
  | "security"
  | "scalability"
  | "maintainability"
  | "documentation"
  | "migration";

export type RecommendationStatus = "new" | "approved" | "dismissed" | "applied";

export interface Recommendation {
  id: string;
  title: string;
  category: ImprovementCategory;
  severity: Severity;
  /** Where the signal came from. */
  source: "database" | "repository" | "correlation";
  /** Object the recommendation is about (table / table.column). */
  target: string;
  reason: string;
  businessImpact: string;
  performanceImpact: string;
  securityImpact: string;
  /** 1 = trivial, 5 = major coordinated change. */
  migrationComplexity: 1 | 2 | 3 | 4 | 5;
  /** 0..1 */
  confidence: number;
  /** Human readable, e.g. "~15 min". */
  effort: string;
  migrationSql?: string;
  rollbackSql?: string;
  breaking?: boolean;
}

export interface ScoreBreakdown {
  key: string;
  label: string;
  score: number; // 0..100
  why: string;
}

export interface DatabaseHealth {
  overall: number;
  scores: ScoreBreakdown[];
  technicalDebtHours: number;
  migrationReadiness: number;
  generatedAt: string;
}

export interface ArchitectAnalysis {
  health: DatabaseHealth;
  recommendations: Recommendation[];
  /** Repository entities matched / unmatched against database tables. */
  correlation: {
    matched: { entity: string; table: string }[];
    entitiesWithoutTables: string[];
    tablesWithoutEntities: string[];
  };
  stats: {
    tables: number;
    columns: number;
    indexes: number;
    relationships: number;
    views: number;
  };
  generatedAt: string;
}

export const SEVERITY_WEIGHT: Record<Severity, number> = {
  critical: 100,
  high: 60,
  medium: 30,
  low: 12,
  info: 4,
};

export const CATEGORY_META: Record<
  ImprovementCategory,
  { label: string; accent: string; blurb: string }
> = {
  schema: {
    label: "Schema",
    accent: "#3b82f6",
    blurb: "Missing tables, columns, relationships, normalization and naming",
  },
  performance: {
    label: "Performance",
    accent: "#06b6d4",
    blurb: "Indexes, duplicate indexes, slow joins and sequential scans",
  },
  security: {
    label: "Security",
    accent: "#ef4444",
    blurb: "Constraints, RLS, sensitive columns and audit trails",
  },
  scalability: {
    label: "Scalability",
    accent: "#8b5cf6",
    blurb: "Partitioning, key strategy, materialized views and caching",
  },
  maintainability: {
    label: "Maintainability",
    accent: "#f59e0b",
    blurb: "Duplicate entities, naming, consistency and dead schema",
  },
  documentation: {
    label: "Documentation",
    accent: "#ec4899",
    blurb: "Data dictionary, ER diagram, README and architecture notes",
  },
  migration: {
    label: "Migration",
    accent: "#10b981",
    blurb: "SQL, rollback, impact analysis and zero-downtime plans",
  },
};
