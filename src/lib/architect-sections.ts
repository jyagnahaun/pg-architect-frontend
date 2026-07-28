// src/lib/architect-sections.ts
// Database Architect AI is ONE product. These are its internal sections and
// the continuous workflow a user moves through — not separate tools.
import {
  Activity,
  BookOpen,
  Boxes,
  Database,
  FolderSearch,
  Gauge,
  GitCompare,
  Lightbulb,
  Network,
  Server,
  ShieldCheck,
  Wrench,
  type LucideIcon,
} from "lucide-react";

export interface ArchitectSection {
  to: string;
  label: string;
  icon: LucideIcon;
  accent: string;
  blurb: string;
  exact?: boolean;
  group: "understand" | "decide" | "evolve";
}

export const ARCHITECT_SECTIONS: ArchitectSection[] = [
  {
    to: "/architect",
    label: "Overview",
    icon: Activity,
    accent: "#3b82f6",
    blurb: "Database health, workflow status and what to improve next",
    exact: true,
    group: "understand",
  },
  {
    to: "/architect/repository",
    label: "Repository Analysis",
    icon: FolderSearch,
    accent: "#f59e0b",
    blurb: "Framework, modules, entities, APIs, auth, RBAC and business rules",
    group: "understand",
  },
  {
    to: "/architect/analysis",
    label: "Database Analysis",
    icon: Database,
    accent: "#22d3ee",
    blurb: "Tables, columns, keys, indexes, views, triggers, policies and stats",
    group: "understand",
  },
  {
    to: "/architect/correlation",
    label: "Correlation Engine",
    icon: Network,
    accent: "#8b5cf6",
    blurb: "Repository understanding vs. schema reality — the core intelligence",
    group: "understand",
  },
  {
    to: "/architect/improvements",
    label: "AI Recommendations",
    icon: Wrench,
    accent: "#3b82f6",
    blurb: "Ranked improvements with impact, effort, SQL and rollback",
    group: "decide",
  },
  {
    to: "/architect/insights",
    label: "AI Insights",
    icon: Lightbulb,
    accent: "#eab308",
    blurb: "Top issues, drift, mismatches and scaling recommendations",
    group: "decide",
  },
  {
    to: "/architect/database",
    label: "Schema Designer",
    icon: Boxes,
    accent: "#60a5fa",
    blurb: "Design and evolve tables, relationships, indexes and constraints",
    group: "decide",
  },
  {
    to: "/architect/query",
    label: "Performance Analysis",
    icon: Gauge,
    accent: "#06b6d4",
    blurb: "Execution plans, index suggestions, slow queries and scoring",
    group: "decide",
  },
  {
    to: "/architect/security",
    label: "Security Analysis",
    icon: ShieldCheck,
    accent: "#ef4444",
    blurb: "RLS, PII, RBAC, permissions, audit logging and constraints",
    group: "decide",
  },
  {
    to: "/architect/migration",
    label: "Migration Center",
    icon: GitCompare,
    accent: "#10b981",
    blurb: "Migration SQL, rollback, impact and zero-downtime plans",
    group: "evolve",
  },
  {
    to: "/architect/docs",
    label: "Documentation",
    icon: BookOpen,
    accent: "#ec4899",
    blurb: "README, ER diagram, data dictionary and migration notes",
    group: "evolve",
  },
  {
    to: "/architect/backend",
    label: "Backend Generation",
    icon: Server,
    accent: "#a78bfa",
    blurb: "Entities, repositories, services, DTOs, validation and OpenAPI",
    group: "evolve",
  },
];

export interface WorkflowStep {
  n: number;
  label: string;
  to: string;
  detail: string;
}

export const ARCHITECT_WORKFLOW: WorkflowStep[] = [
  { n: 1, label: "Repository Analysis", to: "/architect/repository", detail: "Understand how the app uses the database" },
  { n: 2, label: "Database Analysis", to: "/architect/analysis", detail: "Read the live schema end to end" },
  { n: 3, label: "AI Correlation", to: "/architect/correlation", detail: "Compare code intent with schema reality" },
  { n: 4, label: "Health Report", to: "/architect", detail: "Score every dimension and explain why" },
  { n: 5, label: "AI Recommendations", to: "/architect/improvements", detail: "Ranked improvements with impact" },
  { n: 6, label: "Review Changes", to: "/architect/improvements", detail: "Inspect SQL, rollback and blast radius" },
  { n: 7, label: "Generate Migration", to: "/architect/migration", detail: "Forward + rollback migration scripts" },
  { n: 8, label: "Apply Changes", to: "/architect/migration", detail: "Zero-downtime application with history" },
  { n: 9, label: "Documentation", to: "/architect/docs", detail: "Docs regenerate because the schema changed" },
  { n: 10, label: "Backend Updates", to: "/architect/backend", detail: "Models and APIs follow the approved schema" },
];
