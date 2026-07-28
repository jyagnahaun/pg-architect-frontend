// src/lib/backend-intel.ts
// Backend Architect intelligence layer.
// Pure, deterministic helpers that turn shared Project Knowledge + the chosen
// BackendConfig into: discovered requirements, a confidence-scored architecture
// recommendation, a generation scope, an inferred API surface, a project
// structure preview, compatibility checks, an output estimate and a post-
// generation quality report.
//
// Everything here is data-driven so future generators (microservices, GraphQL,
// serverless, gRPC, mobile BFF, event-driven) plug into the SAME workflow by
// adding a GENERATION_TARGETS entry — no UI redesign required.
import type { ProjectKnowledge } from "@/stores/project-knowledge.store";
import {
  API_STYLES,
  ARCHITECTURES,
  AUTHZ_MODELS,
  AUTH_STRATEGIES,
  BACKEND_DATABASES,
  BACKEND_FRAMEWORKS,
  BACKEND_ORMS,
  VALIDATION_LIBS,
  langOfFramework,
  optionById,
  recommendStack,
  type BackendConfig,
} from "@/lib/backend-stacks";

/* ------------------------------------------------------------------ */
/* 1. Requirements discovery                                           */
/* ------------------------------------------------------------------ */

export interface RequirementItem {
  label: string;
  detail?: string;
}

export interface RequirementGroup {
  id: string;
  title: string;
  headline?: string;
  reason?: string;
  items: RequirementItem[];
  count?: number;
  tone: "auth" | "authz" | "modules" | "entities" | "apis" | "integrations" | "infra";
}

const INTEGRATION_SIGNS: { id: string; label: string; match: string[] }[] = [
  { id: "stripe", label: "Stripe", match: ["stripe"] },
  { id: "paddle", label: "Paddle", match: ["paddle"] },
  { id: "twilio", label: "Twilio", match: ["twilio"] },
  { id: "sendgrid", label: "SendGrid", match: ["sendgrid"] },
  { id: "resend", label: "Resend", match: ["resend"] },
  { id: "mailgun", label: "Mailgun", match: ["mailgun"] },
  { id: "s3", label: "AWS S3", match: ["s3", "aws-sdk", "aws sdk"] },
  { id: "cloudinary", label: "Cloudinary", match: ["cloudinary"] },
  { id: "quickbooks", label: "QuickBooks", match: ["quickbooks", "intuit"] },
  { id: "firebase", label: "Firebase", match: ["firebase"] },
  { id: "supabase", label: "Supabase", match: ["supabase"] },
  { id: "algolia", label: "Algolia", match: ["algolia"] },
  { id: "openai", label: "OpenAI", match: ["openai"] },
  { id: "slack", label: "Slack", match: ["slack"] },
  { id: "google-maps", label: "Google Maps", match: ["google-maps", "googlemaps", "mapbox"] },
  { id: "pusher", label: "Realtime (Pusher/Socket)", match: ["pusher", "socket.io", "ably"] },
];

const INFRA_SIGNS: { id: string; label: string; match: string[] }[] = [
  { id: "backgroundJobs", label: "Background Jobs", match: ["queue", "worker", "job", "bullmq", "celery", "sidekiq"] },
  { id: "fileUpload", label: "File Uploads", match: ["upload", "multipart", "dropzone", "filepond", "s3", "attachment"] },
  { id: "emailService", label: "Email Service", match: ["email", "mail", "smtp", "sendgrid", "resend", "invite"] },
  { id: "scheduledTasks", label: "Scheduled Tasks", match: ["cron", "schedule", "recurring", "reminder"] },
  { id: "redisCache", label: "Redis Cache", match: ["redis", "cache", "memcached"] },
  { id: "realtime", label: "Realtime / WebSockets", match: ["websocket", "socket.io", "realtime", "subscribe"] },
  { id: "search", label: "Full-text Search", match: ["search", "elastic", "algolia", "typesense"] },
  { id: "notifications", label: "Notifications", match: ["notification", "push", "toast-server", "alert"] },
  { id: "reporting", label: "Reporting / Exports", match: ["report", "export", "csv", "pdf", "invoice"] },
  { id: "payments", label: "Payments", match: ["payment", "checkout", "stripe", "billing", "subscription"] },
];

function knowledgeHaystack(k: ProjectKnowledge | null): string {
  if (!k) return "";
  const t = k.techStack ?? {};
  return [
    k.summary ?? "",
    (t.libraries ?? []).join(" "),
    (t.frameworks ?? []).join(" "),
    (t.databases ?? []).join(" "),
    (k.modules ?? []).map((m) => `${m.name} ${m.description ?? ""}`).join(" "),
    (k.entities ?? []).map((e) => `${e.name} ${e.description ?? ""}`).join(" "),
    (k.apis ?? []).map((a) => `${a.path} ${a.purpose ?? ""}`).join(" "),
    (k.forms ?? []).map((f) => f.name).join(" "),
    (k.workflows ?? []).map((w) => `${w.name} ${w.steps.join(" ")}`).join(" "),
    k.auth?.notes ?? "",
  ]
    .join(" ")
    .toLowerCase();
}

export function detectIntegrations(k: ProjectKnowledge | null): string[] {
  const hay = knowledgeHaystack(k);
  if (!hay) return [];
  return INTEGRATION_SIGNS.filter((s) => s.match.some((m) => hay.includes(m))).map((s) => s.label);
}

export function detectInfrastructure(k: ProjectKnowledge | null): { id: string; label: string }[] {
  const hay = knowledgeHaystack(k);
  if (!hay) return [];
  return INFRA_SIGNS.filter((s) => s.match.some((m) => hay.includes(m))).map((s) => ({
    id: s.id,
    label: s.label,
  }));
}

