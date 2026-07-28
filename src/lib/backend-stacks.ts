// src/lib/backend-stacks.ts
// Catalog + recommendation engine for the Backend Architect.
// Everything the wizard offers (frameworks, databases, ORMs, API styles, auth,
// authorization, validation, architecture, extras) is declared here so the UI,
// the recommendation pass and the generation prompt all read one source.
import type { ProjectKnowledge } from "@/stores/project-knowledge.store";

export interface StackOption {
  id: string;
  label: string;
  group: string;
  /** language / runtime family — used to filter ORMs + validation libs */
  lang?: string;
  blurb?: string;
}

export const BACKEND_FRAMEWORKS: StackOption[] = [
  { id: "express", label: "Express.js", group: "Node.js", lang: "node", blurb: "Minimal, ubiquitous, huge ecosystem" },
  { id: "nestjs", label: "NestJS", group: "Node.js", lang: "node", blurb: "Opinionated DI + modules, great for large domains" },
  { id: "fastify", label: "Fastify", group: "Node.js", lang: "node", blurb: "High throughput, schema-first" },
  { id: "hono", label: "Hono", group: "Node.js", lang: "node", blurb: "Edge-ready, tiny, Web standard APIs" },
  { id: "fastapi", label: "FastAPI", group: "Python", lang: "python", blurb: "Async, typed, OpenAPI out of the box" },
  { id: "django", label: "Django", group: "Python", lang: "python", blurb: "Batteries included, admin + ORM" },
  { id: "flask", label: "Flask", group: "Python", lang: "python", blurb: "Micro framework, full control" },
  { id: "gin", label: "Gin", group: "Go", lang: "go", blurb: "Fast HTTP router with middleware" },
  { id: "fiber", label: "Fiber", group: "Go", lang: "go", blurb: "Express-like ergonomics on fasthttp" },
  { id: "springboot", label: "Spring Boot", group: "Java", lang: "java", blurb: "Enterprise standard, JPA + security" },
  { id: "aspnet", label: "ASP.NET Core", group: ".NET", lang: "dotnet", blurb: "High performance, EF Core, DI built in" },
  { id: "laravel", label: "Laravel", group: "PHP", lang: "php", blurb: "Eloquent, queues, mature tooling" },
  { id: "rails", label: "Ruby on Rails", group: "Ruby", lang: "ruby", blurb: "Convention over configuration" },
  { id: "axum", label: "Axum", group: "Rust", lang: "rust", blurb: "Tower-based, type-safe extractors" },
  { id: "actix", label: "Actix Web", group: "Rust", lang: "rust", blurb: "Actor model, extreme throughput" },
];

export const BACKEND_DATABASES: StackOption[] = [
  { id: "postgresql", label: "PostgreSQL", group: "Relational", blurb: "Best general-purpose default" },
  { id: "mysql", label: "MySQL", group: "Relational" },
  { id: "mariadb", label: "MariaDB", group: "Relational" },
  { id: "sqlserver", label: "SQL Server", group: "Relational" },
  { id: "sqlite", label: "SQLite", group: "Relational", blurb: "Embedded, great for small services" },
  { id: "oracle", label: "Oracle", group: "Relational" },
  { id: "mongodb", label: "MongoDB", group: "Document", blurb: "Flexible documents, weak relational integrity" },
  { id: "couchdb", label: "CouchDB", group: "Document" },
  { id: "firestore", label: "Firebase Firestore", group: "Cloud" },
  { id: "dynamodb", label: "DynamoDB", group: "Cloud" },
  { id: "supabase", label: "Supabase", group: "Cloud", blurb: "Postgres + auth + storage managed" },
  { id: "neo4j", label: "Neo4j", group: "Graph" },
  { id: "cassandra", label: "Cassandra", group: "Distributed" },
  { id: "cockroachdb", label: "CockroachDB", group: "Distributed" },
  { id: "yugabytedb", label: "YugabyteDB", group: "Distributed" },
];

