// src/lib/core/architect/correlate.ts
// The brain of Database Architect AI.
// Takes the live database schema + the shared repository knowledge and produces
// a single ranked set of database recommendations plus a health scorecard.
// Pure & deterministic — safe to run on every render, no AI call required.
import type { DbSchema, DbTable } from "@/types/database.types";
import type { ProjectKnowledge } from "@/stores/project-knowledge.store";
import {
  SEVERITY_WEIGHT,
  type ArchitectAnalysis,
  type DatabaseHealth,
  type Recommendation,
  type ScoreBreakdown,
  type Severity,
} from "./types";

const SENSITIVE = [
  "password",
  "passwd",
  "secret",
  "token",
  "ssn",
  "social_security",
  "card_number",
  "cvv",
  "api_key",
  "access_key",
  "salary",
  "dob",
  "date_of_birth",
];

function singular(s: string) {
  const l = s.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (l.endsWith("ies")) return l.slice(0, -3) + "y";
  if (l.endsWith("ses")) return l.slice(0, -2);
  if (l.endsWith("s")) return l.slice(0, -1);
  return l;
}

function rec(r: Recommendation): Recommendation {
  return r;
}

/** Correlate repository knowledge with a live schema and emit recommendations. */
export function analyzeDatabase(
  schema: DbSchema | null,
  knowledge: ProjectKnowledge | null,
): ArchitectAnalysis {
  const tables = schema?.tables ?? [];
  const recs: Recommendation[] = [];

  const byKey = new Map<string, DbTable>();
  for (const t of tables) byKey.set(singular(t.name), t);

  // ---------- 1. Database-only rules ----------
  for (const t of tables) {
    const cols = t.columns ?? [];
    const colNames = new Set(cols.map((c) => c.name.toLowerCase()));
    const pk = cols.filter((c) => c.isPrimaryKey);
    const ref = `${t.schema}.${t.name}`;

    if (pk.length === 0) {
      recs.push(
        rec({
          id: `pk:${ref}`,
          title: `Table ${t.name} has no primary key`,
          category: "schema",
          severity: "critical",
          source: "database",
          target: ref,
          reason:
            "Rows cannot be uniquely addressed. Replication, upserts, ORM identity maps and safe deletes all depend on a primary key.",
          businessImpact: "Duplicate and unaddressable records can corrupt reporting and billing.",
          performanceImpact: "Every lookup degrades to a sequential scan.",
          securityImpact: "Row-level policies cannot target individual rows reliably.",
          migrationComplexity: 3,
          confidence: 0.98,
          effort: "~30 min",
          migrationSql: `ALTER TABLE ${ref} ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();\nALTER TABLE ${ref} ADD CONSTRAINT ${t.name}_pkey PRIMARY KEY (id);`,
          rollbackSql: `ALTER TABLE ${ref} DROP CONSTRAINT ${t.name}_pkey;\nALTER TABLE ${ref} DROP COLUMN id;`,
          breaking: false,
        }),
      );
    }

    // Timestamps
    if (!colNames.has("created_at") && !colNames.has("createdat")) {
      recs.push(
        rec({
          id: `ts:${ref}`,
          title: `${t.name} is missing created_at / updated_at`,
          category: "maintainability",
          severity: "medium",
          source: "database",
          target: ref,
          reason: "Without timestamps you cannot audit, debug, or incrementally sync this table.",
          businessImpact: "No way to answer 'when did this change?' during support escalations.",
          performanceImpact: "Blocks incremental ETL and cache invalidation by timestamp.",
          securityImpact: "Weakens forensic traceability.",
          migrationComplexity: 1,
          confidence: 0.85,
          effort: "~10 min",
          migrationSql: `ALTER TABLE ${ref} ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();\nALTER TABLE ${ref} ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();`,
          rollbackSql: `ALTER TABLE ${ref} DROP COLUMN created_at;\nALTER TABLE ${ref} DROP COLUMN updated_at;`,
        }),
      );
    }

    // FK columns without a foreign key constraint
    for (const c of cols) {
      const n = c.name.toLowerCase();
      if (!/_id$/.test(n) || c.isPrimaryKey || c.isForeignKey) continue;
      const targetTable =
        byKey.get(singular(n.replace(/_id$/, ""))) ??
        byKey.get(singular(n.replace(/_id$/, "") + "s"));
      if (!targetTable) continue;
      recs.push(
        rec({
          id: `fk:${ref}.${c.name}`,
          title: `${t.name}.${c.name} has no foreign key to ${targetTable.name}`,
          category: "schema",
          severity: "critical",
          source: "correlation",
          target: `${ref}.${c.name}`,
          reason: `The column points at ${targetTable.name} by convention but the database does not enforce it, so orphaned rows are possible.`,
          businessImpact: "Orphaned records surface as broken screens and incorrect totals.",
          performanceImpact: "Planner loses join selectivity information.",
          securityImpact: "Tenant/ownership boundaries can be bypassed by bad writes.",
          migrationComplexity: 2,
          confidence: 0.8,
          effort: "~20 min",
          migrationSql: `ALTER TABLE ${ref}\n  ADD CONSTRAINT ${t.name}_${c.name}_fkey\n  FOREIGN KEY (${c.name}) REFERENCES ${targetTable.schema}.${targetTable.name}(id)\n  ON DELETE RESTRICT;`,
          rollbackSql: `ALTER TABLE ${ref} DROP CONSTRAINT ${t.name}_${c.name}_fkey;`,
          breaking: true,
        }),
      );
    }

    // FK without index
    for (const c of cols) {
      if (!c.isForeignKey) continue;
      const indexed = (t.indexes ?? []).some((i) => i.columns?.[0] === c.name);
      if (indexed) continue;
      recs.push(
        rec({
          id: `fkidx:${ref}.${c.name}`,
          title: `Foreign key ${t.name}.${c.name} is not indexed`,
          category: "performance",
          severity: "high",
          source: "database",
          target: `${ref}.${c.name}`,
          reason: "Unindexed foreign keys force sequential scans on joins and on parent deletes.",
          businessImpact: "List and detail screens slow down as data grows.",
          performanceImpact: "Join cost grows linearly with table size instead of logarithmically.",
          securityImpact: "None directly.",
          migrationComplexity: 1,
          confidence: 0.9,
          effort: "~5 min",
          migrationSql: `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_${t.name}_${c.name} ON ${ref} (${c.name});`,
          rollbackSql: `DROP INDEX CONCURRENTLY IF EXISTS idx_${t.name}_${c.name};`,
        }),
      );
    }

    // Duplicate indexes
    const seen = new Map<string, string>();
    for (const i of t.indexes ?? []) {
      const key = (i.columns ?? []).join(",");
      if (!key) continue;
      const prev = seen.get(key);
      if (prev && prev !== i.name) {
        recs.push(
          rec({
            id: `dupidx:${ref}:${i.name}`,
            title: `Duplicate index ${i.name} on ${t.name}(${key})`,
            category: "performance",
            severity: "medium",
            source: "database",
            target: ref,
            reason: `${i.name} covers the same columns as ${prev}.`,
            businessImpact: "Wasted storage and slower writes with no read benefit.",
            performanceImpact: "Every INSERT/UPDATE maintains a redundant B-tree.",
            securityImpact: "None.",
            migrationComplexity: 1,
            confidence: 0.95,
            effort: "~5 min",
            migrationSql: `DROP INDEX CONCURRENTLY IF EXISTS ${t.schema}.${i.name};`,
            rollbackSql: `CREATE INDEX ${i.name} ON ${ref} (${key});`,
          }),
        );
      } else seen.set(key, i.name);
    }

    // Sensitive columns
    for (const c of cols) {
      const n = c.name.toLowerCase();
      if (!SENSITIVE.some((s) => n.includes(s))) continue;
      recs.push(
        rec({
          id: `sens:${ref}.${c.name}`,
          title: `Sensitive column ${t.name}.${c.name}`,
          category: "security",
          severity: t.hasRLS ? "medium" : "high",
          source: "database",
          target: `${ref}.${c.name}`,
          reason:
            "This column holds credentials or personal data. It should be hashed or encrypted, excluded from default selects, and protected by row-level policies.",
          businessImpact: "A leak here is a reportable incident.",
          performanceImpact: "None.",
          securityImpact: "Direct exposure of secrets or PII.",
          migrationComplexity: 3,
          confidence: 0.7,
          effort: "~1 h",
          migrationSql: `COMMENT ON COLUMN ${ref}.${c.name} IS 'SENSITIVE: never expose via API; hash/encrypt at rest';`,
          rollbackSql: `COMMENT ON COLUMN ${ref}.${c.name} IS NULL;`,
        }),
      );
    }

    // RLS
    if (!t.hasRLS) {
      recs.push(
        rec({
          id: `rls:${ref}`,
          title: `Row Level Security disabled on ${t.name}`,
          category: "security",
          severity: cols.some((c) => /user_id|tenant_id|org_id|owner_id/i.test(c.name))
            ? "high"
            : "low",
          source: "database",
          target: ref,
          reason:
            "Any role with table access reads every row. Ownership columns imply per-row access rules.",
          businessImpact: "Cross-tenant data exposure risk.",
          performanceImpact: "Policies add a small predicate cost.",
          securityImpact: "Unrestricted row access.",
          migrationComplexity: 2,
          confidence: 0.6,
          effort: "~30 min",
          migrationSql: `ALTER TABLE ${ref} ENABLE ROW LEVEL SECURITY;`,
          rollbackSql: `ALTER TABLE ${ref} DISABLE ROW LEVEL SECURITY;`,
          breaking: true,
        }),
      );
    }

    // Naming consistency
    if (/[A-Z]/.test(t.name)) {
      recs.push(
        rec({
          id: `name:${ref}`,
          title: `Table ${t.name} does not use snake_case`,
          category: "maintainability",
          severity: "low",
          source: "database",
          target: ref,
          reason: "Mixed-case identifiers require quoting everywhere and break tooling assumptions.",
          businessImpact: "Slower onboarding and more query bugs.",
          performanceImpact: "None.",
          securityImpact: "None.",
          migrationComplexity: 4,
          confidence: 0.9,
          effort: "~1 h",
          migrationSql: `ALTER TABLE "${t.schema}"."${t.name}" RENAME TO ${t.name.toLowerCase()};`,
          rollbackSql: `ALTER TABLE ${t.schema}.${t.name.toLowerCase()} RENAME TO "${t.name}";`,
          breaking: true,
        }),
      );
    }

    // Scalability: large table without partitioning hints
    if ((t.rowCount ?? 0) > 5_000_000) {
      recs.push(
        rec({
          id: `part:${ref}`,
          title: `${t.name} exceeds 5M rows — consider partitioning`,
          category: "scalability",
          severity: "medium",
          source: "database",
          target: ref,
          reason: "Very large tables benefit from range partitioning on a time or tenant column.",
          businessImpact: "Keeps reporting responsive as history accumulates.",
          performanceImpact: "Partition pruning removes most of the scan.",
          securityImpact: "None.",
          migrationComplexity: 5,
          confidence: 0.55,
          effort: "~1 day",
        }),
      );
    }
  }

  // Audit trail
  if (tables.length > 0 && !tables.some((t) => /audit|activity_log|event_log/i.test(t.name))) {
    recs.push(
      rec({
        id: "audit:missing",
        title: "No audit trail table found",
        category: "security",
        severity: "medium",
        source: "database",
        target: "database",
        reason: "There is no table recording who changed what and when.",
        businessImpact: "Disputes and compliance questions cannot be answered.",
        performanceImpact: "Adds write volume; use append-only storage.",
        securityImpact: "No tamper-evident history.",
        migrationComplexity: 2,
        confidence: 0.7,
        effort: "~2 h",
        migrationSql: `CREATE TABLE public.audit_log (\n  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),\n  actor_id uuid,\n  action text NOT NULL,\n  entity text NOT NULL,\n  entity_id text,\n  before jsonb,\n  after jsonb,\n  created_at timestamptz NOT NULL DEFAULT now()\n);\nCREATE INDEX idx_audit_log_entity ON public.audit_log (entity, entity_id);`,
        rollbackSql: `DROP TABLE public.audit_log;`,
      }),
    );
  }

  // ---------- 2. Repository ↔ database correlation ----------
  const matched: { entity: string; table: string }[] = [];
  const entitiesWithoutTables: string[] = [];
  const entityKeys = new Set<string>();

  for (const e of knowledge?.entities ?? []) {
    const key = singular(e.name);
    entityKeys.add(key);
    const t = byKey.get(key);
    if (t) {
      matched.push({ entity: e.name, table: `${t.schema}.${t.name}` });
      // Missing columns the repository expects
      const colNames = new Set((t.columns ?? []).map((c) => c.name.toLowerCase()));
      for (const f of e.fields ?? []) {
        const fname = f.name.toLowerCase().replace(/([a-z0-9])([A-Z])/g, "$1_$2");
        if (colNames.has(fname) || colNames.has(f.name.toLowerCase())) continue;
        recs.push(
          rec({
            id: `col:${t.name}.${fname}`,
            title: `${t.name} is missing column ${fname} used by the application`,
            category: "schema",
            severity: "high",
            source: "correlation",
            target: `${t.schema}.${t.name}.${fname}`,
            reason: `The repository's ${e.name} model reads or writes "${f.name}" but the table has no matching column.`,
            businessImpact: "Feature silently loses data or fails at runtime.",
            performanceImpact: "Often replaced by client-side joins or extra round trips.",
            securityImpact: "Unvalidated data may be stored elsewhere (e.g. JSON blobs).",
            migrationComplexity: 1,
            confidence: 0.65,
            effort: "~15 min",
            migrationSql: `ALTER TABLE ${t.schema}.${t.name} ADD COLUMN ${fname} ${f.type ?? "text"};`,
            rollbackSql: `ALTER TABLE ${t.schema}.${t.name} DROP COLUMN ${fname};`,
          }),
        );
      }
    } else {
      entitiesWithoutTables.push(e.name);
      recs.push(
        rec({
          id: `tbl:${key}`,
          title: `Application entity "${e.name}" has no database table`,
          category: "schema",
          severity: "critical",
          source: "correlation",
          target: e.name,
          reason:
            e.description ??
            `The repository models ${e.name} but nothing persists it, so state lives only in memory or in another entity's payload.`,
          businessImpact: "Data loss and no reporting on a real business concept.",
          performanceImpact: "Workarounds usually mean over-fetching or JSON scanning.",
          securityImpact: "Unstructured storage cannot be constrained or policy-protected.",
          migrationComplexity: 3,
          confidence: 0.6,
          effort: "~1 h",
          migrationSql: `CREATE TABLE public.${key}s (\n  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),\n${(e.fields ?? [])
            .map((f) => `  ${f.name.toLowerCase()} ${f.type ?? "text"}`)
            .join(",\n")}${(e.fields ?? []).length ? ",\n" : ""}  created_at timestamptz NOT NULL DEFAULT now(),\n  updated_at timestamptz NOT NULL DEFAULT now()\n);`,
          rollbackSql: `DROP TABLE public.${key}s;`,
        }),
      );
    }
  }

  const tablesWithoutEntities: string[] = [];
  if (knowledge?.entities?.length) {
    for (const t of tables) {
      if (entityKeys.has(singular(t.name))) continue;
      tablesWithoutEntities.push(`${t.schema}.${t.name}`);
      recs.push(
        rec({
          id: `dead:${t.schema}.${t.name}`,
          title: `Table ${t.name} is never referenced by the application`,
          category: "maintainability",
          severity: "low",
          source: "correlation",
          target: `${t.schema}.${t.name}`,
          reason:
            "No entity, API or model in the analyzed repository maps to this table — it may be dead schema.",
          businessImpact: "Confuses new engineers and inflates backups.",
          performanceImpact: "Consumes storage and vacuum time.",
          securityImpact: "Forgotten tables are rarely policy-protected.",
          migrationComplexity: 2,
          confidence: 0.4,
          effort: "~30 min",
        }),
      );
    }
  }

  // Missing relationships declared in repository knowledge
  for (const r of knowledge?.relationships ?? []) {
    const from = byKey.get(singular(r.from));
    const to = byKey.get(singular(r.to));
    if (!from || !to) continue;
    const hasFk = (from.columns ?? []).some(
      (c) => c.isForeignKey && c.foreignKeyRef?.table?.toLowerCase().includes(singular(r.to)),
    );
    if (hasFk) continue;
    recs.push(
      rec({
        id: `rel:${from.name}->${to.name}`,
        title: `Relationship ${r.from} → ${r.to} is not enforced in the database`,
        category: "schema",
        severity: "high",
        source: "correlation",
        target: `${from.schema}.${from.name}`,
        reason: `The application treats this as a ${r.kind} relationship${r.via ? ` via ${r.via}` : ""}, but no foreign key exists.`,
        businessImpact: "Referential integrity depends entirely on application code.",
        performanceImpact: "Planner cannot use the relationship for join estimates.",
        securityImpact: "Ownership chains cannot be validated in SQL.",
        migrationComplexity: 2,
        confidence: 0.55,
        effort: "~30 min",
        migrationSql: `ALTER TABLE ${from.schema}.${from.name}\n  ADD COLUMN IF NOT EXISTS ${singular(r.to)}_id uuid,\n  ADD CONSTRAINT ${from.name}_${singular(r.to)}_fkey FOREIGN KEY (${singular(r.to)}_id) REFERENCES ${to.schema}.${to.name}(id);`,
        rollbackSql: `ALTER TABLE ${from.schema}.${from.name} DROP CONSTRAINT ${from.name}_${singular(r.to)}_fkey;`,
        breaking: true,
      }),
    );
  }

  // Documentation
  if (tables.length > 0) {
    recs.push(
      rec({
        id: "docs:dictionary",
        title: "Data dictionary is out of date",
        category: "documentation",
        severity: "info",
        source: "database",
        target: "database",
        reason: `The schema currently holds ${tables.length} tables. Generate a data dictionary and ER diagram so the design stays legible.`,
        businessImpact: "Faster onboarding and fewer misuse bugs.",
        performanceImpact: "None.",
        securityImpact: "Makes sensitive data inventory explicit.",
        migrationComplexity: 1,
        confidence: 0.9,
        effort: "~15 min",
      }),
    );
  }

  recs.sort((a, b) => impactScore(b) - impactScore(a));

  const stats = {
    tables: tables.length,
    columns: tables.reduce((n, t) => n + (t.columns?.length ?? 0), 0),
    indexes: tables.reduce((n, t) => n + (t.indexes?.length ?? 0), 0),
    relationships: tables.reduce(
      (n, t) => n + (t.columns ?? []).filter((c) => c.isForeignKey).length,
      0,
    ),
    views: (schema?.views?.length ?? 0) + (schema?.materializedViews?.length ?? 0),
  };

  return {
    health: computeHealth(schema, recs),
    recommendations: recs,
    correlation: { matched, entitiesWithoutTables, tablesWithoutEntities },
    stats,
    generatedAt: new Date().toISOString(),
  };
}