/** Everything the AI discovered — only groups with real detections are returned. */
export function discoverRequirements(
  knowledge: ProjectKnowledge | null,
  fallbackEntities: string[] = [],
): RequirementGroup[] {
  const groups: RequirementGroup[] = [];
  const k = knowledge;

  // Authentication
  const strategy = k?.auth?.strategy;
  const providers = k?.auth?.providers ?? [];
  if (strategy || providers.length) {
    const label = /jwt|token/i.test(strategy ?? "")
      ? "JWT detected"
      : /session|cookie/i.test(strategy ?? "")
        ? "Session authentication detected"
        : providers.length
          ? `${providers[0]} detected`
          : `${strategy} detected`;
    groups.push({
      id: "auth",
      title: "Authentication",
      headline: label,
      reason:
        k?.auth?.notes ||
        "Login, registration and protected routes were found in the repository.",
      items: providers.map((p) => ({ label: p })),
      tone: "auth",
    });
  }

  // Authorization
  const roles = k?.auth?.roles ?? [];
  const permissions = k?.auth?.permissions ?? [];
  if (roles.length || permissions.length) {
    groups.push({
      id: "authz",
      title: "Authorization",
      headline: roles.length > 1 ? "RBAC recommended" : "Role checks detected",
      reason: roles.length
        ? `${roles.length} distinct role${roles.length === 1 ? "" : "s"} referenced across routes, guards and UI conditionals.`
        : "Permission checks were found in the frontend.",
      items: [
        ...roles.map((r) => ({ label: r, detail: "role" })),
        ...permissions.slice(0, 12).map((p) => ({ label: p, detail: "permission" })),
      ],
      count: roles.length + permissions.length,
      tone: "authz",
    });
  }

  // Business modules
  const modules = k?.modules ?? [];
  if (modules.length) {
    groups.push({
      id: "modules",
      title: "Business Modules",
      headline: `${modules.length} modules`,
      items: modules.map((m) => ({ label: m.name, detail: m.description })),
      count: modules.length,
      tone: "modules",
    });
  }

  // Entities
  const entityNames = (k?.entities ?? []).map((e) => e.name);
  const entities = entityNames.length ? entityNames : fallbackEntities;
  if (entities.length) {
    groups.push({
      id: "entities",
      title: "Entities",
      headline: `${entities.length} detected`,
      items: entities.map((e) => ({ label: e })),
      count: entities.length,
      tone: "entities",
    });
  }

  // APIs
  const apis = k?.apis ?? [];
  if (apis.length) {
    groups.push({
      id: "apis",
      title: "Expected APIs",
      headline: `${apis.length} endpoints found in code`,
      items: apis.slice(0, 40).map((a) => ({
        label: `${(a.method ?? "GET").toUpperCase()} ${a.path}`,
        detail: a.purpose,
      })),
      count: apis.length,
      tone: "apis",
    });
  }

  // Integrations
  const integrations = detectIntegrations(k);
  if (integrations.length) {
    groups.push({
      id: "integrations",
      title: "External Integrations",
      headline: `${integrations.length} detected`,
      items: integrations.map((i) => ({ label: i })),
      count: integrations.length,
      tone: "integrations",
    });
  }

  // Infrastructure needs
  const infra = detectInfrastructure(k);
  if (infra.length) {
    groups.push({
      id: "infra",
      title: "Infrastructure Needs",
      headline: `${infra.length} detected`,
      items: infra.map((i) => ({ label: i.label })),
      count: infra.length,
      tone: "infra",
    });
  }

  return groups;
}

/* ------------------------------------------------------------------ */
/* 2. Architecture recommendation (confidence + pros + alternatives)   */
/* ------------------------------------------------------------------ */

export interface SmartRecommendation {
  key: string;
  label: string;
  value: string;
  valueId: string;
  confidence: number;
  reason: string;
  pros: string[];
  alternatives: string[];
}

export interface SmartRecommendationSet {
  config: BackendConfig;
  recommendations: SmartRecommendation[];
  detectedRoles: string[];
  detectedEntities: string[];
  deployment: string;
}

function conf(base: number, signals: boolean[]): number {
  const hits = signals.filter(Boolean).length;
  return Math.max(55, Math.min(98, base + hits * 7));
}

const PROS: Record<string, string[]> = {
  nestjs: ["Modules + DI scale with domain count", "First-class Swagger, guards and pipes", "Testable by construction"],
  express: ["Smallest learning curve", "Huge middleware ecosystem", "Minimal dependency surface"],
  fastify: ["Very high throughput", "JSON-schema driven validation", "Native serialization speed"],
  fastapi: ["Typed models produce OpenAPI automatically", "Async-first", "Excellent developer velocity"],
  springboot: ["Enterprise-grade security stack", "Mature JPA tooling", "Actuator observability"],
  laravel: ["ORM, queues, mail and auth included", "Strong conventions", "Huge package ecosystem"],
  rails: ["Convention over configuration", "Fast CRUD delivery", "Mature migrations"],
  gin: ["Compiled performance", "Low memory footprint", "Simple middleware model"],
  prisma: ["Typed client end-to-end", "Declarative schema", "Reversible migrations"],
  postgresql: ["Strong relational integrity", "JSONB + full-text search", "Rich indexing options"],
  mongodb: ["Flexible documents", "Fast iteration on evolving shapes", "Horizontal scaling"],
  rest: ["Cacheable", "Universally consumable", "Maps 1:1 to detected calls"],
  graphql: ["Client-shaped queries", "One endpoint", "No over-fetching"],
  jwt: ["Stateless and horizontally scalable", "Works across web and mobile", "No shared session store"],
  clean: ["Domain isolated from frameworks", "Swappable persistence", "High testability"],
  layered: ["Readable Controller → Service → Repository flow", "Low indirection", "Easy onboarding"],
  mvc: ["Fastest to ship", "Least boilerplate", "Familiar to most teams"],
  zod: ["Runtime validation and TS types from one schema", "Shareable with the frontend", "Composable"],
};