export const BACKEND_ORMS: StackOption[] = [
  { id: "prisma", label: "Prisma", group: "Node.js", lang: "node", blurb: "Type-safe client + migrations" },
  { id: "drizzle", label: "Drizzle", group: "Node.js", lang: "node" },
  { id: "typeorm", label: "TypeORM", group: "Node.js", lang: "node" },
  { id: "sequelize", label: "Sequelize", group: "Node.js", lang: "node" },
  { id: "knex", label: "Knex", group: "Node.js", lang: "node" },
  { id: "mongoose", label: "Mongoose", group: "Node.js", lang: "node", blurb: "MongoDB ODM" },
  { id: "sqlalchemy", label: "SQLAlchemy", group: "Python", lang: "python" },
  { id: "django-orm", label: "Django ORM", group: "Python", lang: "python" },
  { id: "tortoise", label: "Tortoise ORM", group: "Python", lang: "python" },
  { id: "gorm", label: "GORM", group: "Go", lang: "go" },
  { id: "ent", label: "Ent", group: "Go", lang: "go" },
  { id: "hibernate", label: "Hibernate / JPA", group: "Java", lang: "java" },
  { id: "efcore", label: "Entity Framework Core", group: ".NET", lang: "dotnet" },
  { id: "eloquent", label: "Eloquent", group: "PHP", lang: "php" },
  { id: "activerecord", label: "ActiveRecord", group: "Ruby", lang: "ruby" },
  { id: "sqlx", label: "SQLx", group: "Rust", lang: "rust" },
  { id: "seaorm", label: "SeaORM", group: "Rust", lang: "rust" },
  { id: "none", label: "No ORM (raw driver)", group: "Other" },
];

export const API_STYLES: StackOption[] = [
  { id: "rest", label: "REST API", group: "API", blurb: "Universal, cacheable, simplest to consume" },
  { id: "graphql", label: "GraphQL", group: "API", blurb: "Client-shaped queries, one endpoint" },
  { id: "grpc", label: "gRPC", group: "API", blurb: "Binary, contract-first, service-to-service" },
];

export const AUTH_STRATEGIES: StackOption[] = [
  { id: "jwt", label: "JWT + Refresh Tokens", group: "Auth" },
  { id: "session", label: "Session Authentication", group: "Auth" },
  { id: "oauth2", label: "OAuth2", group: "Auth" },
  { id: "auth0", label: "Auth0", group: "Managed" },
  { id: "clerk", label: "Clerk", group: "Managed" },
  { id: "supabase-auth", label: "Supabase Auth", group: "Managed" },
  { id: "firebase-auth", label: "Firebase Authentication", group: "Managed" },
];

export const AUTHZ_MODELS: StackOption[] = [
  { id: "rbac", label: "RBAC", group: "Authorization" },
  { id: "abac", label: "ABAC", group: "Authorization" },
  { id: "resource-permissions", label: "Resource Permissions", group: "Authorization" },
  { id: "permission-guards", label: "Permission Guards", group: "Authorization" },
  { id: "role-middleware", label: "Role Middleware", group: "Authorization" },
];

export const VALIDATION_LIBS: StackOption[] = [
  { id: "zod", label: "Zod", group: "Node.js", lang: "node" },
  { id: "joi", label: "Joi", group: "Node.js", lang: "node" },
  { id: "yup", label: "Yup", group: "Node.js", lang: "node" },
  { id: "class-validator", label: "class-validator", group: "Node.js", lang: "node" },
  { id: "pydantic", label: "Pydantic", group: "Python", lang: "python" },
  { id: "bean-validation", label: "Bean Validation", group: "Java", lang: "java" },
  { id: "go-playground", label: "go-playground/validator", group: "Go", lang: "go" },
  { id: "fluentvalidation", label: "FluentValidation", group: ".NET", lang: "dotnet" },
  { id: "form-request", label: "Form Requests", group: "PHP", lang: "php" },
  { id: "activemodel", label: "ActiveModel Validations", group: "Ruby", lang: "ruby" },
  { id: "validator-rs", label: "validator (Rust)", group: "Rust", lang: "rust" },
];

export const ARCHITECTURES: StackOption[] = [
  { id: "mvc", label: "MVC", group: "Architecture", blurb: "Fastest to ship, fine for CRUD-heavy apps" },
  { id: "layered", label: "Layered Architecture", group: "Architecture", blurb: "Controller → Service → Repository" },
  { id: "clean", label: "Clean Architecture", group: "Architecture", blurb: "Domain isolated from frameworks" },
  { id: "hexagonal", label: "Hexagonal (Ports & Adapters)", group: "Architecture" },
  { id: "ddd", label: "Domain Driven Design", group: "Architecture", blurb: "Rich domain, aggregates, bounded contexts" },
];

