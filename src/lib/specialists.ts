// src/lib/specialists.ts
// Registry of AI Specialists inside Architect AI.
// Add new specialists here — the landing page and routes read from this list.
import {
  Database,
  Server,
  GitCompare,
  FolderSearch,
  Gauge,
  BookOpen,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type SpecialistId =
  | "database"
  | "backend"
  | "migration"
  | "repository"
  | "query"
  | "docs"
  | "security";

export interface Specialist {
  id: SpecialistId;
  route: string;
  title: string;
  description: string;
  icon: LucideIcon;
  accent: string; // tailwind text/border color class base
  glow: string;   // shadow color for hover
  capabilities: string[];
  cta: string;
  status: "ready" | "beta" | "soon";
}

export const SPECIALISTS: Specialist[] = [
  {
    id: "database",
    route: "/architect/database",
    title: "Database Architect",
    description:
      "Design production-ready database schemas, tables, relationships, indexes, constraints, migrations, and SQL.",
    icon: Database,
    accent: "#3b82f6",
    glow: "rgba(59,130,246,0.35)",
    capabilities: [
      "Create database schemas",
      "Generate SQL",
      "Normalize tables",
      "Generate migrations",
      "Design relationships",
      "Create indexes",
      "Multi-tenant design",
      "Generate ER diagrams",
      "Optimize database structure",
    ],
    cta: "Open Database Architect",
    status: "ready",
  },
  {
    id: "backend",
    route: "/backend",
    title: "Backend Architect",
    description:
      "Generate a production-ready backend from an analyzed frontend repository.",
    icon: Server,
    accent: "#8b5cf6",
    glow: "rgba(139,92,246,0.35)",
    capabilities: [
      "Read frontend repository",
      "Understand business logic",
      "Generate APIs",
      "Generate backend",
      "Generate middleware",
      "Generate authentication",
      "Generate RBAC",
      "Generate validation",
      "Package backend",
    ],
    cta: "Open Backend Architect",
    status: "beta",
  },
  {
    id: "migration",
    route: "/architect/migration",
    title: "Migration Architect",
    description: "Review, compare and generate database migrations.",
    icon: GitCompare,
    accent: "#10b981",
    glow: "rgba(16,185,129,0.35)",
    capabilities: [
      "Migration planning",
      "Rollback generation",
      "Schema diff",
      "Migration review",
      "Impact analysis",
    ],
    cta: "Open Migration Architect",
    status: "beta",
  },
  {
    id: "repository",
    route: "/architect/repository",
    title: "Repository Analyst",
    description:
      "Analyze frontend repositories and build an AI knowledge graph.",
    icon: FolderSearch,
    accent: "#f59e0b",
    glow: "rgba(245,158,11,0.35)",
    capabilities: [
      "Detect entities",
      "Business modules",
      "Forms & validation",
      "API calls",
      "Relationships",
      "Authentication & RBAC",
      "Enums",
      "Workflows",
      "Technology stack",
    ],
    cta: "Open Repository Analyst",
    status: "beta",
  },
  {
    id: "query",
    route: "/architect/query",
    title: "Query Optimizer",
    description:
      "Analyze SQL queries and recommend performance improvements.",
    icon: Gauge,
    accent: "#06b6d4",
    glow: "rgba(6,182,212,0.35)",
    capabilities: [
      "Execution analysis",
      "Index suggestions",
      "Query rewriting",
      "Performance scoring",
    ],
    cta: "Open Query Optimizer",
    status: "beta",
  },
  {
    id: "docs",
    route: "/architect/docs",
    title: "Documentation Writer",
    description:
      "Generate documentation from your database and architecture.",
    icon: BookOpen,
    accent: "#ec4899",
    glow: "rgba(236,72,153,0.35)",
    capabilities: [
      "README",
      "ER documentation",
      "Data dictionary",
      "Swagger / OpenAPI",
      "Architecture docs",
    ],
    cta: "Open Documentation Writer",
    status: "beta",
  },
  {
    id: "security",
    route: "/architect/security",
    title: "Security Auditor",
    description:
      "Analyze schema security and recommend improvements.",
    icon: ShieldCheck,
    accent: "#ef4444",
    glow: "rgba(239,68,68,0.35)",
    capabilities: [
      "RBAC review",
      "Missing constraints",
      "Sensitive columns",
      "RLS recommendations",
      "Audit trails",
      "Permission analysis",
    ],
    cta: "Open Security Auditor",
    status: "beta",
  },
];

export function getSpecialist(id: SpecialistId | string): Specialist | undefined {
  return SPECIALISTS.find((s) => s.id === id);
}