const ALTS: Record<string, string[]> = {
  nestjs: ["Express.js", "Fastify"],
  express: ["Fastify", "NestJS"],
  fastify: ["Express.js", "NestJS"],
  fastapi: ["Django", "Flask"],
  springboot: ["Quarkus", "Micronaut"],
  laravel: ["Symfony", "Slim"],
  rails: ["Sinatra", "Hanami"],
  gin: ["Fiber", "Echo"],
  prisma: ["Drizzle", "TypeORM"],
  postgresql: ["MySQL", "CockroachDB"],
  mongodb: ["PostgreSQL (JSONB)", "DynamoDB"],
  rest: ["GraphQL", "gRPC"],
  graphql: ["REST API", "tRPC"],
  jwt: ["Session cookies", "OAuth2 / managed provider"],
  clean: ["Layered Architecture", "Hexagonal"],
  layered: ["Clean Architecture", "MVC"],
  mvc: ["Layered Architecture", "Clean Architecture"],
  zod: ["Joi", "class-validator"],
};

function prosFor(id: string, fallback: string[]): string[] {
  return PROS[id] ?? fallback;
}
function altsFor(id: string, fallback: string[]): string[] {
  return ALTS[id] ?? fallback;
}

/**
 * Extends recommendStack() with confidence, pros, alternatives and extra
 * dimensions (caching, logging, queue, storage, deployment).
 */
export function recommendArchitecture(
  knowledge: ProjectKnowledge | null,
  liveDbEngine?: string | null,
): SmartRecommendationSet {
  const base = recommendStack(knowledge, liveDbEngine);
  const c = base.config;
  const entities = base.detectedEntities;
  const roles = base.detectedRoles;
  const modules = knowledge?.modules?.length ?? 0;
  const apis = knowledge?.apis?.length ?? 0;
  const infra = detectInfrastructure(knowledge).map((i) => i.id);
  const integrations = detectIntegrations(knowledge);
  const hasKnowledge = !!knowledge;
  const lang = langOfFramework(c.framework);

  const byKey = new Map(base.recommendations.map((r) => [r.key as string, r]));
  const smart: SmartRecommendation[] = [];

  const push = (
    key: string,
    label: string,
    value: string,
    valueId: string,
    confidence: number,
    reason: string,
    pros: string[],
    alternatives: string[],
  ) => smart.push({ key, label, value, valueId, confidence, reason, pros, alternatives });

  const r = (k: string) => byKey.get(k);

  push(
    "framework",
    "Framework",
    r("framework")?.value ?? c.framework,
    c.framework,
    conf(70, [hasKnowledge, entities.length >= 8, modules >= 4, roles.length > 1]),
    r("framework")?.why ?? "",
    prosFor(c.framework, ["Widely adopted", "Good ecosystem"]),
    altsFor(c.framework, ["Express.js"]),
  );

  push(
    "database",
    "Database",
    r("database")?.value ?? c.database,
    c.database,
    conf(70, [!!liveDbEngine, hasKnowledge, (knowledge?.relationships?.length ?? 0) > 3]),
    r("database")?.why ?? "",
    prosFor(c.database, ["Proven engine", "Strong tooling"]),
    altsFor(c.database, ["PostgreSQL"]),
  );

  push(
    "orm",
    "ORM / data layer",
    r("orm")?.value ?? c.orm,
    c.orm,
    conf(72, [hasKnowledge, entities.length >= 5]),
    r("orm")?.why ?? "",
    prosFor(c.orm, ["Idiomatic for this runtime", "Migration support"]),
    altsFor(c.orm, ["Raw driver"]),
  );

  push(
    "architecture",
    "Architecture",
    r("architecture")?.value ?? c.architecture,
    c.architecture,
    conf(68, [hasKnowledge, entities.length >= 12, modules >= 8]),
    r("architecture")?.why ?? "",
    prosFor(c.architecture, ["Clear separation of concerns"]),
    altsFor(c.architecture, ["Layered Architecture"]),
  );

  push(
    "apiStyle",
    "API Style",
    r("apiStyle")?.value ?? c.apiStyle,
    c.apiStyle,
    conf(72, [apis > 0, apis > 15, hasKnowledge]),
    r("apiStyle")?.why ?? "",
    prosFor(c.apiStyle, ["Matches detected client calls"]),
    altsFor(c.apiStyle, ["GraphQL"]),
  );

  push(
    "auth",
    "Authentication",
    r("auth")?.value ?? c.auth,
    c.auth,
    conf(74, [!!knowledge?.auth?.strategy, (knowledge?.auth?.providers?.length ?? 0) > 0]),
    r("auth")?.why ?? "",
    prosFor(c.auth, ["Standard, well-understood flow"]),
    altsFor(c.auth, ["Session cookies"]),
  );

  push(
    "authz",
    "Authorization",
    r("authz")?.value ?? c.authz.join(", "),
    c.authz.join(","),
    conf(70, [roles.length > 0, roles.length > 2, (knowledge?.auth?.permissions?.length ?? 0) > 0]),
    r("authz")?.why ?? "",
    ["Consistent enforcement on every route", "Roles map directly to detected UI permissions", "Auditable access decisions"],
    ["ABAC policies", "Resource-level permissions"],
  );

  push(
    "validation",
    "Validation Library",
    r("validation")?.value ?? c.validation,
    c.validation,
    conf(76, [hasKnowledge, (knowledge?.forms?.length ?? 0) > 0]),
    r("validation")?.why ?? "",
    prosFor(c.validation, ["Integrates with the request pipeline"]),
    altsFor(c.validation, ["Framework built-in validation"]),
  );

  // Caching
  const needsCache = infra.includes("redisCache") || infra.includes("search") || entities.length >= 12;
  push(
    "caching",
    "Caching Strategy",
    needsCache ? "Redis (read-through + invalidation on write)" : "In-process LRU cache",
    needsCache ? "redis" : "memory",
    conf(62, [needsCache, entities.length >= 12, apis > 20]),
    needsCache
      ? "Read-heavy list endpoints and cross-module lookups were inferred; Redis keeps hot reads off the database and survives process restarts."
      : "The detected surface is small enough that an in-process cache avoids operating another service.",
    needsCache
      ? ["Shared across instances", "TTL + tag invalidation", "Also backs rate limiting and queues"]
      : ["Zero infrastructure", "No network hop", "Trivial to remove later"],
    needsCache ? ["In-process LRU", "CDN edge caching"] : ["Redis", "No caching"],
  );

  // Logging
  const loggerByLang: Record<string, string> = {
    node: "Pino (structured JSON)",
    python: "structlog",
    go: "zap",
    java: "Logback + SLF4J",
    dotnet: "Serilog",
    php: "Monolog",
    ruby: "Semantic Logger",
    rust: "tracing",
  };
  push(
    "logging",
    "Logging Framework",
    loggerByLang[lang] ?? "Structured JSON logging",
    "logging",
    conf(78, [hasKnowledge]),
    "Structured, correlation-ID tagged logs are required to trace a request across controller, service and repository layers in the selected architecture.",
    ["Machine-parseable", "Request correlation IDs", "Drop-in for any log aggregator"],
    ["Framework default logger", "OpenTelemetry-only"],
  );

  // Queue
  const needsQueue =
    infra.includes("backgroundJobs") ||
    infra.includes("emailService") ||
    infra.includes("scheduledTasks") ||
    infra.includes("notifications");
  const queueByLang: Record<string, string> = {
    node: "BullMQ (Redis)",
    python: "Celery",
    go: "Asynq",
    java: "Spring Batch + RabbitMQ",
    dotnet: "Hangfire",
    php: "Laravel Queues",
    ruby: "Sidekiq",
    rust: "Tokio workers",
  };
  push(
    "queue",
    "Queue System",
    needsQueue ? (queueByLang[lang] ?? "Redis-backed worker queue") : "No queue (synchronous handlers)",
    needsQueue ? "queue" : "none",
    conf(60, [needsQueue, infra.includes("emailService"), infra.includes("scheduledTasks")]),
    needsQueue
      ? "Email, notification or scheduled work was detected in the repository — moving it off the request path keeps API latency predictable."
      : "No asynchronous work was detected, so a queue would add operational cost with no benefit yet.",
    needsQueue
      ? ["Retries with backoff", "Keeps requests fast", "Scheduled/cron jobs use the same runner"]
      : ["Simplest possible deployment", "Fewer moving parts"],
    needsQueue ? ["Cloud-managed queue (SQS)", "Database-backed job table"] : ["BullMQ", "Cloud queue"],
  );

  // Storage
  const needsStorage = infra.includes("fileUpload") || integrations.includes("AWS S3") || integrations.includes("Cloudinary");
  push(
    "storage",
    "Storage Provider",
    needsStorage
      ? integrations.includes("Cloudinary")
        ? "Cloudinary"
        : "S3-compatible object storage"
      : "Local disk (no object storage)",
    needsStorage ? "object" : "local",
    conf(64, [needsStorage, integrations.includes("AWS S3")]),
    needsStorage
      ? "File upload flows were detected in the frontend — object storage with presigned URLs keeps binaries out of the database and the app server."
      : "No upload flow was detected; local disk keeps the first deployment simple.",
    needsStorage
      ? ["Presigned direct uploads", "Cheap and durable", "CDN-friendly"]
      : ["No extra credentials", "Nothing to configure"],
    needsStorage ? ["Cloudinary", "Supabase Storage"] : ["S3", "Cloudinary"],
  );

  // Deployment
  push(
    "deployment",
    "Deployment Strategy",
    base.deployment,
    "deployment",
    conf(70, [hasKnowledge, needsQueue, needsCache]),
    "Containerised builds keep dev/prod parity, and managed data services remove operational load while the schema is still evolving.",
    ["Reproducible builds", "Rollback by image tag", "CI/CD friendly"],
    ["Serverless functions", "Managed PaaS (Render/Railway)"],
  );

  return {
    config: c,
    recommendations: smart,
    detectedRoles: roles,
    detectedEntities: entities,
    deployment: base.deployment,
  };
}