export interface ExtraOption {
  id: string;
  label: string;
  group: "Documentation" | "Infrastructure" | "Testing" | "Runtime";
}

export const EXTRA_OPTIONS: ExtraOption[] = [
  { id: "swagger", label: "Swagger UI", group: "Documentation" },
  { id: "openapi", label: "OpenAPI Spec", group: "Documentation" },
  { id: "docker", label: "Docker", group: "Infrastructure" },
  { id: "dockerCompose", label: "Docker Compose", group: "Infrastructure" },
  { id: "cicd", label: "CI/CD (GitHub Actions)", group: "Infrastructure" },
  { id: "unitTests", label: "Unit Tests", group: "Testing" },
  { id: "integrationTests", label: "Integration Tests", group: "Testing" },
  { id: "rateLimiting", label: "Rate Limiting", group: "Runtime" },
  { id: "redisCache", label: "Redis Cache", group: "Runtime" },
  { id: "backgroundJobs", label: "Background Jobs", group: "Runtime" },
  { id: "logging", label: "Structured Logging", group: "Runtime" },
  { id: "healthChecks", label: "Health Checks", group: "Runtime" },
  { id: "envConfig", label: "Environment Configuration", group: "Runtime" },
  { id: "fileUpload", label: "File Upload Support", group: "Runtime" },
  { id: "emailService", label: "Email Service", group: "Runtime" },
];

export interface BackendConfig {
  framework: string;
  database: string;
  orm: string;
  apiStyle: string;
  auth: string;
  authz: string[];
  validation: string;
  architecture: string;
  options: Record<string, boolean>;
}

export const DEFAULT_OPTIONS: Record<string, boolean> = Object.fromEntries(
  EXTRA_OPTIONS.map((o) => [
    o.id,
    ["swagger", "openapi", "docker", "dockerCompose", "logging", "healthChecks", "envConfig", "unitTests"].includes(
      o.id,
    ),
  ]),
);

export const DEFAULT_CONFIG: BackendConfig = {
  framework: "nestjs",
  database: "postgresql",
  orm: "prisma",
  apiStyle: "rest",
  auth: "jwt",
  authz: ["rbac", "permission-guards"],
  validation: "zod",
  architecture: "clean",
  options: DEFAULT_OPTIONS,
};

export function optionById(list: StackOption[], id: string): StackOption | undefined {
  return list.find((o) => o.id === id);
}

export function langOfFramework(frameworkId: string): string {
  return optionById(BACKEND_FRAMEWORKS, frameworkId)?.lang ?? "node";
}

/** ORMs valid for the chosen framework language + database. */
export function ormsFor(frameworkId: string, databaseId: string): StackOption[] {
  const lang = langOfFramework(frameworkId);
  const isDocument = databaseId === "mongodb" || databaseId === "couchdb";
  return BACKEND_ORMS.filter((o) => {
    if (o.id === "none") return true;
    if (o.lang !== lang) return false;
    if (isDocument) return o.id === "mongoose" || o.id === "tortoise" || o.id === "typeorm";
    return o.id !== "mongoose";
  });
}

export function validationFor(frameworkId: string): StackOption[] {
  const lang = langOfFramework(frameworkId);
  const list = VALIDATION_LIBS.filter((v) => v.lang === lang);
  return list.length ? list : VALIDATION_LIBS;
}

// ---------------------------------------------------------------------------
// Recommendation engine
// ---------------------------------------------------------------------------

export interface Recommendation {
  key: keyof BackendConfig | "deployment";
  label: string;
  value: string;
  valueId: string;
  why: string;
}

export interface RecommendationSet {
  config: BackendConfig;
  recommendations: Recommendation[];
  detectedRoles: string[];
  detectedEntities: string[];
  deployment: string;
}

function has(list: string[] | undefined, needle: string): boolean {
  return (list ?? []).some((x) => x.toLowerCase().includes(needle));
}

