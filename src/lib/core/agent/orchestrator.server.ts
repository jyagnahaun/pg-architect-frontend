// src/lib/core/agent/orchestrator.server.ts
// Single AI agent wrapper. Every "ask SchemaPilot a question" feature routes through this.
// chat.ts / ai/generate.ts can be refactored to call runAgent in a later pass.
import { generateText, stepCountIs, type LanguageModel } from "ai";
import { buildAgentTools, type AgentContext } from "./tools.server";

export interface RunAgentInput {
  model: LanguageModel;
  prompt: string;
  system?: string;
  ctx: AgentContext;
  maxSteps?: number;
}

const DEFAULT_SYSTEM = `You are SchemaPilot, a database schema intelligence agent.
You answer using the provided tools (get_schema, get_snapshot_diff, run_explain, get_pg_stat_statements, search_codebase, get_git_log, get_org_conventions).
Safety rules — non-negotiable:
- You never execute writes or destructive operations. Any DDL/DML you produce is ADVISORY and must be staged as a PR with explicit human approval.
- run_explain and executeReadOnly are the only DB calls available to you; both are read-only.
- Never claim a migration has been applied. If you generate one, label it "proposed" and explain the risk + rollback.
`;

export async function runAgent(input: RunAgentInput) {
  const tools = buildAgentTools(input.ctx);
  return generateText({
    model: input.model,
    system: input.system ? `${DEFAULT_SYSTEM}\n\n${input.system}` : DEFAULT_SYSTEM,
    prompt: input.prompt,
    tools,
    stopWhen: stepCountIs(input.maxSteps ?? 50),
  });
}