/* ------------------------------------------------------------------ */
/* 3. Generation scope                                                 */
/* ------------------------------------------------------------------ */

export interface ScopeItem {
  id: string;
  label: string;
  group: "API Layer" | "Business Layer" | "Security" | "Database" | "Documentation" | "Infrastructure" | "Testing";
  defaultOn: boolean;
}

export const GENERATION_SCOPE: ScopeItem[] = [
  { id: "routes", label: "API Routes", group: "API Layer", defaultOn: true },
  { id: "controllers", label: "Controllers", group: "API Layer", defaultOn: true },
  { id: "middleware", label: "Middleware", group: "API Layer", defaultOn: true },
  { id: "services", label: "Services", group: "Business Layer", defaultOn: true },
  { id: "repositories", label: "Repositories", group: "Business Layer", defaultOn: true },
  { id: "dtos", label: "DTOs", group: "Business Layer", defaultOn: true },
  { id: "validation", label: "Validation", group: "Business Layer", defaultOn: true },
  { id: "authentication", label: "Authentication", group: "Security", defaultOn: true },
  { id: "authorization", label: "Authorization", group: "Security", defaultOn: true },
  { id: "rbac", label: "RBAC", group: "Security", defaultOn: true },
  { id: "models", label: "ORM Models", group: "Database", defaultOn: true },
  { id: "seed", label: "Seed Data", group: "Database", defaultOn: false },
  { id: "migrations", label: "Migrations", group: "Database", defaultOn: true },
  { id: "swagger", label: "Swagger", group: "Documentation", defaultOn: true },
  { id: "openapi", label: "OpenAPI", group: "Documentation", defaultOn: true },
  { id: "readme", label: "README + Architecture Guide", group: "Documentation", defaultOn: true },
  { id: "docker", label: "Docker", group: "Infrastructure", defaultOn: true },
  { id: "dockerCompose", label: "Docker Compose", group: "Infrastructure", defaultOn: true },
  { id: "githubActions", label: "GitHub Actions", group: "Infrastructure", defaultOn: false },
  { id: "envConfig", label: "Environment Configuration", group: "Infrastructure", defaultOn: true },
  { id: "backgroundJobs", label: "Background Jobs", group: "Infrastructure", defaultOn: false },
  { id: "emailTemplates", label: "Email Templates", group: "Infrastructure", defaultOn: false },
  { id: "notifications", label: "Notifications", group: "Infrastructure", defaultOn: false },
  { id: "unitTests", label: "Unit Tests", group: "Testing", defaultOn: true },
  { id: "integrationTests", label: "Integration Tests", group: "Testing", defaultOn: false },
];