export function recommendStack(
  knowledge: ProjectKnowledge | null,
  liveDbEngine?: string | null,
): RecommendationSet {
  const t = knowledge?.techStack ?? {};
  const frameworks = (t.frameworks ?? []).map((f) => f.toLowerCase());
  const libs = (t.libraries ?? []).map((f) => f.toLowerCase());
  const dbs = (t.databases ?? []).map((f) => f.toLowerCase());
  const lang = (t.language ?? "").toLowerCase();
  const entities = (knowledge?.entities ?? []).map((e) => e.name);
  const relCount = knowledge?.relationships?.length ?? 0;
  const roles = knowledge?.auth?.roles ?? [];
  const recs: Recommendation[] = [];

  // Framework
  let framework = "nestjs";
  let frameworkWhy =
    "TypeScript frontend detected — NestJS keeps one language across the stack and its module/DI model scales with the number of business domains found.";
  if (lang.includes("python") || has(frameworks, "django") || has(frameworks, "flask")) {
    framework = "fastapi";
    frameworkWhy = "The repository is Python-based; FastAPI gives async performance and generates OpenAPI directly from typed models.";
  } else if (lang.includes("go")) {
    framework = "gin";
    frameworkWhy = "Go codebase detected — Gin is the most widely adopted router with a mature middleware ecosystem.";
  } else if (lang.includes("java")) {
    framework = "springboot";
    frameworkWhy = "Java codebase detected — Spring Boot brings JPA, Security and Actuator as first-class citizens.";
  } else if (lang.includes("php")) {
    framework = "laravel";
    frameworkWhy = "PHP codebase detected — Laravel covers ORM, queues, auth and validation out of the box.";
  } else if (lang.includes("ruby")) {
    framework = "rails";
    frameworkWhy = "Ruby codebase detected — Rails' conventions match the CRUD surface found in the frontend.";
  } else if (entities.length <= 6) {
    framework = "express";
    frameworkWhy = `Only ${entities.length || "a few"} business entities were detected — Express keeps the service small and dependency-light without NestJS ceremony.`;
  }
  const langId = langOfFramework(framework);

  // Database
  let database = "postgresql";
  let databaseWhy = `${relCount} entity relationships were inferred from the frontend — a relational engine protects that integrity, and PostgreSQL adds JSONB, full-text search and strong indexing.`;
  if (liveDbEngine) {
    const match = BACKEND_DATABASES.find((d) => liveDbEngine.toLowerCase().includes(d.id.slice(0, 6)));
    if (match) {
      database = match.id;
      databaseWhy = `Your connected database in Database Architect is ${match.label} — generating against the same engine avoids a migration and keeps the approved schema authoritative.`;
    }
  } else if (dbs.some((d) => d.includes("mongo"))) {
    database = "mongodb";
    databaseWhy = "The frontend already talks to MongoDB — keeping documents avoids rewriting existing data access.";
  } else if (dbs.some((d) => d.includes("supabase"))) {
    database = "supabase";
    databaseWhy = "Supabase usage detected in the frontend — reusing it keeps auth, storage and Postgres under one managed provider.";
  } else if (dbs.some((d) => d.includes("mysql"))) {
    database = "mysql";
    databaseWhy = "MySQL references were found in the repository — staying on it avoids an engine migration.";
  }

  // ORM
  const ormCandidates = ormsFor(framework, database);
  const preferred: Record<string, string> = {
    node: database === "mongodb" ? "mongoose" : "prisma",
    python: framework === "django" ? "django-orm" : "sqlalchemy",
    go: "gorm",
    java: "hibernate",
    dotnet: "efcore",
    php: "eloquent",
    ruby: "activerecord",
    rust: "seaorm",
  };
  const orm = ormCandidates.find((o) => o.id === preferred[langId])?.id ?? ormCandidates[0]?.id ?? "none";
  const ormWhy =
    orm === "prisma"
      ? "Prisma gives a typed client, declarative schema and reversible migrations — the safest pairing with the approved database schema."
      : `${optionById(BACKEND_ORMS, orm)?.label ?? orm} is the idiomatic data layer for ${optionById(BACKEND_FRAMEWORKS, framework)?.label ?? framework} with ${optionById(BACKEND_DATABASES, database)?.label ?? database}.`;

  // API style
  const apiCount = knowledge?.apis?.length ?? 0;
  let apiStyle = "rest";
  let apiWhy = `${apiCount || "The detected"} frontend calls are resource-shaped HTTP requests — REST matches them one-to-one and stays cacheable.`;
  if (has(libs, "apollo") || has(libs, "graphql") || has(frameworks, "graphql")) {
    apiStyle = "graphql";
    apiWhy = "GraphQL client libraries were detected in the frontend — generating a GraphQL schema avoids rewriting data fetching.";
  }

  // Auth
  let auth = "jwt";
  let authWhy = "No managed identity provider was detected — stateless JWT with refresh-token rotation is the portable default for an API consumed by a SPA.";
  const strategy = (knowledge?.auth?.strategy ?? "").toLowerCase();
  const providers = (knowledge?.auth?.providers ?? []).map((p) => p.toLowerCase());
  if (providers.some((p) => p.includes("clerk")) || has(libs, "clerk")) {
    auth = "clerk";
    authWhy = "Clerk is already wired into the frontend — the backend should verify Clerk sessions instead of issuing its own.";
  } else if (providers.some((p) => p.includes("supabase")) || has(libs, "supabase")) {
    auth = "supabase-auth";
    authWhy = "Supabase Auth is used by the frontend — the API only needs to validate its JWTs.";
  } else if (providers.some((p) => p.includes("firebase")) || has(libs, "firebase")) {
    auth = "firebase-auth";
    authWhy = "Firebase Authentication detected in the frontend — reuse its tokens server-side.";
  } else if (providers.some((p) => p.includes("auth0"))) {
    auth = "auth0";
    authWhy = "Auth0 detected in the frontend — validate Auth0-issued tokens in the API.";
  } else if (strategy.includes("session") || strategy.includes("cookie")) {
    auth = "session";
    authWhy = "The frontend relies on cookie sessions — server-side sessions keep the existing browser flow intact.";
  }

  // Authorization
  const authz = roles.length > 1 ? ["rbac", "permission-guards", "role-middleware"] : ["rbac", "role-middleware"];
  const authzWhy = roles.length
    ? `Roles ${roles.slice(0, 6).join(", ")} were inferred from the repository — RBAC with route guards enforces them consistently across every endpoint.`
    : "No explicit roles were found, so a minimal RBAC skeleton (user/admin) is generated and can be extended safely.";

  // Validation
  const validation = validationFor(framework)[0]?.id ?? "zod";
  const validationLabel = optionById(VALIDATION_LIBS, validation)?.label ?? validation;
  const validationWhy =
    validation === "zod"
      ? "Zod schemas double as runtime validation and TypeScript types, and can be shared with the frontend forms already detected."
      : `${validationLabel} is the standard validation layer for this runtime and integrates with the framework's request pipeline.`;

  // Architecture
  let architecture = "layered";
  let architectureWhy = `With ${entities.length || "a small number of"} entities, a Controller → Service → Repository split stays readable without extra indirection.`;
  if (entities.length >= 12 || (knowledge?.modules?.length ?? 0) >= 8) {
    architecture = "clean";
    architectureWhy = `${entities.length} entities across ${knowledge?.modules?.length ?? 0} modules is enough complexity that isolating the domain from framework and persistence pays off.`;
  } else if (entities.length <= 4) {
    architecture = "mvc";
    architectureWhy = "The surface is small and CRUD-heavy — MVC ships fastest with the least boilerplate.";
  }

  const deployment =
    database === "supabase" || auth.includes("firebase")
      ? "Managed platform (Supabase/Firebase) + containerised API on a serverless host"
      : "Docker image deployed to a managed container host, with managed Postgres and Redis, behind CI/CD from GitHub Actions";

  recs.push(
    { key: "framework", label: "Backend framework", value: optionById(BACKEND_FRAMEWORKS, framework)!.label, valueId: framework, why: frameworkWhy },
    { key: "database", label: "Database", value: optionById(BACKEND_DATABASES, database)!.label, valueId: database, why: databaseWhy },
    { key: "orm", label: "ORM / data layer", value: optionById(BACKEND_ORMS, orm)?.label ?? orm, valueId: orm, why: ormWhy },
    { key: "apiStyle", label: "API style", value: optionById(API_STYLES, apiStyle)!.label, valueId: apiStyle, why: apiWhy },
    { key: "auth", label: "Authentication", value: optionById(AUTH_STRATEGIES, auth)!.label, valueId: auth, why: authWhy },
    { key: "authz", label: "Authorization", value: authz.map((a) => optionById(AUTHZ_MODELS, a)?.label ?? a).join(" + "), valueId: authz.join(","), why: authzWhy },
    { key: "validation", label: "Validation", value: validationLabel, valueId: validation, why: validationWhy },
    { key: "architecture", label: "Architecture", value: optionById(ARCHITECTURES, architecture)!.label, valueId: architecture, why: architectureWhy },
    { key: "deployment", label: "Deployment", value: deployment, valueId: "deployment", why: "Containerised builds keep dev/prod parity, and managed data services remove operational load from the team." },
  );

  return {
    config: {
      framework,
      database,
      orm,
      apiStyle,
      auth,
      authz,
      validation,
      architecture,
      options: { ...DEFAULT_OPTIONS },
    },
    recommendations: recs,
    detectedRoles: roles,
    detectedEntities: entities,
    deployment,
  };
}