/** Ranking value: severity weighted by confidence, discounted by complexity. */
export function impactScore(r: Recommendation): number {
  return SEVERITY_WEIGHT[r.severity] * r.confidence * (1 - (r.migrationComplexity - 1) * 0.06);
}

function penalty(recs: Recommendation[], predicate: (r: Recommendation) => boolean): number {
  return recs.filter(predicate).reduce((n, r) => n + SEVERITY_WEIGHT[r.severity] * r.confidence, 0);
}

function scoreFrom(points: number, divisor: number): number {
  return Math.max(0, Math.min(100, Math.round(100 - (points / divisor) * 100)));
}

export function computeHealth(
  schema: DbSchema | null,
  recs: Recommendation[],
): DatabaseHealth {
  const tables = schema?.tables ?? [];
  const scale = Math.max(1, tables.length) * 60;

  const mk = (
    key: string,
    label: string,
    pred: (r: Recommendation) => boolean,
    describe: (count: number) => string,
  ): ScoreBreakdown => {
    const matching = recs.filter(pred);
    return {
      key,
      label,
      score: scoreFrom(penalty(recs, pred), scale),
      why: describe(matching.length),
    };
  };

  const scores: ScoreBreakdown[] = [
    mk(
      "normalization",
      "Normalization",
      (r) => r.category === "schema" && /table|column/i.test(r.title),
      (n) => (n ? `${n} structural gap${n > 1 ? "s" : ""} between the application model and the schema.` : "Application entities map cleanly onto tables."),
    ),
    mk(
      "relationships",
      "Relationships",
      (r) => r.id.startsWith("fk:") || r.id.startsWith("rel:"),
      (n) => (n ? `${n} relationship${n > 1 ? "s are" : " is"} implied by code but not enforced by a foreign key.` : "Every implied relationship is enforced by a foreign key."),
    ),
    mk(
      "constraints",
      "Constraints",
      (r) => r.id.startsWith("pk:") || r.id.startsWith("fk:"),
      (n) => (n ? `${n} table${n > 1 ? "s" : ""} allow invalid or unaddressable rows.` : "Primary and foreign key coverage is complete."),
    ),
    mk(
      "indexes",
      "Indexes",
      (r) => r.id.startsWith("fkidx:") || r.id.startsWith("dupidx:"),
      (n) => (n ? `${n} indexing issue${n > 1 ? "s" : ""}: unindexed foreign keys or redundant B-trees.` : "Index coverage matches the join graph."),
    ),
    mk(
      "performance",
      "Performance",
      (r) => r.category === "performance",
      (n) => (n ? `${n} change${n > 1 ? "s" : ""} would reduce scan and join cost.` : "No obvious scan or join hazards detected."),
    ),
    mk(
      "security",
      "Security",
      (r) => r.category === "security",
      (n) => (n ? `${n} security gap${n > 1 ? "s" : ""} across RLS, sensitive columns and audit trails.` : "RLS, sensitive data and auditing look covered."),
    ),
    mk(
      "scalability",
      "Scalability",
      (r) => r.category === "scalability",
      (n) => (n ? `${n} table${n > 1 ? "s" : ""} will need a growth strategy.` : "Current volumes fit the existing physical design."),
    ),
    mk(
      "maintainability",
      "Maintainability",
      (r) => r.category === "maintainability",
      (n) => (n ? `${n} naming, timestamp or dead-schema issue${n > 1 ? "s" : ""}.` : "Naming and conventions are consistent."),
    ),
    mk(
      "documentation",
      "Documentation",
      (r) => r.category === "documentation",
      (n) => (n ? "Data dictionary and ER diagram need regenerating." : "Documentation reflects the current schema."),
    ),
  ];

  if (!schema) {
    for (const s of scores) {
      s.score = 0;
      s.why = "No database connected yet — connect one to score this dimension.";
    }
  }

  const overall = schema
    ? Math.round(scores.reduce((n, s) => n + s.score, 0) / scores.length)
    : 0;

  const blockers = recs.filter((r) => r.severity === "critical").length;
  const migrationReadiness = schema
    ? Math.max(0, 100 - blockers * 18 - recs.filter((r) => r.breaking).length * 4)
    : 0;

  const technicalDebtHours = Math.round(
    recs.reduce((n, r) => n + r.migrationComplexity * 0.75, 0),
  );

  return {
    overall,
    scores,
    technicalDebtHours,
    migrationReadiness,
    generatedAt: new Date().toISOString(),
  };
}

export function severityColor(s: Severity): string {
  return {
    critical: "#ef4444",
    high: "#f97316",
    medium: "#f59e0b",
    low: "#3b82f6",
    info: "#8b949e",
  }[s];
}