export const SCOPE_GROUPS = [
  "API Layer",
  "Business Layer",
  "Security",
  "Database",
  "Documentation",
  "Infrastructure",
  "Testing",
] as const;

export const DEFAULT_SCOPE: Record<string, boolean> = Object.fromEntries(
  GENERATION_SCOPE.map((s) => [s.id, s.defaultOn]),
);

export function scopeToPrompt(scope: Record<string, boolean>): string {
  const on = GENERATION_SCOPE.filter((s) => scope[s.id]).map((s) => s.label);
  const off = GENERATION_SCOPE.filter((s) => !scope[s.id]).map((s) => s.label);
  return [
    `Generate ONLY these artifact kinds: ${on.join(", ") || "core API layer"}.`,
    off.length ? `Do NOT generate: ${off.join(", ")}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/* ------------------------------------------------------------------ */
/* 4. Generation targets (future-ready registry)                       */
/* ------------------------------------------------------------------ */

export interface GenerationTarget {
  id: string;
  label: string;
  blurb: string;
  available: boolean;
  /** extra instructions appended to the generation prompt */
  instructions: string;
  /** scope ids force-enabled by this target */
  requires?: string[];
}

export const GENERATION_TARGETS: GenerationTarget[] = [
  {
    id: "monolith",
    label: "Monolithic REST Backend",
    blurb: "Single deployable API service",
    available: true,
    instructions: "Generate a single deployable backend service.",
  },
  {
    id: "graphql",
    label: "GraphQL Server",
    blurb: "Schema-first GraphQL API",
    available: true,
    instructions:
      "Generate a GraphQL server: typeDefs/schema, resolvers per module, dataloaders for relationships, and auth directives instead of REST controllers.",
  },
  {
    id: "microservices",
    label: "Microservices",
    blurb: "Service per bounded context",
    available: true,
    instructions:
      "Generate one service per bounded context with its own data access, plus an API gateway, shared contracts package and per-service Dockerfile.",
  },
  {
    id: "serverless",
    label: "Serverless Backend",
    blurb: "Function-per-endpoint deployment",
    available: true,
    instructions:
      "Generate function-per-endpoint handlers with a serverless deployment manifest, cold-start-safe database clients and shared middleware composition.",
  },
  {
    id: "event-driven",
    label: "Event Driven Architecture",
    blurb: "Producers, consumers and an event bus",
    available: true,
    instructions:
      "Generate domain events, publishers, idempotent consumers, an outbox table and broker configuration alongside the synchronous API.",
  },
  {
    id: "grpc",
    label: "gRPC Services",
    blurb: "Contract-first binary services",
    available: true,
    instructions:
      "Generate .proto contracts per module, generated service stubs, interceptors for auth/logging and a gateway for HTTP transcoding.",
  },
  {
    id: "mobile-bff",
    label: "Mobile Backend (BFF)",
    blurb: "Aggregated endpoints for mobile clients",
    available: true,
    instructions:
      "Generate a backend-for-frontend optimised for mobile: aggregated screen endpoints, pagination cursors, push-notification registration and offline sync tokens.",
  },
];

export function targetById(id: string): GenerationTarget {
  return GENERATION_TARGETS.find((t) => t.id === id) ?? GENERATION_TARGETS[0];
}

/* ------------------------------------------------------------------ */
/* 5. API discovery preview                                            */
/* ------------------------------------------------------------------ */

export interface ApiPreviewEndpoint {
  method: string;
  path: string;
  purpose: string;
}
export interface ApiPreviewModule {
  module: string;
  endpoints: ApiPreviewEndpoint[];
}

function pluralize(name: string): string {
  const n = name.trim().replace(/\s+/g, "-").toLowerCase();
  if (!n) return n;
  if (/(s|x|z|ch|sh)$/.test(n)) return `${n}es`;
  if (/[^aeiou]y$/.test(n)) return `${n.slice(0, -1)}ies`;
  return `${n}s`;
}

/** Infer the REST surface from entities, merged with APIs already found in code. */
export function inferApiSurface(
  entities: string[],
  knowledge: ProjectKnowledge | null,
  apiStyle: string,
): ApiPreviewModule[] {
  const modules: ApiPreviewModule[] = [];
  const known = knowledge?.apis ?? [];

  for (const e of entities) {
    const base = `/${pluralize(e)}`;
    const fromCode = known.filter((a) => a.path?.toLowerCase().includes(pluralize(e)));
    const endpoints: ApiPreviewEndpoint[] =
      apiStyle === "graphql"
        ? [
            { method: "QUERY", path: `${pluralize(e)}`, purpose: `List ${e} with filters` },
            { method: "QUERY", path: `${e.toLowerCase()}(id)`, purpose: `Fetch a single ${e}` },
            { method: "MUTATION", path: `create${e}`, purpose: `Create ${e}` },
            { method: "MUTATION", path: `update${e}`, purpose: `Update ${e}` },
            { method: "MUTATION", path: `delete${e}`, purpose: `Delete ${e}` },
          ]
        : [
            { method: "GET", path: base, purpose: `List ${e} (paginated, filterable)` },
            { method: "GET", path: `${base}/:id`, purpose: `Fetch one ${e}` },
            { method: "POST", path: base, purpose: `Create ${e}` },
            { method: "PUT", path: `${base}/:id`, purpose: `Update ${e}` },
            { method: "DELETE", path: `${base}/:id`, purpose: `Delete ${e}` },
          ];

    for (const a of fromCode) {
      const method = (a.method ?? "GET").toUpperCase();
      if (!endpoints.some((x) => x.method === method && x.path === a.path)) {
        endpoints.push({ method, path: a.path, purpose: a.purpose ?? "Detected in repository" });
      }
    }
    modules.push({ module: e, endpoints });
  }

  // Auth module is always present
  modules.unshift({
    module: "Auth",
    endpoints: [
      { method: "POST", path: "/auth/register", purpose: "Register a new account" },
      { method: "POST", path: "/auth/login", purpose: "Issue access + refresh tokens" },
      { method: "POST", path: "/auth/refresh", purpose: "Rotate refresh token" },
      { method: "POST", path: "/auth/logout", purpose: "Revoke session" },
      { method: "GET", path: "/auth/me", purpose: "Current user profile and roles" },
    ],
  });

  return modules;
}

export function countApiSurface(modules: ApiPreviewModule[]): number {
  return modules.reduce((n, m) => n + m.endpoints.length, 0);
}

/* ------------------------------------------------------------------ */
/* 6. Project structure preview                                        */
/* ------------------------------------------------------------------ */

export interface StructureNode {
  path: string;
  depth: number;
  note?: string;
}

export function projectStructure(
  config: BackendConfig,
  scope: Record<string, boolean>,
  targetId = "monolith",
): StructureNode[] {
  const nodes: StructureNode[] = [];
  const add = (path: string, depth: number, note?: string) => nodes.push({ path, depth, note });

  if (targetId === "microservices") {
    add("services/", 0, "one deployable per bounded context");
    add("gateway/", 0, "API gateway + routing");
    add("packages/contracts/", 0, "shared DTOs and events");
  }

  add("src/", 0);
  if (scope.routes) add("routes/", 1, "HTTP route definitions");
  if (scope.controllers) add("controllers/", 1, "request/response handling");
  if (scope.services) add("services/", 1, "business logic");
  if (scope.repositories) add("repositories/", 1, "data access");
  if (scope.models) add("models/", 1, `${optionById(BACKEND_ORMS, config.orm)?.label ?? config.orm} entities`);
  if (scope.dtos) add("dto/", 1, "request/response contracts");
  if (scope.validation) add("validation/", 1, `${optionById(VALIDATION_LIBS, config.validation)?.label ?? config.validation} schemas`);
  if (scope.middleware) add("middleware/", 1, "auth, errors, logging, rate limit");
  if (scope.authorization || scope.rbac) add("guards/", 1, "role + permission guards");
  if (scope.authentication) add("auth/", 1, `${optionById(AUTH_STRATEGIES, config.auth)?.label ?? config.auth}`);
  add("config/", 1, "env loading and app config");
  add("utils/", 1, "shared helpers");
  if (scope.backgroundJobs) add("jobs/", 1, "queue workers and schedules");
  if (scope.emailTemplates) add("templates/", 1, "email templates");
  if (scope.notifications) add("notifications/", 1, "notification channels");
  if (scope.unitTests || scope.integrationTests) add("tests/", 1, "unit + integration suites");
  if (scope.swagger || scope.openapi || scope.readme) add("docs/", 1, "API and architecture docs");

  if (scope.migrations) add("migrations/", 0, "forward + rollback SQL");
  if (scope.seed) add("seed/", 0, "seed data");
  if (scope.docker) add("Dockerfile", 0);
  if (scope.dockerCompose) add("docker-compose.yml", 0);
  if (scope.githubActions) add(".github/workflows/ci.yml", 0);
  if (scope.envConfig) add(".env.example", 0);
  if (scope.readme) add("README.md", 0);

  return nodes;
}

/* ------------------------------------------------------------------ */
/* 7. Compatibility check                                              */
/* ------------------------------------------------------------------ */

export interface CompatibilityCheck {
  label: string;
  ok: boolean;
  message?: string;
  suggestion?: string;
}

export function checkCompatibility(config: BackendConfig): CompatibilityCheck[] {
  const checks: CompatibilityCheck[] = [];
  const lang = langOfFramework(config.framework);
  const fw = optionById(BACKEND_FRAMEWORKS, config.framework)?.label ?? config.framework;
  const db = optionById(BACKEND_DATABASES, config.database)?.label ?? config.database;
  const orm = optionById(BACKEND_ORMS, config.orm);
  const isDocument = ["mongodb", "couchdb", "firestore", "dynamodb"].includes(config.database);
  const isGraph = config.database === "neo4j";

  // ORM ↔ language
  checks.push(
    orm && orm.id !== "none" && orm.lang && orm.lang !== lang
      ? {
          label: `${orm.label} with ${fw}`,
          ok: false,
          message: `${orm.label} targets ${orm.lang}, but ${fw} runs on ${lang}.`,
          suggestion: `Pick an ORM from the ${lang} group.`,
        }
      : { label: `${orm?.label ?? "Data layer"} with ${fw}`, ok: true },
  );

  // ORM ↔ database
  if (orm && orm.id !== "none") {
    const relationalOnly = ["prisma", "drizzle", "sequelize", "knex", "sqlalchemy", "django-orm", "gorm", "ent", "hibernate", "efcore", "eloquent", "activerecord", "sqlx", "seaorm"];
    if (isDocument && relationalOnly.includes(orm.id) && !(orm.id === "prisma" && config.database === "mongodb")) {
      checks.push({
        label: `${orm.label} with ${db}`,
        ok: false,
        message: `${orm.label} is a relational mapper and does not model ${db} documents well.`,
        suggestion: config.database === "mongodb" ? "Use Mongoose, or switch the database to PostgreSQL." : "Use the native driver (No ORM).",
      });
    } else if (isGraph) {
      checks.push({
        label: `${orm.label} with ${db}`,
        ok: false,
        message: "Graph databases are queried with Cypher, not a relational ORM.",
        suggestion: "Select No ORM (raw driver) and generate Cypher repositories.",
      });
    } else {
      checks.push({ label: `${orm.label} with ${db}`, ok: true });
    }
  }

  // Validation ↔ language
  const val = optionById(VALIDATION_LIBS, config.validation);
  checks.push(
    val && val.lang && val.lang !== lang
      ? {
          label: `${val.label} with ${fw}`,
          ok: false,
          message: `${val.label} is not available on ${lang}.`,
          suggestion: `Use ${validationSuggestion(lang)}.`,
        }
      : { label: `${val?.label ?? "Validation"} with ${fw}`, ok: true },
  );

  // Auth ↔ database provider coupling
  if (config.auth === "supabase-auth" && config.database !== "supabase" && config.database !== "postgresql") {
    checks.push({
      label: `Supabase Auth with ${db}`,
      ok: false,
      message: "Supabase Auth stores users in its own Postgres project.",
      suggestion: "Use Supabase or PostgreSQL as the database, or switch to JWT.",
    });
  } else {
    checks.push({ label: `${optionById(AUTH_STRATEGIES, config.auth)?.label ?? config.auth} with ${db}`, ok: true });
  }

  // API style ↔ docs
  const swaggerOn = config.options.swagger || config.options.openapi;
  if (config.apiStyle === "graphql" && swaggerOn) {
    checks.push({
      label: "Swagger/OpenAPI with GraphQL",
      ok: false,
      message: "OpenAPI describes REST endpoints; a GraphQL API is documented by its schema.",
      suggestion: "Disable Swagger/OpenAPI and rely on the generated GraphQL schema + playground.",
    });
  } else {
    checks.push({ label: `${optionById(API_STYLES, config.apiStyle)?.label ?? config.apiStyle} documentation`, ok: true });
  }

  // Transactions warning
  if (isDocument && (config.authz.includes("rbac") || true)) {
    checks.push({
      label: `Relational integrity on ${db}`,
      ok: !isDocument ? true : false,
      message: `${db} has no foreign keys — referential integrity must be enforced in application code.`,
      suggestion: "PostgreSQL is recommended when the detected entities have many relationships.",
    });
  }

  // Docker
  checks.push({ label: "Docker + Compose packaging", ok: true });

  return checks;
}

function validationSuggestion(lang: string): string {
  return VALIDATION_LIBS.find((v) => v.lang === lang)?.label ?? "the framework's built-in validation";
}

/* ------------------------------------------------------------------ */
/* 8. Artifact category grouping                                       */
/* ------------------------------------------------------------------ */

export const ARTIFACT_GROUPS: { title: string; categories: string[] }[] = [
  { title: "Backend", categories: ["controllers", "routes", "services", "repositories", "models", "dtos", "validation"] },
  { title: "Security", categories: ["auth", "rbac", "middleware"] },
  { title: "Database", categories: ["database", "migrations", "seed"] },
  { title: "Infrastructure", categories: ["infra", "config", "utils"] },
  { title: "Documentation", categories: ["docs"] },
  { title: "Testing", categories: ["tests"] },
  { title: "Other", categories: ["other"] },
];

export function groupTitleFor(category: string): string {
  return ARTIFACT_GROUPS.find((g) => g.categories.includes(category))?.title ?? "Other";
}

/* ------------------------------------------------------------------ */
/* 9. Quality report                                                   */
/* ------------------------------------------------------------------ */

export interface QualityScore {
  label: string;
  score: number;
  note: string;
}
export interface QualityReport {
  overall: number;
  scores: QualityScore[];
  recommendations: string[];
}

export function buildQualityReport(
  files: { path: string; category: string; content: string }[],
  config: BackendConfig,
  scope: Record<string, boolean>,
): QualityReport {
  const has = (cat: string) => files.some((f) => f.category === cat);
  const countCat = (cat: string) => files.filter((f) => f.category === cat).length;
  const total = files.length || 1;
  const avgLines = Math.round(files.reduce((n, f) => n + f.content.split("\n").length, 0) / total);
  const recommendations: string[] = [];
  const clamp = (n: number) => Math.max(20, Math.min(100, Math.round(n)));

  const architecture = clamp(
    50 +
      (has("services") ? 15 : 0) +
      (has("repositories") ? 15 : 0) +
      (has("controllers") || has("routes") ? 10 : 0) +
      (["clean", "hexagonal", "ddd"].includes(config.architecture) ? 10 : 5),
  );
  if (!has("repositories")) recommendations.push("No repository layer was generated — data access is leaking into services. Enable Repositories in Generation Scope.");

  const security = clamp(
    40 +
      (has("auth") ? 20 : 0) +
      (has("rbac") ? 15 : 0) +
      (has("middleware") ? 10 : 0) +
      (config.options.rateLimiting ? 8 : 0) +
      (config.authz.length > 1 ? 7 : 0),
  );
  if (!config.options.rateLimiting) recommendations.push("Rate limiting is off — enable it before exposing the API publicly.");
  if (!has("rbac")) recommendations.push("No RBAC artifacts were produced; role checks will have to be added by hand.");

  const scalability = clamp(
    45 +
      (config.options.redisCache ? 15 : 0) +
      (config.options.backgroundJobs ? 15 : 0) +
      (config.options.docker ? 10 : 0) +
      (config.apiStyle === "rest" ? 5 : 8) +
      (["clean", "hexagonal", "ddd"].includes(config.architecture) ? 7 : 0),
  );
  if (!config.options.redisCache) recommendations.push("Add a cache layer for read-heavy list endpoints before scaling horizontally.");

  const maintainability = clamp(
    60 + (avgLines < 220 ? 15 : avgLines < 400 ? 5 : -10) + (has("dtos") ? 10 : 0) + (has("validation") ? 10 : 0),
  );
  if (avgLines >= 400) recommendations.push(`Generated files average ${avgLines} lines — split the largest services into focused use-case classes.`);

  const performance = clamp(
    50 +
      (config.options.redisCache ? 12 : 0) +
      (config.orm === "prisma" || config.orm === "drizzle" ? 10 : 5) +
      (config.options.logging ? 5 : 0) +
      (config.options.healthChecks ? 5 : 0) +
      (config.apiStyle === "grpc" ? 10 : 5),
  );
  recommendations.push("Review list endpoints for N+1 queries and add composite indexes matching the generated filters.");

  const testing = clamp(20 + (has("tests") ? 40 : 0) + (scope.unitTests ? 15 : 0) + (scope.integrationTests ? 20 : 0));
  if (!has("tests")) recommendations.push("No tests were generated — enable Unit Tests and Integration Tests in Generation Scope.");

  const documentation = clamp(
    25 +
      (has("docs") ? 30 : 0) +
      (config.options.swagger ? 20 : 0) +
      (config.options.openapi ? 15 : 0) +
      (files.some((f) => /readme/i.test(f.path)) ? 10 : 0),
  );
  if (!config.options.swagger) recommendations.push("Swagger UI is disabled — enable it so consumers can explore the API.");

  const apiDesign = clamp(
    55 +
      (has("dtos") ? 15 : 0) +
      (has("validation") ? 15 : 0) +
      (config.options.openapi ? 10 : 0) +
      (countCat("controllers") > 0 ? 5 : 0),
  );

  const codeOrganization = clamp(
    50 +
      (new Set(files.map((f) => f.path.split("/").slice(0, 2).join("/"))).size >= 5 ? 20 : 8) +
      (has("config") ? 10 : 0) +
      (has("utils") ? 8 : 0) +
      (has("dtos") ? 7 : 0),
  );

  const scores: QualityScore[] = [
    { label: "Architecture", score: architecture, note: `${optionById(ARCHITECTURES, config.architecture)?.label ?? config.architecture} with ${countCat("services")} services and ${countCat("repositories")} repositories.` },
    { label: "Security", score: security, note: `${optionById(AUTH_STRATEGIES, config.auth)?.label ?? config.auth} + ${config.authz.map((a) => optionById(AUTHZ_MODELS, a)?.label ?? a).join(", ") || "no authorization"}.` },
    { label: "Scalability", score: scalability, note: `Caching ${config.options.redisCache ? "on" : "off"}, background jobs ${config.options.backgroundJobs ? "on" : "off"}.` },
    { label: "Maintainability", score: maintainability, note: `${files.length} files, ~${avgLines} lines average.` },
    { label: "Performance", score: performance, note: `${optionById(BACKEND_ORMS, config.orm)?.label ?? config.orm} over ${optionById(BACKEND_DATABASES, config.database)?.label ?? config.database}.` },
    { label: "Testing", score: testing, note: has("tests") ? `${countCat("tests")} test files generated.` : "No test files generated." },
    { label: "Documentation", score: documentation, note: has("docs") ? `${countCat("docs")} documentation files.` : "Documentation artifacts missing." },
    { label: "API Design", score: apiDesign, note: `${optionById(API_STYLES, config.apiStyle)?.label ?? config.apiStyle} with typed DTOs and validation.` },
    { label: "Code Organization", score: codeOrganization, note: `${new Set(files.map((f) => f.path.split("/")[0])).size} top-level directories.` },
  ];

  const overall = Math.round(scores.reduce((n, s) => n + s.score, 0) / scores.length);
  return { overall, scores, recommendations };
}

/* ------------------------------------------------------------------ */
/* 10. Estimated output summary                                        */
/* ------------------------------------------------------------------ */

export interface OutputEstimateLine {
  label: string;
  value: string | number;
}

export function estimateOutput(
  entities: string[],
  config: BackendConfig,
  scope: Record<string, boolean>,
  endpointCount: number,
): { lines: OutputEstimateLine[]; files: number; seconds: number } {
  const n = Math.max(entities.length, 1);
  const lines: OutputEstimateLine[] = [];
  let files = 6; // app bootstrap, config, error handler, logger, etc.

  const addN = (on: boolean, count: number, label: string) => {
    if (!on) return;
    files += count;
    lines.push({ label, value: count });
  };

  addN(!!scope.controllers, n, "Controllers");
  addN(!!scope.services, n, "Services");
  addN(!!scope.repositories, n, "Repositories");
  addN(!!scope.routes, n, "Route modules");
  addN(!!scope.models, n, "ORM Models");
  addN(!!scope.dtos, n * 2, "DTOs");
  addN(!!scope.validation, n * 2 + 2, "Validation Schemas");
  addN(!!scope.middleware, 4 + (config.options.rateLimiting ? 1 : 0), "Middleware");
  addN(!!(scope.authorization || scope.rbac), 4, "Guards");
  addN(!!scope.migrations, Math.max(1, Math.ceil(n / 6)), "Migrations");
  addN(!!scope.seed, 1, "Seed scripts");
  addN(!!scope.unitTests, n, "Unit Tests");
  addN(!!scope.integrationTests, Math.ceil(n / 2), "Integration Tests");
  addN(!!scope.backgroundJobs, 3, "Job workers");
  addN(!!scope.emailTemplates, 4, "Email Templates");
  addN(!!scope.notifications, 2, "Notification channels");

  lines.push({ label: "API Endpoints", value: endpointCount });

  const flags: [boolean, string][] = [
    [!!scope.swagger, "Swagger"],
    [!!scope.openapi, "OpenAPI Spec"],
    [!!scope.readme, "README + Architecture Guide"],
    [!!scope.docker, "Dockerfile"],
    [!!scope.dockerCompose, "Docker Compose"],
    [!!scope.githubActions, "GitHub Actions"],
    [!!scope.envConfig, "Environment Files"],
  ];
  for (const [on, label] of flags) {
    if (on) {
      files += label === "README + Architecture Guide" ? 2 : 1;
      lines.push({ label, value: "included" });
    }
  }

  return { lines, files, seconds: Math.min(180, 10 + Math.round(files * 0.9)) };
}