// ---------------------------------------------------------------------------
// Generation preview estimate
// ---------------------------------------------------------------------------

export interface GenerationEstimate {
  entities: string[];
  controllers: number;
  services: number;
  repositories: number;
  endpoints: number;
  dtos: number;
  validationSchemas: number;
  middleware: number;
  tests: number;
  files: number;
  seconds: number;
}

export function estimateGeneration(
  entities: string[],
  config: BackendConfig,
): GenerationEstimate {
  const n = Math.max(entities.length, 1);
  const perEntityEndpoints = config.apiStyle === "grpc" ? 4 : 5;
  const middleware =
    4 +
    (config.options.rateLimiting ? 1 : 0) +
    (config.options.logging ? 1 : 0) +
    (config.authz.includes("rbac") ? 1 : 0) +
    (config.options.fileUpload ? 1 : 0);
  const tests =
    (config.options.unitTests ? n : 0) + (config.options.integrationTests ? Math.ceil(n / 2) : 0);
  const files =
    n * 5 +
    middleware +
    tests +
    12 +
    (config.options.docker ? 1 : 0) +
    (config.options.dockerCompose ? 1 : 0) +
    (config.options.cicd ? 1 : 0);
  return {
    entities,
    controllers: n,
    services: n,
    repositories: n,
    endpoints: n * perEntityEndpoints + (config.auth ? 4 : 0),
    dtos: n * 2 + 1,
    validationSchemas: n * 2 + 2,
    middleware,
    tests,
    files,
    seconds: Math.min(90, 8 + Math.round(n * 1.6)),
  };
}

export function configToPrompt(config: BackendConfig): string {
  const opts = Object.entries(config.options)
    .filter(([, v]) => v)
    .map(([k]) => EXTRA_OPTIONS.find((o) => o.id === k)?.label ?? k);
  return [
    `Framework: ${optionById(BACKEND_FRAMEWORKS, config.framework)?.label ?? config.framework}`,
    `Language/runtime: ${langOfFramework(config.framework)}`,
    `Database: ${optionById(BACKEND_DATABASES, config.database)?.label ?? config.database}`,
    `ORM: ${optionById(BACKEND_ORMS, config.orm)?.label ?? config.orm}`,
    `API style: ${optionById(API_STYLES, config.apiStyle)?.label ?? config.apiStyle}`,
    `Authentication: ${optionById(AUTH_STRATEGIES, config.auth)?.label ?? config.auth}`,
    `Authorization: ${config.authz.map((a) => optionById(AUTHZ_MODELS, a)?.label ?? a).join(", ") || "none"}`,
    `Validation: ${optionById(VALIDATION_LIBS, config.validation)?.label ?? config.validation}`,
    `Architecture: ${optionById(ARCHITECTURES, config.architecture)?.label ?? config.architecture}`,
    `Enabled options: ${opts.join(", ") || "none"}`,
  ].join("\n");
}
